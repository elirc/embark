/**
 * `circlesAt` (hoist/pen): a circle is drawn centred on each listed point.
 * args: `[points, radius?]` where `points` is `[[x, y], ...]` (or `{ x, y }` objects) and
 * `radius`, when given, must match too.
 */
import type { HelperCallPredicate } from "../types";
import { POINT_TOLERANCE, pointText, samePoint, simulatePen, toPoint } from "./pen-sim";

export const circlesAt: HelperCallPredicate = (calls, args) => {
  const points = (Array.isArray(args[0]) ? args[0] : []).map(toPoint);
  const radius = typeof args[1] === "number" ? args[1] : undefined;
  const { circles } = simulatePen(calls);
  if (circles.length === 0) return { pass: false, actual: "no circles were drawn" };
  const missing = points.findIndex(
    (p) =>
      !p ||
      !circles.some(
        (c) =>
          samePoint(c.center, p) &&
          (radius === undefined || Math.abs(c.radius - radius) <= POINT_TOLERANCE),
      ),
  );
  if (missing < 0) return { pass: true };
  const shown = circles
    .slice(0, 6)
    .map((c) => `${pointText(c.center)} radius ${Math.round(c.radius * 10) / 10}`)
    .join(", ");
  const more = circles.length > 6 ? `, and ${circles.length - 6} more` : "";
  const target = points[missing];
  const sizeOff =
    target && circles.some((c) => samePoint(c.center, target))
      ? ` (the circle at ${pointText(target)} has a different size)`
      : "";
  return {
    pass: false,
    actual: `${circles.length} circle${circles.length === 1 ? "" : "s"} at ${shown}${more}${sizeOff}`,
  };
};
