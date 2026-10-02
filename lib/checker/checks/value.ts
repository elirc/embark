/**
 * `value`: a named top-level binding or export deep-equals `expected`.
 * Looks in `exports` first, then `globals`, unless `from` narrows it. `name` may be a dotted
 * path into an object (`settings.theme`).
 */
import type { ValueCheck } from "@/lib/content/schemas";
import type { RunResult, SerializedValue } from "@/lib/runner/types";
import { serializedEqual, toSerialized, typeLabel } from "../equal";
import { describeValue, fail, joinFound, pass, runProblem } from "../feedback";
import type { Checker } from "../types";

type From = ValueCheck["from"];

/** Find a binding by name (and optional `.path`) in a run's exports and/or globals. */
export function lookupBinding(
  result: Pick<RunResult, "exports" | "globals">,
  name: string,
  from: From = "any",
): SerializedValue | undefined {
  const [head, ...path] = name.split(".");
  const sources =
    from === "export"
      ? [result.exports]
      : from === "global"
        ? [result.globals]
        : [result.exports, result.globals];
  let value: SerializedValue | undefined;
  for (const source of sources) {
    if (head !== undefined && Object.prototype.hasOwnProperty.call(source, head)) {
      value = source[head];
      break;
    }
  }
  if (!value || path.length === 0) return value;

  // Follow the path through objects, resolving refs against the root value's containers.
  const byId = new Map<number, SerializedValue>();
  const collect = (v: SerializedValue) => {
    if (v.type === "object") {
      byId.set(v.id, v);
      v.entries.forEach((e) => collect(e.value));
    } else if (v.type === "array") {
      byId.set(v.id, v);
      v.items.forEach(collect);
    }
  };
  collect(value);
  let current: SerializedValue | undefined = value;
  for (const key of path) {
    if (current?.type === "ref") current = byId.get(current.id);
    if (current?.type === "object") current = current.entries.find((e) => e.key === key)?.value;
    else if (current?.type === "array" && /^\d+$/.test(key)) current = current.items[Number(key)];
    else if (current?.type === "array" && key === "length")
      current = { type: "number", value: current.length };
    else return undefined;
  }
  if (current?.type === "ref") current = byId.get(current.id);
  return current;
}

/** "(text, not a number)" when the types differ; "" otherwise. */
export function typeHint(actual: SerializedValue, expected: SerializedValue): string {
  if (actual.type === expected.type) return "";
  return ` (${typeLabel(actual)}, not ${typeLabel(expected)})`;
}

export const checkValue: Checker<ValueCheck> = async (check, ctx) => {
  const actual = lookupBinding(ctx.result, check.name, check.from);
  const expected = toSerialized(check.expected);
  if (!actual) {
    const where = check.from === "export" ? "export" : "variable";
    return fail(
      check.message,
      joinFound(`no top-level ${where} called \`${check.name}\``, runProblem(ctx.result)),
      { expected },
    );
  }
  if (serializedEqual(actual, expected, { tolerance: check.tolerance })) {
    return pass(`\`${check.name}\` holds the expected value.`, { expected, actual });
  }
  return fail(
    check.message,
    joinFound(
      `\`${check.name}\` is ${describeValue(actual)}${typeHint(actual, expected)}`,
      runProblem(ctx.result),
    ),
    { expected, actual },
  );
};
