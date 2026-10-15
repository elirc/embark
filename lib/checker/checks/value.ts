/**
 * `value`: a named top-level binding or export deep-equals `expected`.
 * Looks in `exports` first, then `globals`, unless `from` narrows it. `name` may be a path into
 * the value (see `parseValuePath` for the grammar): `title.length`, `name[0]`, `items.length`,
 * `user.address.city`, `list[2].name`, `settings["dark mode"]`, `tags.size`.
 */
import type { ValueCheck } from "@/lib/content/schemas";
import type { RunResult, SerializedValue } from "@/lib/runner/types";
import { serializedEqual, toSerialized, typeLabel } from "../equal";
import { describeValue, fail, joinFound, pass, runProblem } from "../feedback";
import { learnerFile } from "../parse";
import type { Checker } from "../types";

type From = ValueCheck["from"];

/** One step of a value path: a property name or an array/string index. */
export type PathStep = { key: string } | { index: number };

/**
 * Parse a value path. Grammar:
 *
 * ```
 * path    = name step*
 * name    = identifier                       (a top-level binding or export)
 * step    = "." identifier                   (property; also .length and .size)
 *         | "." digits                       (index, the older `list.0` spelling)
 *         | "[" digits "]"                   (index into an array or a string)
 *         | "[" quoted string "]"            (property with any characters: ["dark mode"])
 * ```
 *
 * Returns undefined for anything else (the validator reports it as an authoring error).
 */
export function parseValuePath(path: string): { name: string; steps: PathStep[] } | undefined {
  const head = /^\s*([A-Za-z_$][\w$]*)/.exec(path);
  if (!head) return undefined;
  const steps: PathStep[] = [];
  let rest = path.slice(head[0].length);
  const step =
    /^(?:\.([A-Za-z_$][\w$]*)|\.(\d+)|\[\s*(\d+)\s*\]|\[\s*"((?:[^"\\]|\\.)*)"\s*\]|\[\s*'((?:[^'\\]|\\.)*)'\s*\])/;
  while (rest.trim() !== "") {
    const m = step.exec(rest);
    if (!m) return undefined;
    if (m[1] !== undefined) steps.push({ key: m[1] });
    else if (m[2] !== undefined) steps.push({ index: Number(m[2]) });
    else if (m[3] !== undefined) steps.push({ index: Number(m[3]) });
    else steps.push({ key: (m[4] ?? m[5]!).replace(/\\(.)/g, "$1") });
    rest = rest.slice(m[0].length);
  }
  return { name: head[1]!, steps };
}

const describeStep = (s: PathStep) => ("index" in s ? `[${s.index}]` : `.${s.key}`);

/** The result of following a path: the value, or where and why it stopped. */
export type PathLookup =
  | { found: true; value: SerializedValue }
  | { found: false; reason: "no-binding" | "bad-path" }
  | { found: false; reason: "no-step"; at: string; holder: SerializedValue; step: string };

/** Find a binding by name (and optional path) in a run's exports and/or globals, explaining misses. */
export function lookupPath(
  result: Pick<RunResult, "exports" | "globals">,
  path: string,
  from: From = "any",
): PathLookup {
  const parsed = parseValuePath(path);
  if (!parsed) return { found: false, reason: "bad-path" };
  const sources =
    from === "export"
      ? [result.exports]
      : from === "global"
        ? [result.globals]
        : [result.exports, result.globals];
  let root: SerializedValue | undefined;
  for (const source of sources) {
    if (Object.prototype.hasOwnProperty.call(source, parsed.name)) {
      root = source[parsed.name];
      break;
    }
  }
  if (!root) return { found: false, reason: "no-binding" };

  // Refs point at containers elsewhere in the same serialized root.
  const byId = new Map<number, SerializedValue>();
  const stack: SerializedValue[] = [root];
  while (stack.length > 0) {
    const v = stack.pop()!;
    if (v.type === "object") {
      byId.set(v.id, v);
      v.entries.forEach((e) => stack.push(e.value));
    } else if (v.type === "array") {
      byId.set(v.id, v);
      stack.push(...v.items);
    } else if (v.type === "map") {
      byId.set(v.id, v);
      v.entries.forEach((e) => stack.push(e.key, e.value));
    } else if (v.type === "set") {
      byId.set(v.id, v);
      stack.push(...v.values);
    }
  }
  const deref = (v: SerializedValue | undefined) => (v?.type === "ref" ? byId.get(v.id) : v);

  let current: SerializedValue = deref(root)!;
  let at = parsed.name;
  for (const step of parsed.steps) {
    const next = deref(followStep(current, step));
    if (!next)
      return { found: false, reason: "no-step", at, holder: current, step: describeStep(step) };
    current = next;
    at += describeStep(step);
  }
  return { found: true, value: current };
}

const num = (n: number): SerializedValue => ({ type: "number", value: n });

/** One step into a serialized value, or undefined when the value has no such part. */
function followStep(v: SerializedValue, step: PathStep): SerializedValue | undefined {
  const key = "key" in step ? step.key : String(step.index);
  switch (v.type) {
    case "object":
      return v.entries.find((e) => e.key === key)?.value;
    case "array":
      if ("index" in step || /^\d+$/.test(key)) {
        const i = Number(key);
        return i < v.items.length ? v.items[i] : undefined;
      }
      return key === "length" ? num(v.length) : undefined;
    case "string":
      if ("index" in step || /^\d+$/.test(key)) {
        // Index by UTF-16 code unit, as JavaScript does.
        const i = Number(key);
        return i < v.value.length ? { type: "string", value: v.value[i]! } : undefined;
      }
      return key === "length" ? num(v.value.length) : undefined;
    case "map":
    case "set":
      return key === "size" ? num(v.size) : undefined;
    case "function":
      return key === "name" ? { type: "string", value: v.name } : undefined;
    default:
      return undefined;
  }
}

/** Find a binding by name (and optional path) in a run's exports and/or globals. */
export function lookupBinding(
  result: Pick<RunResult, "exports" | "globals">,
  name: string,
  from: From = "any",
): SerializedValue | undefined {
  const found = lookupPath(result, name, from);
  return found.found ? found.value : undefined;
}

/** "(text, not a number)" when the types differ; "" otherwise. */
export function typeHint(actual: SerializedValue, expected: SerializedValue): string {
  if (actual.type === expected.type) return "";
  return ` (${typeLabel(actual)}, not ${typeLabel(expected)})`;
}

/**
 * Content tooling pass 3: with `events`, the value is read after replaying them (dom mode, the
 * same replay path as `dom` checks), through an `evalRequest {op: "read"}` of the binding.
 * Content tooling pass 4: with `file`, the binding is read from that module's exports (through
 * `read` with `file`), with or without events; `settle: false` skips settling after the events.
 */
async function valueSource(
  check: ValueCheck,
  ctx: Parameters<Checker<ValueCheck>>[1],
): Promise<{
  source: Pick<RunResult, "exports" | "globals">;
  run: Pick<RunResult, "errors">;
  problem?: string;
}> {
  if (!check.events?.length && check.file === undefined) {
    return { source: ctx.result, run: ctx.result };
  }
  const head = parseValuePath(check.name)?.name;
  const file = check.file;
  const asSource = (found: SerializedValue | undefined) => {
    const bindings: Record<string, SerializedValue> = found && head ? { [head]: found } : {};
    return check.from === "export" || file !== undefined
      ? { exports: bindings, globals: {} }
      : { exports: {}, globals: bindings };
  };
  if (!check.events?.length) {
    const read = head ? await ctx.read(head, { file }) : undefined;
    return {
      source: asSource(read?.found ? read.value : undefined),
      run: ctx.result,
      ...(read && !read.found && read.error ? { problem: read.error } : {}),
    };
  }
  const after = await ctx.runDomEvents(check.events, {
    ...(head ? { reads: [head] } : {}),
    ...(file !== undefined ? { file } : {}),
    ...(check.settle === false ? { settle: false } : {}),
  });
  return { source: asSource(head ? after.values?.[head] : undefined), run: after };
}

export const checkValue: Checker<ValueCheck> = async (check, ctx) => {
  if (check.file !== undefined && learnerFile(ctx.files, check.file) === undefined) {
    return fail(check.message, `there is no file called ${check.file}`);
  }
  const { source, run, problem } = await valueSource(check, ctx);
  const lookup = lookupPath(source, check.name, check.file === undefined ? check.from : "export");
  const expected = toSerialized(check.expected);
  if (!lookup.found) {
    let found: string;
    if (lookup.reason === "bad-path") {
      found = `the check's name \`${check.name}\` is not a valid path`;
    } else if (lookup.reason === "no-step") {
      found = `\`${lookup.at}\` is ${describeValue(lookup.holder)}, which has no \`${lookup.step}\``;
    } else {
      const where = check.from === "export" || check.file !== undefined ? "export" : "variable";
      const head = parseValuePath(check.name)?.name ?? check.name;
      found = check.file
        ? `no export called \`${head}\` in ${check.file}`
        : `no top-level ${where} called \`${head}\``;
    }
    return fail(check.message, joinFound(found, problem, runProblem(run)), { expected });
  }
  const actual = lookup.value;
  if (serializedEqual(actual, expected, { tolerance: check.tolerance })) {
    return pass(`\`${check.name}\` holds the expected value.`, { expected, actual });
  }
  return fail(
    check.message,
    joinFound(
      `\`${check.name}\` is ${describeValue(actual)}${typeHint(actual, expected)}`,
      runProblem(run),
    ),
    { expected, actual },
  );
};
