// @vitest-environment node
import { describe, expect, it } from "vitest";
import { challengeHref, continueTarget } from "@/lib/progress/dashboard";
import { EMPTY_CONTENT_INDEX, type ContentIndex } from "@/lib/progress/content-index";
import { practiceFamilyIndex } from "@/lib/progress/practice-index";
import { practiceId } from "@/lib/practice/selection";
import type { ProgressData } from "@/lib/progress/types";
import { achievementStats } from "@/lib/progress/achievements";

/** The server's index always carries the practice family table; build the same here. */
const INDEX: ContentIndex = { ...EMPTY_CONTENT_INDEX, practiceFamilies: practiceFamilyIndex() };

function data(): ProgressData {
  return {
    completions: [],
    reveals: [],
    savedCode: [],
    activity: [],
    reviewCards: [],
    achievements: [],
  };
}

function completed(id: string, at: number) {
  return {
    itemType: "challenge" as const,
    itemId: id,
    completedAt: at,
    xp: 20,
    solutionRevealed: false,
  };
}

describe("practice dashboard integration", () => {
  it("counts valid hard practice variants toward hard-challenge achievements", () => {
    const progress = data();
    progress.completions.push(
      completed(practiceId("pair-sum", 1), 1),
      completed(practiceId("lower-bound", 60), 2),
      completed(practiceId("affine-map", 1), 3),
      completed("practice-pair-sum-061", 4),
      completed("authored-hard", 5),
    );
    const stats = achievementStats(
      progress,
      {
        ...INDEX,
        tracks: [],
        challenges: {
          "authored-hard": { title: "Authored", difficulty: "hard", track: "arrays" },
        },
      },
      { today: "2026-10-02", dailyGoalMinutes: 15 },
    );
    expect(stats.hardChallenges).toBe(3);
    expect(stats.challenges).toBe(5);
  });

  it("links generated practice to its route while preserving authored challenge links", () => {
    const id = practiceId("affine-map", 1);
    expect(challengeHref(id)).toBe(`/practice/${id}`);
    expect(challengeHref("shout")).toBe("/challenges/shout");
  });

  it("continues a saved practice draft with its family and variant title", () => {
    const progress = data();
    const id = practiceId("affine-map", 7);
    progress.savedCode.push({
      scope: "challenge",
      scopeId: id,
      files: { "main.js": "// work" },
      updatedAt: 10,
      fileUpdatedAt: { "main.js": 10 },
    });
    expect(continueTarget(progress, INDEX)).toMatchObject({
      id,
      title: "Transform every number · variant 7",
      href: `/practice/${id}`,
      action: "Continue",
    });
  });

  it("starts the next unsolved family variant, skipping completed variants and wrapping", () => {
    const progress = data();
    progress.completions.push(
      completed(practiceId("affine-map", 1), 10),
      completed(practiceId("affine-map", 60), 20),
    );
    const next = practiceId("affine-map", 2);
    expect(continueTarget(progress, INDEX)).toMatchObject({
      id: next,
      href: `/practice/${next}`,
      action: "Start",
    });
  });

  it("does not loop forever when the entire family is solved", () => {
    const progress = data();
    progress.completions = Array.from({ length: 60 }, (_, index) =>
      completed(practiceId("affine-map", index + 1), index + 1),
    );
    expect(continueTarget(progress, INDEX)).toBeNull();
  });
});
