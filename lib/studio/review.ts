import { latestAttempts } from "./data";
import { STUDIO_MODES } from "./modes";
import type { ConceptSummary, PlanItem } from "./planner";
import type { StudioAttempt, StudioData } from "./types";

const DAY = 86_400_000;
const INTERVALS = [1, 3, 7, 14, 30];
export interface ReviewItem extends PlanItem {
  dueAt: number;
  intervalDays: number;
  outcome: StudioAttempt["outcome"];
}

/** A transparent practice schedule, not a claim to measure memory or mastery. */
export function reviewSchedule(
  data: StudioData,
  validIds: ReadonlySet<string>,
  now: number,
): ReviewItem[] {
  const histories = new Map<string, StudioAttempt[]>();
  for (const attempt of data.attempts) {
    if (
      !validIds.has(attempt.conceptId) ||
      !Number.isFinite(Date.parse(attempt.at)) ||
      Date.parse(attempt.at) > now
    )
      continue;
    const key = `${attempt.conceptId}:${attempt.modeId}`;
    const items = histories.get(key) ?? [];
    items.push(attempt);
    histories.set(key, items);
  }
  return [...histories.values()]
    .flatMap((history): ReviewItem[] => {
      history.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
      const last = history[history.length - 1]!;
      // A later written/reading self-assessment resolves its earlier revisit request,
      // but does not start a recall schedule or count as a checked success.
      if (last.outcome === "completed" && last.modeId !== "recall") return [];
      let successes = 0;
      let lastAdvance = -Infinity;
      for (const attempt of history) {
        if (attempt.outcome === "completed" && attempt.modeId !== "recall") continue;
        if (attempt.outcome === "incorrect" || attempt.outcome === "revisit") {
          successes = 0;
          lastAdvance = -Infinity;
        } else if (Date.parse(attempt.at) - lastAdvance >= DAY) {
          successes++;
          lastAdvance = Date.parse(attempt.at);
        }
      }
      const intervalDays = successes
        ? INTERVALS[Math.min(successes - 1, INTERVALS.length - 1)]!
        : 0;
      return [
        {
          conceptId: last.conceptId,
          modeId: last.modeId,
          outcome: last.outcome,
          intervalDays,
          dueAt: (successes ? lastAdvance : Date.parse(last.at)) + intervalDays * DAY,
        },
      ];
    })
    .sort((a, b) => a.dueAt - b.dueAt || a.conceptId.localeCompare(b.conceptId));
}

export function dueReviewPlan(
  schedule: readonly ReviewItem[],
  data: StudioData,
  now: number,
  count = 12,
): PlanItem[] {
  return schedule
    .filter((item) => item.dueAt <= now && data.ratings[item.modeId] !== "hide")
    .slice(0, Math.max(1, Math.min(12, count)))
    .map(({ conceptId, modeId }) => ({ conceptId, modeId }));
}

export type EvidenceStatus = "new" | "exploring" | "practicing" | "revisit";
export function conceptEvidence(concepts: readonly ConceptSummary[], data: StudioData) {
  const latest = latestAttempts(data);
  return concepts.map((concept) => {
    const attempts = latest.filter((item) => item.conceptId === concept.id);
    const checked = attempts.filter(
      (item) => item.outcome === "correct" || item.outcome === "incorrect",
    );
    const correct = checked.filter((item) => item.outcome === "correct").length;
    const status: EvidenceStatus = !attempts.length
      ? "new"
      : attempts.some((item) => item.outcome === "incorrect" || item.outcome === "revisit")
        ? "revisit"
        : correct > 0
          ? "practicing"
          : "exploring";
    return {
      concept,
      status,
      correct,
      checked: checked.length,
      modesTried: attempts.filter((item) => STUDIO_MODES.some((mode) => mode.id === item.modeId))
        .length,
    };
  });
}
