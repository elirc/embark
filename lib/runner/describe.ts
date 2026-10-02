/**
 * Plain-language description of a canvas run, built from the recorded helper calls
 * (SPEC 5.18: "Canvas previews carry a text description generated from the recorded helper
 * calls"). Example: "Pen drew 4 lines forming a square, 100 px per side, in blue."
 *
 * The pen calls are replayed through the same geometry the helper uses (`pen-model.ts`);
 * collinear segments are merged, connected segments grouped into paths, and closed paths
 * recognised as triangles, squares, rectangles and regular polygons.
 */
import { simulateChart } from "@/lib/helpers/chart-model";
import { simulateGrid } from "@/lib/helpers/grid-model";
import { simulatePen, type PenOp, type Point } from "@/lib/helpers/pen-model";
import { deserialize } from "./serialize";
import type { HelperCall } from "./types";

const COLOR_NAMES: Record<string, string> = {
  "#000000": "black",
  "#ffffff": "white",
  "#ff0000": "red",
  "#00ff00": "lime",
  "#008000": "green",
  "#0000ff": "blue",
  "#ffff00": "yellow",
  "#ffa500": "orange",
  "#800080": "purple",
  "#ffc0cb": "pink",
  "#808080": "grey",
  "#a52a2a": "brown",
  "#00ffff": "cyan",
  "#ff00ff": "magenta",
  "#ffd700": "gold",
};

export function colorName(color: string): string {
  const c = color.trim().toLowerCase();
  const long = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(c);
  const hex = long ? `#${long[1]}${long[1]}${long[2]}${long[2]}${long[3]}${long[3]}` : c;
  return COLOR_NAMES[hex] ?? color.trim();
}

const num = (n: number) => {
  const r = Math.round(n);
  return Math.abs(n - r) < 0.05 ? String(r) : n.toFixed(1);
};

type Line = Extract<PenOp, { type: "line" }>;

interface Path {
  lines: Line[];
}

const close = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y) < 0.5;
const angleOf = (l: Line) => Math.atan2(l.y2 - l.y1, l.x2 - l.x1);
const lengthOf = (l: Line) => Math.hypot(l.x2 - l.x1, l.y2 - l.y1);

function angleDiff(a: number, b: number): number {
  let d = b - a;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

/** Group lines into connected paths, merging collinear continuations. */
export function penPaths(ops: readonly PenOp[]): Path[] {
  const paths: Path[] = [];
  let current: Path | null = null;
  for (const op of ops) {
    if (op.type !== "line") {
      current = null;
      continue;
    }
    if (lengthOf(op) < 1e-9) continue;
    const last = current?.lines[current.lines.length - 1];
    if (!current || !last || !close({ x: last.x2, y: last.y2 }, { x: op.x1, y: op.y1 })) {
      current = { lines: [{ ...op }] };
      paths.push(current);
      continue;
    }
    if (
      Math.abs(angleDiff(angleOf(last), angleOf(op))) < 0.01 &&
      last.color === op.color &&
      last.width === op.width
    ) {
      last.x2 = op.x2;
      last.y2 = op.y2;
    } else {
      current.lines.push({ ...op });
    }
  }
  // A closed path whose first and last lines are collinear: join them.
  for (const path of paths) {
    const first = path.lines[0]!;
    const last = path.lines[path.lines.length - 1]!;
    if (
      path.lines.length > 2 &&
      close({ x: last.x2, y: last.y2 }, { x: first.x1, y: first.y1 }) &&
      Math.abs(angleDiff(angleOf(last), angleOf(first))) < 0.01
    ) {
      first.x1 = last.x1;
      first.y1 = last.y1;
      path.lines.pop();
    }
  }
  return paths;
}

const POLYGONS: Record<number, string> = {
  5: "pentagon",
  6: "hexagon",
  7: "heptagon",
  8: "octagon",
  10: "decagon",
  12: "dodecagon",
};

/** Describe one path: { name, size }. */
export function classifyPath(path: Path): { name: string; size: string; closed: boolean } {
  const lines = path.lines;
  const n = lines.length;
  const lengths = lines.map(lengthOf);
  const first = lines[0]!;
  const last = lines[n - 1]!;
  const closed = n >= 3 && close({ x: last.x2, y: last.y2 }, { x: first.x1, y: first.y1 });
  if (!closed) {
    if (n === 1) return { name: "a line", size: `${num(lengths[0]!)} px long`, closed };
    return {
      name: `a path of ${n} lines`,
      size: `${num(lengths.reduce((a, b) => a + b, 0))} px in total`,
      closed,
    };
  }
  const turns = lines.map((l, i) => angleDiff(angleOf(l), angleOf(lines[(i + 1) % n]!)));
  const equalSides = lengths.every(
    (l) => Math.abs(l - lengths[0]!) <= Math.max(0.5, lengths[0]! * 0.01),
  );
  const equalTurns = turns.every((t) => Math.abs(t - turns[0]!) < 0.02);
  const right = turns.every((t) => Math.abs(Math.abs(t) - Math.PI / 2) < 0.02);
  const side = `${num(lengths[0]!)} px per side`;
  if (n === 3)
    return {
      name: equalSides ? "an equilateral triangle" : "a triangle",
      size: equalSides ? side : `sides ${lengths.map(num).join(", ")} px`,
      closed,
    };
  if (n === 4 && right) {
    if (equalSides) return { name: "a square", size: side, closed };
    return { name: "a rectangle", size: `${num(lengths[0]!)} × ${num(lengths[1]!)} px`, closed };
  }
  if (equalSides && equalTurns) {
    return {
      name: POLYGONS[n] ? `a regular ${POLYGONS[n]}` : `a regular ${n}-sided shape`,
      size: side,
      closed,
    };
  }
  return { name: `a closed shape with ${n} sides`, size: "", closed };
}

function colorsOf(lines: readonly Line[]): string {
  const names = [...new Set(lines.map((l) => colorName(l.color)))];
  return names.length === 1
    ? names[0]!
    : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

function list(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function describePen(
  calls: readonly { fn: string; args: readonly unknown[] }[],
): string | null {
  if (calls.length === 0) return null;
  const { ops } = simulatePen(calls);
  const paths = penPaths(ops);
  const circles = ops.filter((o): o is Extract<PenOp, { type: "circle" }> => o.type === "circle");
  const fills = ops.filter((o): o is Extract<PenOp, { type: "fill" }> => o.type === "fill");
  const lineCount = paths.reduce((n, p) => n + p.lines.length, 0);
  if (lineCount === 0 && circles.length === 0) return "The pen moved but drew nothing.";

  const counts: string[] = [];
  if (lineCount) counts.push(plural(lineCount, "line"));
  if (circles.length) counts.push(plural(circles.length, "circle"));
  let sentence: string;

  if (paths.length === 1 && circles.length === 0) {
    const shape = classifyPath(paths[0]!);
    const color = colorsOf(paths[0]!.lines);
    const size = shape.size ? `, ${shape.size}` : "";
    sentence = shape.closed
      ? `Pen drew ${counts[0]} forming ${shape.name}${size}, in ${color}.`
      : `Pen drew ${shape.name}${size}, in ${color}.`;
  } else if (paths.length === 0 && circles.length === 1) {
    const c = circles[0]!;
    sentence = `Pen drew a circle, radius ${num(c.r)} px, in ${colorName(c.color)}.`;
  } else {
    const parts: string[] = paths.map((p) => {
      const shape = classifyPath(p);
      const detail = [shape.size, colorsOf(p.lines)].filter(Boolean).join(", ");
      return `${shape.name} (${detail})`;
    });
    for (const c of circles) parts.push(`a circle (radius ${num(c.r)} px, ${colorName(c.color)})`);
    const shown = parts.slice(0, 6);
    if (parts.length > 6) shown.push(`${parts.length - 6} more`);
    sentence = `Pen drew ${list(counts)}: ${list(shown)}.`;
  }
  if (fills.length) {
    sentence += ` ${fills.length === 1 ? "1 shape is" : `${fills.length} shapes are`} filled with ${list([...new Set(fills.map((f) => colorName(f.color)))])}.`;
  }
  return sentence;
}

export function describeGrid(
  calls: readonly { fn: string; args: readonly unknown[] }[],
): string | null {
  if (calls.length === 0) return null;
  const state = simulateGrid(calls);
  const size = `Grid of ${state.cols} × ${state.rows} cells`;
  if (state.cells.size === 0) return `${size}, all empty.`;
  const byColor = new Map<string, number>();
  for (const color of state.cells.values()) {
    const name = colorName(color);
    byColor.set(name, (byColor.get(name) ?? 0) + 1);
  }
  const parts = [...byColor].sort((a, b) => b[1] - a[1]).map(([c, n]) => `${n} ${c}`);
  return `${size} with ${state.cells.size} coloured: ${list(parts)}.`;
}

export function describeChart(
  calls: readonly { fn: string; args: readonly unknown[] }[],
): string | null {
  if (calls.length === 0) return null;
  const state = simulateChart(calls);
  if (!state) return "The chart is empty.";
  const kind = state.type === "bar" ? "Bar chart" : "Line chart";
  const title = state.options.title ? ` "${state.options.title}"` : "";
  if (state.series?.length) {
    const short = (items: readonly string[]) =>
      items.length > 8 ? `${items.slice(0, 8).join(", ")}, …` : items.join(", ");
    const all = state.series.flatMap((s) => s.values);
    const each = state.series.map((s) => `${s.label} ${short(s.values.map(num))}`).join("; ");
    return `${kind}${title} with ${state.series.length} series over ${plural(state.labels.length, "label")} (${short(state.labels)}): ${each} (lowest ${num(Math.min(...all))}, highest ${num(Math.max(...all))}).`;
  }
  const items = state.labels.map((l, i) => `${l} ${num(state.values[i]!)}`);
  const shown = items.length > 8 ? `${items.slice(0, 8).join(", ")}, …` : items.join(", ");
  const unit = state.type === "bar" ? "bar" : "point";
  return `${kind}${title} with ${plural(state.values.length, unit)}: ${shown} (lowest ${num(Math.min(...state.values))}, highest ${num(Math.max(...state.values))}).`;
}

export function describeCards(
  calls: readonly { fn: string; args: readonly unknown[] }[],
): string | null {
  let cards: string[] = [];
  for (const call of calls) {
    if (call.fn === "clear") cards = [];
    if (call.fn !== "render") continue;
    const data = call.args[0] as Record<string, unknown> | undefined;
    const title = data && (data.title ?? data.name);
    const fields = data
      ? Object.keys(data).filter((k) => k !== "title" && k !== "name" && k !== "image").length
      : 0;
    cards.push(
      `a card${title !== undefined ? ` "${String(title)}"` : ""} with ${plural(fields, "field")}`,
    );
  }
  if (cards.length === 0) return null;
  return `Shows ${list(cards)}.`;
}

/** The description for `RunResult.canvasDescription`. */
export function describeCanvas(helperCalls: readonly HelperCall[]): string {
  const by = (helper: string) =>
    helperCalls
      .filter((c) => c.helper === helper)
      .map((c) => ({ fn: c.fn, args: c.args.map((a) => deserialize(a)) }));
  const pen = by("hoist/pen").filter((c) => !["position", "heading", "replay"].includes(c.fn));
  const parts = [
    describeGrid(by("hoist/grid")),
    describeChart(by("hoist/chart")),
    describePen(pen),
    describeCards(by("hoist/card")),
  ].filter((p): p is string => Boolean(p));
  return parts.length ? parts.join(" ") : "The canvas is empty.";
}
