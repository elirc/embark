/**
 * Daily goal (SPEC 5.15): the learner picks 10, 20 or 40 active minutes a day (settings
 * `dailyGoalMinutes`); active minutes are counted by `useActivityMinutes` (activity.ts).
 */
import type { ActivityDay } from "./types";

export const DAILY_GOAL_CHOICES = [10, 20, 40] as const;
export type DailyGoal = (typeof DAILY_GOAL_CHOICES)[number];

export interface GoalProgress {
  minutes: number;
  goal: number;
  /** 0 to 1 (capped). */
  ratio: number;
  met: boolean;
}

export function goalProgress(minutes: number, goal: number): GoalProgress {
  const safeGoal = goal > 0 ? goal : DAILY_GOAL_CHOICES[1];
  const safeMinutes = Math.max(0, Math.floor(minutes));
  return {
    minutes: safeMinutes,
    goal: safeGoal,
    ratio: Math.min(1, safeMinutes / safeGoal),
    met: safeMinutes >= safeGoal,
  };
}

/** Today's progress toward the goal from the activity rows. */
export function todaysGoal(
  activity: readonly Pick<ActivityDay, "day" | "minutes">[],
  today: string,
  goal: number,
): GoalProgress {
  return goalProgress(activity.find((d) => d.day === today)?.minutes ?? 0, goal);
}
