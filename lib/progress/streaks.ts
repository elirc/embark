/**
 * Streaks and streak freezes (SPEC 5.15).
 *
 * - A day counts when the learner completed at least one task, exercise, quiz answer, challenge
 *   or review card that day, in their local time zone (`ActivityDay.items > 0`; rows written
 *   before milestone 6 have no `items` and count when they earned XP).
 * - Every 7 counted days in a running streak earn one freeze, holding at most two.
 * - A missed day (before today) uses a freeze when one is available: the streak survives but
 *   does not grow. Without a freeze the streak resets to 0.
 * - Today never breaks a streak: until the day ends, the streak still stands on yesterday.
 *
 * The streak is derived from the activity days alone, so there is no streak state to sync:
 * every device and the server compute the same answer from the same days.
 */
import { addDays } from "./days";
import type { ActivityDay } from "./types";

export const FREEZE_EVERY_DAYS = 7;
export const MAX_FREEZES = 2;

/** Whether an activity row counts toward the streak. */
export function isStreakDay(row: Pick<ActivityDay, "items" | "xp">): boolean {
  if (typeof row.items === "number") return row.items > 0;
  return row.xp > 0;
}

export interface StreakInfo {
  /** Days in the current streak (counted days only; frozen days keep it alive). */
  current: number;
  /** Longest streak ever. */
  longest: number;
  /** Freezes available now (0 to 2). */
  freezes: number;
  /** Missed days a freeze covered in the current streak. */
  frozenDays: string[];
  /** Whether today already counts. */
  activeToday: boolean;
}

/** Compute the streak as of `today` from the days that counted. */
export function computeStreak(countedDays: Iterable<string>, today: string): StreakInfo {
  const days = new Set<string>();
  for (const day of countedDays) if (day <= today) days.add(day);
  const sorted = [...days].sort();
  const result: StreakInfo = {
    current: 0,
    longest: 0,
    freezes: 0,
    frozenDays: [],
    activeToday: days.has(today),
  };
  if (sorted.length === 0) return result;

  let streak = 0;
  let freezes = 0;
  let frozen: string[] = [];
  const count = () => {
    streak++;
    if (streak % FREEZE_EVERY_DAYS === 0) freezes = Math.min(MAX_FREEZES, freezes + 1);
    result.longest = Math.max(result.longest, streak);
  };
  for (let day = sorted[0]!; day < today; day = addDays(day, 1)) {
    if (days.has(day)) {
      count();
    } else if (streak > 0 && freezes > 0) {
      freezes--;
      frozen.push(day);
    } else {
      streak = 0;
      frozen = [];
    }
  }
  if (result.activeToday) count();
  result.current = streak;
  result.freezes = freezes;
  result.frozenDays = streak > 0 ? frozen : [];
  return result;
}

/** Streak from activity rows (only rows that count). */
export function streakFromActivity(activity: readonly ActivityDay[], today: string): StreakInfo {
  return computeStreak(
    activity.filter(isStreakDay).map((row) => row.day),
    today,
  );
}
