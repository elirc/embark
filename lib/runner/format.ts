/**
 * Text rendering of serialized values and console output.
 *
 * One rendering is shared by the console panel (milestone 4) and the checker's `output`
 * check (milestone 3), so what a learner sees in the console is exactly what checks compare
 * against (DECISIONS.md, "Check shapes"). Dependency-free and isomorphic.
 *
 * Rules (close to what browsers and Node print, but deterministic):
 * - A string argument at the top level of a console call prints raw: `console.log("hi")` -> `hi`.
 *   Nested strings, and strings formatted with `quoteStrings`, are double-quoted.
 * - Arrays `[1, 2, 3]`; objects `{ name: "Ada", age: 36 }`; class instances `Book { title: "Dune" }`;
 *   `Map(1) { "a" => 1 }`; `Set(2) { 1, 2 }`; dates as ISO strings; errors `TypeError: message`;
 *   functions `[Function: name]`; `-0`, `NaN` and `Infinity` as written; bigints `10n`.
 * - Shared references are printed in full each time; a cycle prints `[Circular]`.
 * - Entries are joined by "\n" and the arguments of one entry by a single space.
 */
import type { ConsoleEntry, ConsoleLevel, SerializedValue } from "./types";

export interface FormatOptions {
  /** Quote a top-level string (checker "Found:" clauses). Nested strings are always quoted. */
  quoteStrings?: boolean;
  /** Cut the result to this many characters, ending with "…". */
  maxLength?: number;
}

type Container = Extract<SerializedValue, { type: "array" | "object" | "map" | "set" }>;

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

/** Collect every container in a value graph by id, so refs can be printed in full. */
function indexContainers(root: SerializedValue): Map<number, Container> {
  const byId = new Map<number, Container>();
  const visit = (v: SerializedValue) => {
    switch (v.type) {
      case "array":
        byId.set(v.id, v);
        v.items.forEach(visit);
        break;
      case "object":
        byId.set(v.id, v);
        v.entries.forEach((e) => visit(e.value));
        break;
      case "map":
        byId.set(v.id, v);
        v.entries.forEach((e) => {
          visit(e.key);
          visit(e.value);
        });
        break;
      case "set":
        byId.set(v.id, v);
        v.values.forEach(visit);
        break;
      default:
        break;
    }
  };
  visit(root);
  return byId;
}

/** Quote a string the way a learner would write it in code. */
export function quote(text: string): string {
  return `"${text.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n").replace(/\t/g, "\\t")}"`;
}

/** Cut `text` to `max` characters, ending with "…". */
export function truncateText(text: string, max: number): string {
  if (max <= 0 || text.length <= max) return text;
  return `${text.slice(0, Math.max(0, max - 1))}…`;
}

function numberText(value: Extract<SerializedValue, { type: "number" }>["value"]): string {
  return typeof value === "number" ? String(value) : value;
}

/** Render one serialized value as display text. */
export function formatValue(value: SerializedValue, options: FormatOptions = {}): string {
  const byId = indexContainers(value);
  const active = new Set<number>();

  const render = (v: SerializedValue, nested: boolean): string => {
    switch (v.type) {
      case "undefined":
        return "undefined";
      case "null":
        return "null";
      case "boolean":
        return String(v.value);
      case "number":
        return numberText(v.value);
      case "string":
        return nested || options.quoteStrings ? quote(v.value) : v.value;
      case "bigint":
        return `${v.value}n`;
      case "symbol":
        return v.description;
      case "function":
        if (v.isClass) return `[class ${v.name}]`;
        return `[${v.isAsync ? "AsyncFunction" : "Function"}: ${v.name}]`;
      case "date":
        return v.iso ?? "Invalid Date";
      case "regexp":
        return `/${v.source}/${v.flags}`;
      case "error":
        return nested ? `[${v.name}: ${v.message}]` : `${v.name}: ${v.message}`;
      case "promise":
        return "Promise {}";
      case "element": {
        const id = v.id ? ` id="${v.id}"` : "";
        const cls = v.class ? ` class="${v.class}"` : "";
        return `<${v.tag}${id}${cls}>`;
      }
      case "unknown":
        return v.description;
      case "ref": {
        const target = byId.get(v.id);
        if (!target || active.has(v.id)) return "[Circular]";
        return render(target, nested);
      }
      case "array":
      case "object":
      case "map":
      case "set": {
        if (active.has(v.id)) return "[Circular]";
        active.add(v.id);
        try {
          return renderContainer(v);
        } finally {
          active.delete(v.id);
        }
      }
    }
  };

  const renderContainer = (v: Container): string => {
    switch (v.type) {
      case "array": {
        const parts = v.items.map((item) => render(item, true));
        const hidden = v.length - v.items.length;
        if (hidden > 0) parts.push(`… ${hidden} more`);
        return `[${parts.join(", ")}]`;
      }
      case "object": {
        const parts = v.entries.map(
          ({ key, value: item }) =>
            `${IDENTIFIER.test(key) ? key : quote(key)}: ${render(item, true)}`,
        );
        if (v.truncated) parts.push("…");
        const prefix = v.className ? `${v.className} ` : "";
        return parts.length === 0 ? `${prefix}{}` : `${prefix}{ ${parts.join(", ")} }`;
      }
      case "map": {
        const parts = v.entries.map((e) => `${render(e.key, true)} => ${render(e.value, true)}`);
        if (v.truncated) parts.push("…");
        return parts.length === 0 ? `Map(${v.size}) {}` : `Map(${v.size}) { ${parts.join(", ")} }`;
      }
      case "set": {
        const parts = v.values.map((item) => render(item, true));
        if (v.truncated) parts.push("…");
        return parts.length === 0 ? `Set(${v.size}) {}` : `Set(${v.size}) { ${parts.join(", ")} }`;
      }
    }
  };

  const text = render(value, false);
  return options.maxLength ? truncateText(text, options.maxLength) : text;
}

/** Apply `%s %d %i %f %o %O %j %c` substitutions the way consoles do. Returns the remaining args. */
function substitute(args: SerializedValue[]): { head: string | null; rest: SerializedValue[] } {
  const [first, ...rest] = args;
  if (!first || first.type !== "string" || !/%[sdifoOjc%]/.test(first.value)) {
    return { head: null, rest: args };
  }
  const queue = [...rest];
  const head = first.value.replace(/%([sdifoOjc%])/g, (match, spec: string) => {
    if (spec === "%") return "%";
    if (queue.length === 0) return match;
    const arg = queue.shift()!;
    switch (spec) {
      case "c":
        return "";
      case "d":
      case "i": {
        if (arg.type === "number") {
          return typeof arg.value === "number" ? String(Math.trunc(arg.value)) : arg.value;
        }
        if (arg.type === "string") {
          const n = Number.parseInt(arg.value, 10);
          return Number.isNaN(n) ? "NaN" : String(n);
        }
        return "NaN";
      }
      case "f": {
        if (arg.type === "number") return numberText(arg.value);
        if (arg.type === "string") return String(Number.parseFloat(arg.value));
        return "NaN";
      }
      case "s":
        return formatValue(arg);
      default:
        return formatValue(arg, { quoteStrings: true });
    }
  });
  return { head, rest: queue };
}

/** Rows and columns for `console.table`. */
function formatTable(data: SerializedValue | undefined): string {
  if (!data) return "";
  const byId = indexContainers(data);
  const deref = (v: SerializedValue): SerializedValue =>
    v.type === "ref" ? (byId.get(v.id) ?? v) : v;
  const root = deref(data);
  let rows: { index: string; value: SerializedValue }[];
  if (root.type === "array") {
    rows = root.items.map((value, i) => ({ index: String(i), value: deref(value) }));
  } else if (root.type === "object") {
    rows = root.entries.map((e) => ({ index: e.key, value: deref(e.value) }));
  } else {
    return formatValue(root);
  }
  const columns: string[] = [];
  let hasValues = false;
  for (const row of rows) {
    if (row.value.type === "object") {
      for (const e of row.value.entries) if (!columns.includes(e.key)) columns.push(e.key);
    } else if (row.value.type === "array") {
      row.value.items.forEach((_, i) => {
        if (!columns.includes(String(i))) columns.push(String(i));
      });
    } else {
      hasValues = true;
    }
  }
  const header = ["(index)", ...columns, ...(hasValues ? ["Values"] : [])];
  const cell = (v: SerializedValue | undefined) =>
    v ? formatValue(v, { quoteStrings: true }) : "";
  const body = rows.map((row) => {
    const v = row.value;
    const cells = columns.map((col) => {
      if (v.type === "object") return cell(v.entries.find((e) => e.key === col)?.value);
      if (v.type === "array") return cell(v.items[Number(col)]);
      return "";
    });
    const values = hasValues ? [v.type === "object" || v.type === "array" ? "" : cell(v)] : [];
    return [row.index, ...cells, ...values];
  });
  const widths = header.map((h, i) => Math.max(h.length, ...body.map((r) => r[i]!.length)));
  const line = (cells: string[]) =>
    cells
      .map((c, i) => c.padEnd(widths[i]!))
      .join(" | ")
      .trimEnd();
  return [line(header), ...body.map(line)].join("\n");
}

/** One console entry as the console panel prints it. */
export function formatConsoleEntry(entry: ConsoleEntry): string {
  if (entry.level === "table") {
    if (entry.args.length === 1 || entry.args.length === 2) return formatTable(entry.args[0]);
  }
  const { head, rest } = substitute(entry.args);
  const parts = rest.map((arg) => formatValue(arg));
  return head === null ? parts.join(" ") : [head, ...parts].join(" ");
}

/** Every entry (optionally only some levels), joined by "\n". */
export function formatConsole(
  entries: readonly ConsoleEntry[],
  options: { levels?: readonly ConsoleLevel[] } = {},
): string {
  const levels = options.levels;
  return entries
    .filter((e) => !levels || levels.includes(e.level))
    .map(formatConsoleEntry)
    .join("\n");
}

export interface NormalizeOptions {
  /** Collapse runs of spaces and tabs to one space and trim every line. */
  ignoreWhitespace?: boolean;
  /** Lower-case everything. */
  ignoreCase?: boolean;
}

/**
 * Normalise console text before comparing. Always: CRLF to LF, trailing spaces removed from
 * each line, and trailing blank lines removed. Options add whitespace collapsing (which also
 * drops blank lines) and case folding.
 */
export function normalizeOutput(text: string, options: NormalizeOptions = {}): string {
  let lines = text.replace(/\r\n?/g, "\n").split("\n");
  lines = lines.map((l) => l.replace(/\s+$/, ""));
  if (options.ignoreWhitespace) {
    lines = lines.map((l) => l.replace(/\s+/g, " ").trim()).filter((l) => l !== "");
  }
  while (lines.length > 0 && lines.at(-1) === "") lines.pop();
  const out = lines.join("\n");
  return options.ignoreCase ? out.toLowerCase() : out;
}

/**
 * A short, learner-friendly description of console text for "Found:" clauses:
 * nothing printed, one quoted line, or the first few quoted lines.
 */
export function describeOutput(text: string, maxLength = 160): string {
  if (text.trim() === "") return "nothing in the console";
  const lines = text.split("\n");
  if (lines.length === 1) return truncateText(quote(lines[0]!), maxLength);
  const shown: string[] = [];
  let used = 0;
  for (const l of lines) {
    const q = quote(l);
    if (shown.length > 0 && used + q.length > maxLength) break;
    shown.push(truncateText(q, maxLength));
    used += q.length + 2;
  }
  const more = lines.length - shown.length;
  return `${lines.length} lines: ${shown.join(", ")}${more > 0 ? `, and ${more} more` : ""}`;
}

/** One frame of a mapped `RuntimeError.stack` (Milestone 12, the error card's full trace). */
export interface TraceFrame {
  /** The frame line as written, trimmed: `at lineTotal (cart.js:2:15)` or `at main.js:15:23`. */
  text: string;
  fn?: string;
  file: string;
  line: number;
  column: number;
}

const TRACE_FRAME = /^\s*at (?:(.+?) \()?(.+?):(\d+):(\d+)\)?\s*$/;

/**
 * The frames of a stack already mapped to learner files (`RuntimeError.stack`, built by the
 * sandbox's `formatStack`: a `Name: message` header, then `    at fn (file:line:col)` lines).
 * Lines that are not frames (the header, a multi-line message) are skipped.
 */
export function traceFrames(stack: string | undefined): TraceFrame[] {
  if (!stack) return [];
  const frames: TraceFrame[] = [];
  for (const raw of stack.split("\n")) {
    const m = TRACE_FRAME.exec(raw);
    if (!m) continue;
    const frame: TraceFrame = {
      text: raw.trim(),
      file: m[2]!,
      line: Number(m[3]),
      column: Number(m[4]),
    };
    if (m[1]) frame.fn = m[1];
    frames.push(frame);
  }
  return frames;
}
