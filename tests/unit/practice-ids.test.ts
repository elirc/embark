// @vitest-environment node
/**
 * Review follow-ups (agent A): the dashboard and achievements resolve practice ids from the
 * family table on the content index (lib/progress/practice-ids.ts) instead of importing the
 * practice metadata into the dashboard's first load. These helpers must agree with
 * lib/practice/selection.
 */
import { describe, expect, it } from "vitest";
import { VARIANTS_PER_FAMILY } from "@/lib/practice/metadata";
import { nextPracticeId, parsePracticeId, practiceId } from "@/lib/practice/selection";
import { achievementStats } from "@/lib/progress/achievements";
import { EMPTY_CONTENT_INDEX, type ContentIndex } from "@/lib/progress/content-index";
import { challengeHref, continueTarget } from "@/lib/progress/dashboard";
import {
  isPracticeId,
  nextPracticeVariant,
  PRACTICE_VARIANTS,
  practiceOf,
} from "@/lib/progress/practice-ids";
import { practiceFamilyIndex } from "@/lib/progress/practice-index";
import { emptyProgress } from "@/lib/progress/merge";

const families = practiceFamilyIndex();
const index: ContentIndex = { ...EMPTY_CONTENT_INDEX, practiceFamilies: families };

describe("practice ids from the content index", () => {
  it("agree with lib/practice/selection for every family", () => {
    expect(PRACTICE_VARIANTS).toBe(VARIANTS_PER_FAMILY);
    for (const familyId of Object.keys(families)) {
      for (const variant of [1, 2, 30, VARIANTS_PER_FAMILY]) {
        const id = practiceId(familyId, variant);
        const theirs = parsePracticeId(id)!;
        const ours = practiceOf(index, id)!;
        expect(ours.family.title).toBe(theirs.family.title);
        expect(ours.family.difficulty).toBe(theirs.family.difficulty);
        expect(ours.variant).toBe(theirs.variant);
        expect(nextPracticeVariant(index, id)).toBe(nextPracticeId(id));
        expect(isPracticeId(id)).toBe(true);
      }
    }
  });

  it("rejects what selection rejects", () => {
    for (const id of [
      "practice-affine-map-000",
      "practice-affine-map-061",
      "practice-nope-001",
      "shout",
    ]) {
      expect(practiceOf(index, id)).toBe(parsePracticeId(id));
    }
  });

  it("drives the dashboard from an index that carries the families", () => {
    const id = practiceId("affine-map", 7);
    const data = emptyProgress();
    data.savedCode.push({
      scope: "challenge",
      scopeId: id,
      files: { "main.js": "// work" },
      updatedAt: 10,
      fileUpdatedAt: { "main.js": 10 },
    });
    expect(continueTarget(data, index)).toMatchObject({
      title: `${families["affine-map"]!.title} · variant 7`,
      href: `/practice/${id}`,
    });
    expect(challengeHref(id)).toBe(`/practice/${id}`);
    data.completions.push({
      itemType: "challenge",
      itemId: practiceId("pair-sum", 1),
      xp: 20,
      solutionRevealed: false,
      completedAt: 1,
    });
    const stats = achievementStats(data, index, { today: "2026-10-02", dailyGoalMinutes: 15 });
    expect(stats.hardChallenges).toBe(families["pair-sum"]!.difficulty === "hard" ? 1 : 0);
    // Without families anywhere, a practice id is just an unknown challenge.
    expect(practiceOf(EMPTY_CONTENT_INDEX, id)).toBeUndefined();
  });
});
