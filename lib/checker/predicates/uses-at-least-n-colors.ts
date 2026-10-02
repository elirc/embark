/**
 * `usesAtLeastNColors` (hoist/pen): lines, circles and fills use at least N different colours.
 * args: `[n]` (default 2). A colour only counts once something is drawn with it.
 */
import type { HelperCallPredicate } from "../types";
import { simulatePen } from "./pen-sim";

export const usesAtLeastNColors: HelperCallPredicate = (calls, args) => {
  const n = typeof args[0] === "number" ? args[0] : 2;
  const { colors } = simulatePen(calls);
  if (colors.length >= n) return { pass: true };
  if (colors.length === 0) return { pass: false, actual: "nothing was drawn" };
  return {
    pass: false,
    actual: `${colors.length} colour${colors.length === 1 ? "" : "s"} in the drawing (${colors.join(", ")})`,
  };
};
