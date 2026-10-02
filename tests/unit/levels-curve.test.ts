/** The published level curve (SPEC 5.15): level n needs 50·n·(n−1) XP in total. */
import { describe, expect, it } from "vitest";
import { levelFor, xpForLevel } from "@/lib/progress/levels";
import { goalProgress, todaysGoal } from "@/lib/progress/goals";

describe("levels", () => {
  it("publishes the thresholds", () => {
    expect([1, 2, 3, 4, 5, 10, 20].map(xpForLevel)).toEqual([0, 100, 300, 600, 1000, 4500, 19000]);
    expect(xpForLevel(0)).toBe(0);
  });

  it("finds the level and progress to the next", () => {
    expect(levelFor(0)).toMatchObject({
      level: 1,
      intoLevel: 0,
      span: 100,
      toNext: 100,
      progress: 0,
    });
    expect(levelFor(99)).toMatchObject({ level: 1, toNext: 1 });
    expect(levelFor(100)).toMatchObject({ level: 2, intoLevel: 0, span: 200 });
    expect(levelFor(1000)).toMatchObject({ level: 5, levelStartXp: 1000, nextLevelXp: 1500 });
    expect(levelFor(1250).progress).toBeCloseTo(0.5);
    expect(levelFor(-5).level).toBe(1);
    expect(levelFor(Number.NaN).level).toBe(1);
  });

  it("is exact at every threshold up to level 200", () => {
    for (let level = 1; level <= 200; level++) {
      const at = xpForLevel(level);
      expect(levelFor(at).level).toBe(level);
      if (at > 0) expect(levelFor(at - 1).level).toBe(level - 1);
    }
  });
});

describe("daily goal", () => {
  it("reports minutes against the goal", () => {
    expect(goalProgress(5, 20)).toEqual({ minutes: 5, goal: 20, ratio: 0.25, met: false });
    expect(goalProgress(45, 40)).toMatchObject({ ratio: 1, met: true });
    expect(goalProgress(3, 0).goal).toBe(20);
    expect(todaysGoal([{ day: "2026-03-10", minutes: 12 }], "2026-03-10", 10).met).toBe(true);
    expect(todaysGoal([], "2026-03-10", 10).minutes).toBe(0);
  });
});
