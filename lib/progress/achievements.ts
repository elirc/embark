/**
 * Achievements (SPEC 5.15: "at least 20, tied to real milestones"). Each one is a pure
 * predicate over the learner's progress, so the device (dashboard) and the server (every sync)
 * evaluate the same rules on the same rows. Once earned, an achievement is a stored row and is
 * never taken away.
 *
 * Hint use is not recorded anywhere, so no achievement depends on it; the "without revealing"
 * ones use the recorded reveals instead.
 */
import type { ContentIndex } from "./content-index";
import { levelFor } from "./levels";
import { streakFromActivity } from "./streaks";
import type { Completion, EarnedAchievement, ProgressData } from "./types";
import { practiceOf } from "./practice-ids";

export interface AchievementStats {
  tasks: number;
  exercises: number;
  lessons: number;
  projects: number;
  challenges: number;
  hardChallenges: number;
  reviewAnswers: number;
  xp: number;
  level: number;
  longestStreak: number;
  goalDays: number;
  tracksComplete: number;
  firstTrackComplete: boolean;
  projectWithoutReveal: boolean;
  lessonWithoutReveal: boolean;
  perfectQuiz: boolean;
}

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  /** Icon name (rendered by components/dashboard/AchievementIcon). */
  icon: string;
  earned(stats: AchievementStats): boolean;
}

export const ACHIEVEMENTS: readonly AchievementDefinition[] = [
  {
    id: "first-task",
    title: "First task",
    description: "Complete a task in a guided project.",
    icon: "check",
    earned: (s) => s.tasks >= 1,
  },
  {
    id: "first-exercise",
    title: "Warmed up",
    description: "Pass your first lesson exercise.",
    icon: "pencil",
    earned: (s) => s.exercises >= 1,
  },
  {
    id: "first-lesson",
    title: "First lesson",
    description: "Finish a whole lesson, quiz included.",
    icon: "book",
    earned: (s) => s.lessons >= 1,
  },
  {
    id: "lessons-10",
    title: "Ten lessons",
    description: "Finish 10 lessons.",
    icon: "books",
    earned: (s) => s.lessons >= 10,
  },
  {
    id: "lessons-25",
    title: "Twenty-five lessons",
    description: "Finish 25 lessons.",
    icon: "books",
    earned: (s) => s.lessons >= 25,
  },
  {
    id: "clean-lesson",
    title: "Clean sheet",
    description: "Finish a lesson without revealing any exercise solution.",
    icon: "sparkle",
    earned: (s) => s.lessonWithoutReveal,
  },
  {
    id: "perfect-quiz",
    title: "Full marks",
    description: "Answer every quiz question in a lesson correctly.",
    icon: "target",
    earned: (s) => s.perfectQuiz,
  },
  {
    id: "first-project",
    title: "First build",
    description: "Finish a guided project.",
    icon: "hammer",
    earned: (s) => s.projects >= 1,
  },
  {
    id: "projects-5",
    title: "Five builds",
    description: "Finish 5 projects.",
    icon: "hammer",
    earned: (s) => s.projects >= 5,
  },
  {
    id: "project-no-reveal",
    title: "Built it yourself",
    description: "Finish a project without revealing any task's solution.",
    icon: "shield",
    earned: (s) => s.projectWithoutReveal,
  },
  {
    id: "first-challenge",
    title: "Challenger",
    description: "Solve your first challenge.",
    icon: "puzzle",
    earned: (s) => s.challenges >= 1,
  },
  {
    id: "first-hard-challenge",
    title: "Hard won",
    description: "Solve a hard challenge.",
    icon: "mountain",
    earned: (s) => s.hardChallenges >= 1,
  },
  {
    id: "challenges-25",
    title: "Problem solver",
    description: "Solve 25 challenges.",
    icon: "puzzle",
    earned: (s) => s.challenges >= 25,
  },
  {
    id: "streak-7",
    title: "One week",
    description: "Keep a 7-day streak (and earn a streak freeze).",
    icon: "flame",
    earned: (s) => s.longestStreak >= 7,
  },
  {
    id: "streak-30",
    title: "One month",
    description: "Keep a 30-day streak.",
    icon: "flame",
    earned: (s) => s.longestStreak >= 30,
  },
  {
    id: "xp-1000",
    title: "1,000 XP",
    description: "Earn 1,000 XP.",
    icon: "star",
    earned: (s) => s.xp >= 1000,
  },
  {
    id: "xp-5000",
    title: "5,000 XP",
    description: "Earn 5,000 XP.",
    icon: "star",
    earned: (s) => s.xp >= 5000,
  },
  {
    id: "level-5",
    title: "Level 5",
    description: "Reach level 5.",
    icon: "chevrons-up",
    earned: (s) => s.level >= 5,
  },
  {
    id: "level-10",
    title: "Level 10",
    description: "Reach level 10.",
    icon: "chevrons-up",
    earned: (s) => s.level >= 10,
  },
  {
    id: "first-review",
    title: "Looking back",
    description: "Answer your first review card.",
    icon: "repeat",
    earned: (s) => s.reviewAnswers >= 1,
  },
  {
    id: "reviews-50",
    title: "Fifty reviews",
    description: "Answer 50 review cards.",
    icon: "repeat",
    earned: (s) => s.reviewAnswers >= 50,
  },
  {
    id: "goal-met",
    title: "Goal reached",
    description: "Meet your daily goal.",
    icon: "clock",
    earned: (s) => s.goalDays >= 1,
  },
  {
    id: "goal-7",
    title: "Steady practice",
    description: "Meet your daily goal on 7 different days.",
    icon: "clock",
    earned: (s) => s.goalDays >= 7,
  },
  {
    id: "first-track",
    title: "First steps complete",
    description: "Finish every lesson and project in track 1.",
    icon: "flag",
    earned: (s) => s.firstTrackComplete,
  },
  {
    id: "tracks-3",
    title: "Three tracks",
    description: "Finish every lesson and project in 3 tracks.",
    icon: "map",
    earned: (s) => s.tracksComplete >= 3,
  },
];

export const ACHIEVEMENTS_BY_ID: ReadonlyMap<string, AchievementDefinition> = new Map(
  ACHIEVEMENTS.map((a) => [a.id, a]),
);

const done = (data: ProgressData, type: Completion["itemType"]) =>
  data.completions.filter((c) => c.itemType === type);

/** Which tracks have every lesson and project complete (tracks with no items never do). */
export function completedTracks(data: ProgressData, index: ContentIndex): string[] {
  const lessons = new Set(done(data, "lesson").map((c) => c.itemId));
  const projects = new Set(done(data, "project").map((c) => c.itemId));
  return index.tracks
    .filter(
      (t) =>
        t.lessons.length + t.projects.length > 0 &&
        t.lessons.every((l) => lessons.has(l.id)) &&
        t.projects.every((p) => projects.has(p.slug)),
    )
    .map((t) => t.slug);
}

export function achievementStats(
  data: ProgressData,
  index: ContentIndex,
  options: { today: string; dailyGoalMinutes: number },
): AchievementStats {
  const revealedIds = new Set([
    ...data.reveals.map((r) => `${r.itemType}:${r.itemId}`),
    ...data.completions.filter((c) => c.solutionRevealed).map((c) => `${c.itemType}:${c.itemId}`),
  ]);
  const anyRevealedUnder = (type: string, prefix: string) =>
    [...revealedIds].some((id) => id.startsWith(`${type}:${prefix}`));
  const challenges = done(data, "challenge");
  const projects = done(data, "project");
  const lessons = done(data, "lesson");
  const quizzes = done(data, "quiz");
  const exercises = done(data, "exercise");
  const xp = data.completions.reduce((sum, c) => sum + c.xp, 0);
  const tracks = completedTracks(data, index);
  return {
    tasks: done(data, "task").length,
    exercises: exercises.length,
    lessons: lessons.length,
    projects: projects.length,
    challenges: challenges.length,
    hardChallenges: challenges.filter(
      (c) =>
        (index.challenges[c.itemId]?.difficulty ??
          practiceOf(index, c.itemId)?.family.difficulty) === "hard",
    ).length,
    reviewAnswers: done(data, "review").length,
    xp,
    level: levelFor(xp).level,
    longestStreak: streakFromActivity(data.activity, options.today).longest,
    goalDays: data.activity.filter((d) => d.minutes >= options.dailyGoalMinutes).length,
    tracksComplete: tracks.length,
    firstTrackComplete: index.tracks.length > 0 && tracks.includes(index.tracks[0]!.slug),
    projectWithoutReveal: projects.some((p) => !anyRevealedUnder("task", `${p.itemId}/`)),
    lessonWithoutReveal: lessons.some(
      (l) =>
        exercises.some((e) => e.itemId.startsWith(`${l.itemId}/`)) &&
        !anyRevealedUnder("exercise", `${l.itemId}/`),
    ),
    perfectQuiz: lessons.some((l) => {
      const answers = quizzes.filter((q) => q.itemId.startsWith(`${l.itemId}/`));
      return answers.length > 0 && answers.every((q) => q.xp > 0);
    }),
  };
}

/** Ids of every achievement the progress qualifies for, in definition order. */
export function evaluateAchievements(
  data: ProgressData,
  index: ContentIndex,
  options: { today: string; dailyGoalMinutes: number },
): string[] {
  const stats = achievementStats(data, index, options);
  return ACHIEVEMENTS.filter((a) => a.earned(stats)).map((a) => a.id);
}

/** Achievements earned by the progress but not yet stored. */
export function newAchievements(
  data: ProgressData,
  index: ContentIndex,
  options: { today: string; dailyGoalMinutes: number },
): string[] {
  const have = new Set(data.achievements.map((a) => a.achievementId));
  return evaluateAchievements(data, index, options).filter((id) => !have.has(id));
}

/** Stored achievements, newest first, with their definitions (unknown ids are skipped). */
export function recentAchievements(
  earned: readonly EarnedAchievement[],
  limit = 6,
): (AchievementDefinition & { earnedAt: number })[] {
  return [...earned]
    .sort((a, b) => b.earnedAt - a.earnedAt || (a.achievementId < b.achievementId ? -1 : 1))
    .flatMap((e) => {
      const def = ACHIEVEMENTS_BY_ID.get(e.achievementId);
      return def ? [{ ...def, earnedAt: e.earnedAt }] : [];
    })
    .slice(0, limit);
}
