/**
 * Plain constants from lib/content/schemas.ts that client components need at runtime, kept in a
 * module without zod (milestone 12, performance): importing a value from schemas.ts puts the
 * whole zod library in the page's first load. schemas.ts re-exports both, so existing imports
 * keep working; client components import from here.
 */
/** How code runs (RunModeSchema in schemas.ts is built from this list). */
export const RUN_MODES = ["console", "dom", "canvas"] as const;
export type RunMode = (typeof RUN_MODES)[number];

/** Default entry file for each mode when an exercise or project does not name one. */
export const DEFAULT_ENTRY: Record<RunMode, string> = {
  console: "main.js",
  canvas: "main.js",
  dom: "index.html",
};

/**
 * Learner-facing helper libraries, imported by bare specifier (SPEC section 4).
 * `hoist/test` is the tiny test harness used by the test-writing lessons and the `tests`
 * check (track 9); the spec implies it but does not name it. See DECISIONS.md.
 */
export const HELPER_MODULES = [
  "hoist/pen",
  "hoist/grid",
  "hoist/card",
  "hoist/chart",
  "hoist/api",
  "hoist/test",
] as const;
