/**
 * `travelsWithPenUp` (hoist/pen): the pen reaches the point `[x, y]` with the pen lifted, so
 * no stray line is drawn on the way. args: `[x, y]`.
 */
import type { HelperCallPredicate } from "../types";
import { pointText, samePoint, simulatePen } from "./pen-sim";

export const travelsWithPenUp: HelperCallPredicate = (calls, args) => {
  const [x, y] = args;
  if (typeof x !== "number" || typeof y !== "number") {
    return { pass: false, actual: "the check needs a point [x, y]" };
  }
  const target = { x, y };
  const arrivals = simulatePen(calls).moves.filter((m) => samePoint(m.to, target));
  if (arrivals.some((m) => !m.drawn)) return { pass: true };
  if (arrivals.length === 0) {
    return { pass: false, actual: `the pen never went to ${pointText(target)}` };
  }
  return {
    pass: false,
    actual: `the pen was down on the way to ${pointText(target)}, so it drew a line there`,
  };
};
