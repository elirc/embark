/**
 * Replays recorded `hoist/pen` calls into geometry, so predicates can reason about what was
 * drawn rather than how it was typed.
 *
 * The geometry comes from the pen helper's own model (`lib/helpers/pen-model.ts`, milestone 2),
 * so checks and the canvas always agree: the pen starts at (0, 0) facing up with the pen down,
 * `turn(d)` turns clockwise, `y` grows upward, `goto` and `circle` are absolute, and a circle is
 * only drawn while the pen is down.
 */
import { applyPenCall, createPenState, type PenOp } from "@/lib/helpers/pen-model";
import { deserialize } from "@/lib/runner/serialize";
import type { HelperCall, SerializedValue } from "@/lib/runner/types";
import { numberOf } from "../equal";

export interface Point {
  x: number;
  y: number;
}
export interface Segment {
  from: Point;
  to: Point;
  color: string;
  width: number;
}
export interface CircleMark {
  center: Point;
  radius: number;
  color: string;
}
export interface PenMove {
  to: Point;
  drawn: boolean;
  via: "move" | "goto";
}

export interface PenDrawing {
  segments: Segment[];
  circles: CircleMark[];
  /** Colours used by something visible (a line, circle or fill), in first-use order. */
  colors: string[];
  /** Every change of position, drawn or not. */
  moves: PenMove[];
  /** Continuous drawn paths: a new path starts whenever the pen jumps without drawing. */
  paths: Point[][];
}

export const DEFAULT_PEN_COLOR = "black";
/** Two points closer than this count as the same point. */
export const POINT_TOLERANCE = 0.5;

export function num(v: SerializedValue | undefined, fallback = NaN): number {
  if (!v) return fallback;
  const n = numberOf(v);
  if (n !== undefined) return n;
  if (v.type === "string" && v.value.trim() !== "" && !Number.isNaN(Number(v.value))) {
    return Number(v.value);
  }
  return fallback;
}

export function str(v: SerializedValue | undefined): string | undefined {
  if (!v) return undefined;
  if (v.type === "string") return v.value;
  if (v.type === "number") return String(numberOf(v));
  return undefined;
}

export const samePoint = (a: Point, b: Point, tolerance = POINT_TOLERANCE) =>
  Math.abs(a.x - b.x) <= tolerance && Math.abs(a.y - b.y) <= tolerance;

export function simulatePen(calls: readonly HelperCall[]): PenDrawing {
  const state = createPenState();
  const drawing: PenDrawing = { segments: [], circles: [], colors: [], moves: [], paths: [] };
  let path: Point[] | null = null;
  const addColor = (c: string) => {
    if (!drawing.colors.includes(c)) drawing.colors.push(c);
  };

  for (const call of calls) {
    const before = { x: state.x, y: state.y };
    let ops: PenOp[];
    try {
      ops = applyPenCall(state, call.fn, call.args.map(deserialize));
    } catch {
      continue; // the learner saw this call fail; it drew nothing
    }
    for (const op of ops) {
      if (op.type === "line") {
        const from = { x: op.x1, y: op.y1 };
        const to = { x: op.x2, y: op.y2 };
        if (!path || !samePoint(path.at(-1)!, from, 1e-9)) {
          path = [from];
          drawing.paths.push(path);
        }
        path.push(to);
        drawing.segments.push({ from, to, color: op.color, width: op.width });
        addColor(op.color);
      } else if (op.type === "circle") {
        drawing.circles.push({ center: { x: op.x, y: op.y }, radius: op.r, color: op.color });
        addColor(op.color);
      } else {
        addColor(op.color);
      }
    }
    const to = { x: state.x, y: state.y };
    if (!samePoint(before, to, 1e-9) || call.fn === "goto" || call.fn === "move") {
      const drawn = ops.some((op) => op.type === "line");
      drawing.moves.push({ to, drawn, via: call.fn === "move" ? "move" : "goto" });
      if (!drawn) path = null;
    }
  }
  return drawing;
}

export const pointText = (p: Point) => {
  const r = (n: number) => {
    const v = Math.round(n * 10) / 10;
    return Object.is(v, -0) ? "0" : String(v);
  };
  return `(${r(p.x)}, ${r(p.y)})`;
};

/** Parse an authored point: `[x, y]` or `{ x, y }`. */
export function toPoint(value: unknown): Point | undefined {
  if (Array.isArray(value) && value.length >= 2) {
    const [x, y] = value;
    if (typeof x === "number" && typeof y === "number") return { x, y };
  }
  if (value && typeof value === "object" && "x" in value && "y" in value) {
    const { x, y } = value as { x: unknown; y: unknown };
    if (typeof x === "number" && typeof y === "number") return { x, y };
  }
  return undefined;
}
