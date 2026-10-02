/**
 * `linesConnect` (hoist/pen): a drawn line joins each consecutive pair of listed points, in
 * either direction. args: `[points]` as `[[x, y], ...]`. List the first point again at the end
 * to require a closed outline.
 */
import type { HelperCallPredicate } from "../types";
import { pointText, samePoint, simulatePen, toPoint } from "./pen-sim";

export const linesConnect: HelperCallPredicate = (calls, args) => {
  const points = (Array.isArray(args[0]) ? args[0] : []).map(toPoint);
  const { segments } = simulatePen(calls);
  if (segments.length === 0) return { pass: false, actual: "the pen did not draw any lines" };
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i];
    const b = points[i + 1];
    const joined =
      a !== undefined &&
      b !== undefined &&
      segments.some(
        (s) =>
          (samePoint(s.from, a) && samePoint(s.to, b)) ||
          (samePoint(s.from, b) && samePoint(s.to, a)),
      );
    if (!joined) {
      const where = a && b ? `${pointText(a)} and ${pointText(b)}` : `points ${i + 1} and ${i + 2}`;
      // Only lines that touch one of the listed points say anything useful.
      const known = points.filter((p): p is NonNullable<typeof p> => p !== undefined);
      const touching = segments.filter((s) =>
        known.some((p) => samePoint(s.from, p) || samePoint(s.to, p)),
      );
      if (touching.length === 0) {
        return {
          pass: false,
          actual: `no line joins ${where}, and none of the ${segments.length} lines drawn start or end at any of the points in the task`,
        };
      }
      const ends = touching
        .slice(0, 4)
        .map((s) => `${pointText(s.from)} to ${pointText(s.to)}`)
        .join(", ");
      const more = touching.length > 4 ? `, and ${touching.length - 4} more` : "";
      return {
        pass: false,
        actual: `no line joins ${where}; the lines that reach those points go from ${ends}${more}`,
      };
    }
  }
  return { pass: true };
};
