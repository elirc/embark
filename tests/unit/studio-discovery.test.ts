// @vitest-environment node
import { describe, expect, it } from "vitest";
import { EMPTY_STUDIO, mergeStudioData, parseStudioData } from "@/lib/studio/data";
import {
  learningActivity,
  modeTrialPlan,
  recipePlan,
  recommendations,
  usablePreset,
} from "@/lib/studio/discovery";
import { STUDIO_MODES } from "@/lib/studio/modes";
import type { ConceptSummary } from "@/lib/studio/planner";

const concepts: ConceptSummary[] = Array.from({ length: 8 }, (_, index) => ({
  id: `idea-${index}`,
  title: `Idea ${index}`,
  track: index < 4 ? "one" : "two",
  level: "beginner",
  summary: "An example",
  tags: [],
}));
const options = { track: "one", focus: "mixed" as const, seed: "today", concepts: 2 };

describe("session recipes and mode trials", () => {
  it("keeps a concept together through each recipe and respects topic filters", () => {
    const plan = recipePlan(concepts, EMPTY_STUDIO, "warm-up", options);
    expect(plan).toHaveLength(6);
    expect(new Set(plan.slice(0, 3).map((item) => item.conceptId)).size).toBe(1);
    expect(plan.slice(0, 3).map((item) => item.modeId)).toEqual(["recall", "predict", "quiz"]);
    expect(
      plan.every((item) => concepts.find((c) => c.id === item.conceptId)?.track === "one"),
    ).toBe(true);
    expect(recipePlan(concepts, EMPTY_STUDIO, "warm-up", options)).toEqual(plan);
  });
  it("omits hidden modes, bounds session length, and handles empty filters", () => {
    const data = { ...EMPTY_STUDIO, ratings: { recall: "hide" as const } };
    expect(recipePlan(concepts, data, "warm-up", { ...options, concepts: 99 })).toHaveLength(8);
    expect(recipePlan(concepts, data, "warm-up", { ...options, focus: "bookmarked" })).toEqual([]);
    expect(
      recipePlan(
        concepts,
        {
          ...EMPTY_STUDIO,
          ratings: Object.fromEntries(STUDIO_MODES.map((mode) => [mode.id, "hide" as const])),
        },
        "warm-up",
        options,
      ),
    ).toEqual([]);
    expect(recipePlan(concepts, data, "not-a-recipe", options)).toEqual([]);
  });
  it("removes hidden and retired activities when launching a saved session", () => {
    expect(
      usablePreset(
        [
          { conceptId: "retired", modeId: "quiz" },
          { conceptId: "idea-0", modeId: "recall" },
          { conceptId: "idea-1", modeId: "quiz" },
        ],
        concepts,
        { ...EMPTY_STUDIO, ratings: { recall: "hide" } },
      ),
    ).toEqual([{ conceptId: "idea-1", modeId: "quiz" }]);
  });
  it("alternates a mode trial on matching concepts and rejects equal or hidden modes", () => {
    const plan = modeTrialPlan(concepts, EMPTY_STUDIO, "quiz", "analogy", "one", "day");
    expect(plan).toHaveLength(6);
    expect(plan.map((item) => item.modeId)).toEqual([
      "quiz",
      "analogy",
      "analogy",
      "quiz",
      "quiz",
      "analogy",
    ]);
    expect(plan[0]!.conceptId).toBe(plan[1]!.conceptId);
    expect(modeTrialPlan(concepts, EMPTY_STUDIO, "quiz", "quiz", "all", "day")).toEqual([]);
    expect(
      modeTrialPlan(
        concepts,
        { ...EMPTY_STUDIO, ratings: { quiz: "hide" } },
        "quiz",
        "analogy",
        "all",
        "day",
      ),
    ).toEqual([]);
  });
});

describe("study insights", () => {
  it("counts distinct completions this local Monday-based week, excluding future and retired work", () => {
    const now = new Date(2026, 9, 7, 12); // Wednesday in the user's local calendar.
    const at = (day: number) => new Date(2026, 9, day, 10).toISOString();
    const data = parseStudioData({
      ...EMPTY_STUDIO,
      attempts: [
        { conceptId: "idea-0", modeId: "quiz", outcome: "correct", at: at(5) },
        { conceptId: "idea-0", modeId: "quiz", outcome: "correct", at: at(6) },
        { conceptId: "idea-1", modeId: "teach", outcome: "completed", at: at(7) },
        { conceptId: "idea-2", modeId: "quiz", outcome: "incorrect", at: at(7) },
        { conceptId: "idea-3", modeId: "quiz", outcome: "correct", at: at(4) },
        { conceptId: "retired", modeId: "quiz", outcome: "correct", at: at(7) },
        { conceptId: "idea-4", modeId: "quiz", outcome: "correct", at: at(8) },
      ],
    });
    const result = learningActivity(concepts, data, now);
    expect(result.weekStart).toBe("2026-10-05");
    expect(result.weeklyFinished).toBe(2);
    expect(result.activeDays).toBe(4);
    expect(result.days).toHaveLength(28);
    expect(result.days.at(-1)).toEqual({ date: "2026-10-07", tried: 2, finished: 1 });
  });
  it("prioritizes revisit requests before confidence without inflating checked results", () => {
    const data = parseStudioData({
      ...EMPTY_STUDIO,
      confidence: { "idea-0": 1, "idea-1": 3 },
      attempts: [
        { conceptId: "idea-1", modeId: "quiz", outcome: "incorrect", at: "2026-01-01T00:00:00Z" },
      ],
    });
    const picks = recommendations(concepts, data);
    expect(picks[0]!.concept.id).toBe("idea-1");
    expect(picks[0]!.modeId).toBe("quiz");
    expect(picks[1]!.concept.id).toBe("idea-0");
    expect(data.attempts).toHaveLength(1);
  });
});

describe("expanded backup compatibility", () => {
  it("opens older backups with default goals and empty presets and confidence", () => {
    expect(parseStudioData({ version: 1 })).toMatchObject({
      weeklyGoal: 12,
      confidence: {},
      presets: [],
    });
  });
  it("sanitizes imported goals, confidence, and ordered session presets", () => {
    const data = parseStudioData({
      version: 1,
      weeklyGoal: 1000,
      confidence: { "idea-0": 1, "../oops": 3, "idea-2": 4 },
      presets: [
        {
          id: "mine",
          name: "  A plan  ",
          items: [
            { conceptId: "idea-0", modeId: "quiz" },
            { conceptId: "idea-0", modeId: "quiz" },
            { conceptId: "idea-1", modeId: "unknown" },
          ],
        },
        { id: "mine", name: "Duplicate", items: [{ conceptId: "idea-1", modeId: "quiz" }] },
        { id: "empty", name: "Empty", items: [] },
      ],
    });
    expect(data.weeklyGoal).toBe(60);
    expect(data.confidence).toEqual({ "idea-0": 1 });
    expect(data.presets).toEqual([
      { id: "mine", name: "A plan", items: [{ conceptId: "idea-0", modeId: "quiz" }] },
    ]);
  });
  it("merges idempotently while keeping local preferences and same-ID preset edits", () => {
    const local = parseStudioData({
      version: 1,
      weeklyGoal: 6,
      confidence: { "idea-0": 1 },
      presets: [{ id: "mine", name: "Local", items: [{ conceptId: "idea-0", modeId: "quiz" }] }],
    });
    const incoming = parseStudioData({
      version: 1,
      weeklyGoal: 40,
      confidence: { "idea-0": 3, "idea-1": 2 },
      presets: [
        { id: "mine", name: "Old", items: [{ conceptId: "idea-2", modeId: "quiz" }] },
        { id: "new", name: "Imported", items: [{ conceptId: "idea-1", modeId: "quiz" }] },
      ],
    });
    const merged = mergeStudioData(local, incoming);
    expect(merged.weeklyGoal).toBe(6);
    expect(merged.confidence).toEqual({ "idea-0": 1, "idea-1": 2 });
    expect(merged.presets[0]!.name).toBe("Local");
    expect(merged.presets).toHaveLength(2);
    expect(mergeStudioData(merged, incoming)).toEqual(merged);
  });
});
