/** Achievements (SPEC 5.15) and the dashboard view model. */
import { describe, expect, it } from "vitest";
import {
  ACHIEVEMENTS,
  achievementStats,
  completedTracks,
  evaluateAchievements,
  newAchievements,
  recentAchievements,
} from "@/lib/progress/achievements";
import {
  buildContentIndex,
  lessonTitle,
  projectTitle,
  type ContentIndex,
} from "@/lib/progress/content-index";
import {
  activityGrid,
  continueTarget,
  dashboardModel,
  firstStep,
  lastTouched,
} from "@/lib/progress/dashboard";
import { addDays, dayRange } from "@/lib/progress/days";
import { emptyProgress } from "@/lib/progress/merge";
import type { Completion, ProgressData } from "@/lib/progress/types";

const INDEX: ContentIndex = {
  tracks: [
    {
      slug: "first-steps",
      title: "First steps",
      order: 1,
      lessons: [
        { id: "first-steps/what-is-a-program", title: "What is a program?" },
        { id: "first-steps/printing", title: "Printing" },
      ],
      projects: [{ slug: "constellation-map", title: "Constellation map" }],
    },
    {
      slug: "logic",
      title: "Logic",
      order: 2,
      lessons: [{ id: "logic/if", title: "If" }],
      projects: [],
    },
  ],
  challenges: {
    "greet-name": { title: "Greet a name", difficulty: "easy", track: "first-steps" },
    "format-duration": { title: "Format a duration", difficulty: "hard", track: "first-steps" },
  },
};

const OPTS = { today: "2026-03-10", dailyGoalMinutes: 20 };

const done = (
  itemType: Completion["itemType"],
  itemId: string,
  xp = 10,
  extra: Partial<Completion> = {},
): Completion => ({ itemType, itemId, xp, solutionRevealed: false, completedAt: 1000, ...extra });

const data = (patch: Partial<ProgressData>): ProgressData => ({ ...emptyProgress(), ...patch });

describe("achievements", () => {
  it("defines at least 20 distinct achievements with titles, descriptions and icons", () => {
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(20);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
    for (const a of ACHIEVEMENTS) {
      expect(a.title.length).toBeGreaterThan(2);
      expect(a.description).toMatch(/\.$/);
      expect(a.icon).toMatch(/^[a-z-]+$/);
    }
    expect(ACHIEVEMENTS.map((a) => a.id)).not.toContain("night-owl");
  });

  it("earns nothing for no progress", () => {
    expect(evaluateAchievements(emptyProgress(), INDEX, OPTS)).toEqual([]);
  });

  it("earns the first-time achievements", () => {
    const progress = data({
      completions: [
        done("task", "constellation-map/first-star"),
        done("exercise", "first-steps/printing/say-hello"),
        done("lesson", "first-steps/printing", 50),
        done("quiz", "first-steps/printing/q1", 5),
        done("project", "constellation-map", 200),
        done("challenge", "greet-name", 20),
        done("review", "first-steps/printing/q1@2026-03-10", 2),
      ],
      activity: [{ day: "2026-03-10", minutes: 25, xp: 297, items: 7 }],
    });
    const earned = evaluateAchievements(progress, INDEX, OPTS);
    expect(earned).toEqual(
      expect.arrayContaining([
        "first-task",
        "first-exercise",
        "first-lesson",
        "clean-lesson",
        "perfect-quiz",
        "first-project",
        "project-no-reveal",
        "first-challenge",
        "first-review",
        "goal-met",
      ]),
    );
    expect(earned).not.toContain("first-hard-challenge");
    expect(earned).not.toContain("first-track");
  });

  it("does not count revealed solutions toward the no-reveal achievements", () => {
    const progress = data({
      completions: [
        done("task", "constellation-map/first-star", 5, { solutionRevealed: true }),
        done("project", "constellation-map", 200),
        done("exercise", "first-steps/printing/say-hello", 10),
        done("lesson", "first-steps/printing", 50),
        done("quiz", "first-steps/printing/q1", 0),
      ],
      reveals: [{ itemType: "exercise", itemId: "first-steps/printing/say-hello", revealedAt: 1 }],
    });
    const stats = achievementStats(progress, INDEX, OPTS);
    expect(stats).toMatchObject({
      projectWithoutReveal: false,
      lessonWithoutReveal: false,
      perfectQuiz: false,
    });
  });

  it("counts hard challenges by the curriculum's difficulty", () => {
    const progress = data({ completions: [done("challenge", "format-duration", 80)] });
    expect(evaluateAchievements(progress, INDEX, OPTS)).toContain("first-hard-challenge");
  });

  it("recognises streaks, XP, levels, reviews and goals", () => {
    const days = dayRange(addDays("2026-03-10", -29), "2026-03-10");
    const progress = data({
      completions: [
        done("project", "a", 4000),
        done("project", "b", 1000),
        ...Array.from({ length: 50 }, (_, i) => done("review", `t/l/q@${i}`, 2)),
      ],
      activity: days.map((day) => ({ day, minutes: 25, xp: 10, items: 1 })),
    });
    const earned = evaluateAchievements(progress, INDEX, OPTS);
    for (const id of [
      "streak-7",
      "streak-30",
      "xp-1000",
      "xp-5000",
      "level-5",
      "level-10",
      "reviews-50",
      "goal-7",
    ]) {
      expect(earned).toContain(id);
    }
  });

  it("finishes a track when every lesson and project is complete", () => {
    const progress = data({
      completions: [
        done("lesson", "first-steps/what-is-a-program", 50),
        done("lesson", "first-steps/printing", 50),
        done("project", "constellation-map", 200),
        done("lesson", "logic/if", 50),
      ],
    });
    expect(completedTracks(progress, INDEX)).toEqual(["first-steps", "logic"]);
    expect(evaluateAchievements(progress, INDEX, OPTS)).toContain("first-track");
    expect(evaluateAchievements(progress, INDEX, OPTS)).not.toContain("tracks-3");
  });

  it("reports only new achievements and lists recent ones newest first", () => {
    const progress = data({
      completions: [done("task", "p/t"), done("exercise", "t/l/e")],
      achievements: [{ achievementId: "first-task", earnedAt: 5 }],
    });
    expect(newAchievements(progress, INDEX, OPTS)).toEqual(["first-exercise"]);
    const recent = recentAchievements([
      { achievementId: "first-task", earnedAt: 5 },
      { achievementId: "unknown", earnedAt: 9 },
      { achievementId: "xp-1000", earnedAt: 7 },
    ]);
    expect(recent.map((a) => a.id)).toEqual(["xp-1000", "first-task"]);
  });
});

describe("content index", () => {
  it("builds tracks in order, skipping drafts and missing items", () => {
    const index = buildContentIndex({
      tracks: [
        { slug: "b", title: "B", order: 2, lessons: ["x"], projects: ["missing"], draft: false },
        { slug: "a", title: "A", order: 1, lessons: ["one", "gone"], projects: ["p"] },
        { slug: "d", title: "Draft", order: 3, lessons: [], projects: [], draft: true },
      ],
      lessons: [
        { track: "a", slug: "one", title: "One" },
        { track: "b", slug: "x", title: "X" },
      ],
      projects: [{ slug: "p", title: "P" }],
      challenges: [{ id: "c", title: "C", difficulty: "medium", track: "a" }],
    } as never);
    expect(index.tracks.map((t) => t.slug)).toEqual(["a", "b"]);
    expect(index.tracks[0]!.lessons).toEqual([{ id: "a/one", title: "One" }]);
    expect(index.tracks[1]!.projects).toEqual([]);
    expect(index.challenges.c).toEqual({ title: "C", difficulty: "medium", track: "a" });
    expect(lessonTitle(index, "b/x")).toBe("X");
    expect(lessonTitle(index, "zz")).toBeUndefined();
    expect(projectTitle(index, "p")).toBe("P");
    expect(projectTitle(index, "zz")).toBeUndefined();
  });
});

describe("dashboard model", () => {
  it("is empty for a new learner and points at the first lesson", () => {
    const model = dashboardModel(emptyProgress(), INDEX, { ...OPTS, dueReviews: 0 });
    expect(model.empty).toBe(true);
    expect(model.firstStep).toMatchObject({
      href: "/lessons/first-steps/what-is-a-program",
      title: "What is a program?",
      action: "Start",
    });
    expect(model.continueTarget).toBeNull();
    expect(model.tracks.map((t) => t.percent)).toEqual([0, 0]);
    expect(firstStep({ tracks: [], challenges: {} })).toBeNull();
  });

  it("continues the last unfinished lesson, project or challenge", () => {
    const progress = data({
      completions: [
        done("lesson", "first-steps/what-is-a-program", 50, { completedAt: 100 }),
        done("exercise", "first-steps/printing/say-hello", 10, { completedAt: 200 }),
      ],
      savedCode: [
        {
          scope: "project",
          scopeId: "constellation-map",
          files: { "main.js": "x" },
          updatedAt: 300,
          fileUpdatedAt: { "main.js": 300 },
        },
      ],
    });
    expect(continueTarget(progress, INDEX)).toMatchObject({
      kind: "project",
      href: "/projects/constellation-map/build",
      title: "Constellation map",
      action: "Continue",
    });
    const lessonOnly = { ...progress, savedCode: [] };
    expect(continueTarget(lessonOnly, INDEX)).toMatchObject({
      href: "/lessons/first-steps/printing",
      action: "Continue",
    });
    const challenge = data({
      savedCode: [
        { scope: "challenge", scopeId: "greet-name", files: {}, updatedAt: 5, fileUpdatedAt: {} },
      ],
    });
    expect(continueTarget(challenge, INDEX)).toMatchObject({
      href: "/challenges/greet-name",
      title: "Greet a name",
    });
    expect(
      lastTouched(
        data({
          savedCode: [
            { scope: "snippet", scopeId: "s", files: {}, updatedAt: 5, fileUpdatedAt: {} },
          ],
        }),
      ),
    ).toBeNull();
  });

  it("suggests the next item after finished work, then later tracks", () => {
    const afterLesson = data({
      completions: [done("lesson", "first-steps/what-is-a-program", 50)],
    });
    expect(continueTarget(afterLesson, INDEX)).toMatchObject({
      href: "/lessons/first-steps/printing",
      action: "Start",
    });
    const trackDone = data({
      completions: [
        done("lesson", "first-steps/what-is-a-program", 50),
        done("lesson", "first-steps/printing", 50),
        done("project", "constellation-map", 200, { completedAt: 5000 }),
      ],
    });
    expect(continueTarget(trackDone, INDEX)).toMatchObject({ href: "/lessons/logic/if" });
    const lessonsDone = data({
      completions: [
        done("lesson", "first-steps/what-is-a-program", 50),
        done("lesson", "first-steps/printing", 50, { completedAt: 2000 }),
      ],
    });
    expect(continueTarget(lessonsDone, INDEX)).toMatchObject({ kind: "project", action: "Start" });
    const all = data({ completions: [...trackDone.completions, done("lesson", "logic/if", 50)] });
    expect(continueTarget(all, INDEX)).toBeNull();
    const section = data({ completions: [done("section", "first-steps/printing#0", 0)] });
    expect(continueTarget(section, INDEX)).toMatchObject({ href: "/lessons/first-steps/printing" });
    const unknown = data({ completions: [done("challenge", "who-knows", 20)] });
    expect(continueTarget(unknown, INDEX)).toMatchObject({
      href: "/lessons/first-steps/what-is-a-program",
    });
  });

  it("builds the 12-week grid ending with this week, and track progress", () => {
    const progress = data({
      completions: [done("lesson", "first-steps/printing", 50)],
      activity: [
        { day: "2026-03-10", minutes: 40, xp: 60, items: 3 },
        { day: "2026-03-09", minutes: 3, xp: 0, items: 0 },
        { day: "2026-03-08", minutes: 0, xp: 10 },
      ],
    });
    const grid = activityGrid(progress, "2026-03-10"); // a Tuesday
    expect(grid).toHaveLength(12);
    expect(grid.every((w) => w.length === 7)).toBe(true);
    expect(grid[11]![0]!.day).toBe("2026-03-08");
    expect(grid[11]![2]).toMatchObject({ day: "2026-03-10", level: 4, future: false });
    expect(grid[11]![1]).toMatchObject({ level: 1 });
    expect(grid[11]![0]).toMatchObject({ items: 1, level: 1 });
    expect(grid[11]![3]!.future).toBe(true);
    expect(grid[0]![0]!.day).toBe("2025-12-21");
    const model = dashboardModel(progress, INDEX, { ...OPTS, dueReviews: 4 });
    expect(model.empty).toBe(false);
    expect(model.tracks[0]).toMatchObject({ done: 1, total: 3, percent: 33 });
    expect(model).toMatchObject({ xp: 50, dueReviews: 4, goal: { minutes: 40, met: true } });
    // 9 March had minutes but no completion, so only today counts.
    expect(model.streak.current).toBe(1);
    expect(
      dashboardModel(
        progress,
        {
          tracks: [{ slug: "e", title: "E", order: 1, lessons: [], projects: [] }],
          challenges: {},
        },
        { ...OPTS, dueReviews: 0 },
      ).tracks[0]!.percent,
    ).toBe(0);
  });
});
