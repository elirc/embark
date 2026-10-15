/**
 * The checker entry points UI code calls, with the check implementations loaded on first use
 * (milestone 12, performance). lib/checker/run.ts imports every check, and with them acorn,
 * astring and the AST helpers: none of that is needed to render or hydrate a page, only when the
 * learner presses Check. `preloadChecker()` warms it (e.g. once the page is idle).
 *
 * The functions have the same signatures and results as their eager versions in run.ts and
 * challenge.ts; they are async already, so callers do not change.
 */
import type { runChallenge as RunChallenge } from "./challenge";
import type * as RunModule from "./run";
import type { runTask as RunTask } from "./run";

let loading: Promise<typeof RunModule> | null = null;

/** Load the check implementations (idempotent). A failed load is retried on the next call. */
export function preloadChecker(): Promise<typeof RunModule> {
  loading ??= import("./run").catch((error: unknown) => {
    loading = null;
    throw error;
  });
  return loading;
}

/** `runTask` from lib/checker/run.ts, loaded on first use. */
export async function runTask(...args: Parameters<typeof RunTask>): ReturnType<typeof RunTask> {
  return (await preloadChecker()).runTask(...args);
}

/** `runChallenge` from lib/checker/challenge.ts, loaded on first use. */
export async function runChallenge(
  ...args: Parameters<typeof RunChallenge>
): ReturnType<typeof RunChallenge> {
  return (await import("./challenge")).runChallenge(...args);
}
