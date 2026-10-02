/**
 * `drawsClosedShape` (hoist/pen): some continuous drawn path comes back to a point it already
 * passed, with at least `minLines` lines in between (so a stray line before the shape, or a tail
 * after it, does not hide a closed shape). args: `[minLines?]` (default 3).
 */
import type { HelperCallPredicate } from "../types";
import { type Point, pointText, samePoint, simulatePen } from "./pen-sim";

/** True when `path` returns to an earlier point after at least `minLines` lines. */
export function closesLoop(path: readonly Point[], minLines: number): boolean {
  for (let i = 0; i < path.length; i++) {
    for (let j = i + minLines; j < path.length; j++) {
      if (samePoint(path[i]!, path[j]!)) return true;
    }
  }
  return false;
}

export const drawsClosedShape: HelperCallPredicate = (calls, args) => {
  const minLines = typeof args[0] === "number" ? args[0] : 3;
  const { paths, segments } = simulatePen(calls);
  if (segments.length === 0) return { pass: false, actual: "the pen did not draw any lines" };
  if (paths.some((p) => closesLoop(p, minLines))) return { pass: true };
  const longest = paths.reduce((a, b) => (b.length > a.length ? b : a), paths[0]!);
  const lines = longest.length - 1;
  const start = longest[0]!;
  const end = longest.at(-1)!;
  if (closesLoop(longest, 1)) {
    return {
      pass: false,
      actual: `a closed path with only ${lines} line${lines === 1 ? "" : "s"}`,
    };
  }
  const gap = Math.round(Math.hypot(end.x - start.x, end.y - start.y) * 10) / 10;
  return {
    pass: false,
    actual: `${lines} connected line${lines === 1 ? "" : "s"} starting at ${pointText(start)} and ending ${gap} steps away from that start`,
  };
};
