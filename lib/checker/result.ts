/**
 * `toTaskResult`, apart from run.ts (milestone 12, performance) so lib/checker/exercise.ts can
 * build results without loading every check implementation (acorn, astring) up front. run.ts
 * re-exports it.
 */
import type { CheckResult, TaskResult } from "./types";

/** Build a TaskResult from per-check results. */
export function toTaskResult(results: CheckResult[]): TaskResult {
  const firstFailure = results.find((r) => !r.pass);
  return {
    pass: results.length > 0 && !firstFailure,
    results,
    ...(firstFailure ? { firstFailure } : {}),
  };
}
