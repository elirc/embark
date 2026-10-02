/**
 * Challenge status from the progress store (SPEC 5.9 "status" filter):
 *
 * - solved: a `challenge` completion exists;
 * - in progress: the learner's code was saved (scope "challenge"); the solver only saves after an
 *   edit, so opening a challenge and leaving does not count;
 * - not started: neither.
 */
import { listCompletions, loadCode } from "@/lib/progress/local";
import type { ChallengeStatus } from "./filters";

export async function loadChallengeStatuses(
  ids: readonly string[],
): Promise<Record<string, ChallengeStatus>> {
  const solved = new Set((await listCompletions("challenge")).map((c) => c.itemId));
  const entries = await Promise.all(
    ids.map(async (id): Promise<[string, ChallengeStatus]> => {
      if (solved.has(id)) return [id, "solved"];
      return [id, (await loadCode("challenge", id)) ? "in-progress" : "not-started"];
    }),
  );
  return Object.fromEntries(entries);
}
