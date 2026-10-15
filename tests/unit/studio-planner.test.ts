import { describe, expect, it } from "vitest";
import { EMPTY_STUDIO, parseStudioData } from "@/lib/studio/data";
import { STUDIO_MODES } from "@/lib/studio/modes";
import {
  buildStudyPlan,
  parsePlan,
  sessionHref,
  type ConceptSummary,
  type PlanOptions,
} from "@/lib/studio/planner";

const concepts: ConceptSummary[] = Array.from({ length: 20 }, (_, i) => ({
  id: `concept-${i}`,
  title: `Concept ${i}`,
  track: i % 2 ? "arrays" : "functions",
  level: "beginner",
  summary: "Practice",
  tags: [],
}));
const options: PlanOptions = {
  track: "all",
  focus: "mixed",
  mode: "mixed",
  count: 6,
  seed: "2026-10-02",
};

describe("Studio study plans", () => {
  it("makes a repeatable daily queue with varied modes and no repeated concepts", () => {
    const plan = buildStudyPlan(concepts, EMPTY_STUDIO, options);
    expect(buildStudyPlan(concepts, EMPTY_STUDIO, options)).toEqual(plan);
    expect(new Set(plan.map((item) => item.conceptId)).size).toBe(6);
    expect(new Set(plan.map((item) => item.modeId)).size).toBe(6);
    expect(
      plan
        .slice(0, 3)
        .map((item) => STUDIO_MODES.find((mode) => mode.id === item.modeId)!.category),
    ).toEqual(["Understand", "Practice", "Apply"]);
    expect(buildStudyPlan(concepts, EMPTY_STUDIO, { ...options, seed: "another-day" })).not.toEqual(
      plan,
    );
  });
  it("honors topic, bookmarks, explicit modes, hidden modes, and empty pools", () => {
    const data = parseStudioData({
      ...EMPTY_STUDIO,
      bookmarks: ["concept-1", "concept-2"],
      ratings: { analogy: "hide" },
    });
    expect(
      buildStudyPlan(concepts, data, {
        ...options,
        focus: "bookmarked",
        track: "arrays",
        mode: "quiz",
      }),
    ).toEqual([{ conceptId: "concept-1", modeId: "quiz" }]);
    expect(buildStudyPlan(concepts, data, options).some((item) => item.modeId === "analogy")).toBe(
      false,
    );
    expect(buildStudyPlan(concepts, data, { ...options, mode: "analogy" })).toEqual([]);
    const allHidden = parseStudioData({
      ...EMPTY_STUDIO,
      ratings: Object.fromEntries(STUDIO_MODES.map((mode) => [mode.id, "hide"])),
    });
    expect(buildStudyPlan(concepts, allHidden, options)).toEqual([]);
  });
  it("puts misses first in review mode and excludes seen concepts in new mode", () => {
    const data = parseStudioData({
      ...EMPTY_STUDIO,
      attempts: [
        { conceptId: "concept-1", modeId: "quiz", outcome: "correct", at: "2026-10-01T00:00:00Z" },
        {
          conceptId: "concept-2",
          modeId: "predict",
          outcome: "incorrect",
          at: "2026-10-01T00:00:00Z",
        },
      ],
    });
    const review = buildStudyPlan(concepts, data, { ...options, focus: "review" });
    expect(review).toHaveLength(2);
    expect(review[0]).toEqual({ conceptId: "concept-2", modeId: "predict" });
    expect(
      buildStudyPlan(concepts, data, { ...options, focus: "new", count: 12 }).every(
        (item) => !["concept-1", "concept-2"].includes(item.conceptId),
      ),
    ).toBe(true);
  });
  it("bounds untrusted session URLs and rejects missing concepts and unknown modes", () => {
    const valid = new Set(concepts.map((concept) => concept.id));
    expect(
      parsePlan(
        "missing:quiz,concept-1:wrong,concept-2:quiz:extra,concept-3:quiz,concept-3:quiz",
        valid,
      ),
    ).toEqual([{ conceptId: "concept-3", modeId: "quiz" }]);
    const plan = buildStudyPlan(concepts, EMPTY_STUDIO, { ...options, count: 100 });
    expect(plan).toHaveLength(12);
    expect(
      parsePlan(new URL(sessionHref(plan), "http://localhost").searchParams.get("items")!, valid),
    ).toEqual(plan);
    expect(parsePlan("a".repeat(2001), valid)).toEqual([]);
  });
});
