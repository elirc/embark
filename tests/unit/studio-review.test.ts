// @vitest-environment node
import { describe, expect, it } from "vitest";
import { EMPTY_STUDIO } from "@/lib/studio/data";
import { conceptEvidence, dueReviewPlan, reviewSchedule } from "@/lib/studio/review";
import type { StudioAttempt } from "@/lib/studio/types";

const day = 86_400_000;
const start = Date.UTC(2026, 0, 1);
const valid = new Set(["bindings"]);
const attempt = (
  offset: number,
  outcome: StudioAttempt["outcome"] = "correct",
  modeId: StudioAttempt["modeId"] = "quiz",
): StudioAttempt => ({
  conceptId: "bindings",
  modeId,
  outcome,
  at: new Date(start + offset * day).toISOString(),
});
const schedule = (attempts: StudioAttempt[], days = 60) =>
  reviewSchedule({ ...EMPTY_STUDIO, attempts }, valid, start + days * day);

describe("Studio spaced review", () => {
  it("starts successful checked work at one day and makes a miss due immediately", () => {
    expect(schedule([attempt(0)])[0]).toMatchObject({ intervalDays: 1, dueAt: start + day });
    expect(schedule([attempt(0), attempt(2, "incorrect")])[0]).toMatchObject({
      intervalDays: 0,
      dueAt: start + 2 * day,
    });
  });
  it("extends spaced successes through 1, 3, 7, 14, and 30 days", () => {
    for (const [index, intervalDays] of [1, 3, 7, 14, 30, 30].entries()) {
      expect(
        schedule(Array.from({ length: index + 1 }, (_, i) => attempt(i * 2)))[0]?.intervalDays,
      ).toBe(intervalDays);
    }
  });
  it("does not advance or postpone a card by repeatedly answering on the same day", () => {
    expect(schedule([attempt(0), attempt(0.1), attempt(0.9)])[0]).toMatchObject({
      intervalDays: 1,
      dueAt: start + day,
    });
  });
  it("resets the interval after a revisit, then starts again on success", () => {
    expect(
      schedule([attempt(0), attempt(3), attempt(4, "revisit"), attempt(4.1)])[0]?.intervalDays,
    ).toBe(1);
  });
  it("schedules self-assessed recall but not passive or written completions", () => {
    expect(
      schedule([attempt(0, "completed", "walkthrough"), attempt(0, "completed", "teach")]),
    ).toEqual([]);
    expect(schedule([attempt(0, "completed", "recall")])[0]?.intervalDays).toBe(1);
  });
  it("resolves a written revisit after a later self-assessed completion without creating a recall schedule", () => {
    expect(schedule([attempt(0, "revisit", "teach")])).toHaveLength(1);
    expect(schedule([attempt(0, "revisit", "teach"), attempt(1, "completed", "teach")])).toEqual(
      [],
    );
    expect(
      schedule([
        attempt(0, "revisit", "teach"),
        attempt(1, "completed", "teach"),
        attempt(2, "revisit", "teach"),
      ])[0],
    ).toMatchObject({ intervalDays: 0, dueAt: start + 2 * day });
  });
  it("ignores removed concepts and future activity, and sorts imported histories", () => {
    const attempts = [attempt(5), attempt(3), attempt(0), { ...attempt(0), conceptId: "removed" }];
    expect(schedule(attempts, 4)).toHaveLength(1);
    expect(schedule(attempts, 4)[0]).toMatchObject({ intervalDays: 3, dueAt: start + 6 * day });
  });
  it("plans only due activities in enabled modes", () => {
    const items = schedule(
      [attempt(0, "incorrect"), attempt(0, "incorrect", "predict"), attempt(0, "correct", "debug")],
      0,
    );
    const data = { ...EMPTY_STUDIO, ratings: { quiz: "hide" as const } };
    expect(dueReviewPlan(items, data, start)).toEqual([
      { conceptId: "bindings", modeId: "predict" },
    ]);
  });
  it("keeps self-assessment distinct from checked evidence and uses the latest response", () => {
    const concepts = [
      {
        id: "bindings",
        title: "Bindings",
        summary: "Names",
        track: "test",
        level: "beginner" as const,
        tags: [],
      },
    ];
    expect(
      conceptEvidence(concepts, {
        ...EMPTY_STUDIO,
        attempts: [attempt(0, "completed", "teach")],
      })[0],
    ).toMatchObject({ status: "exploring", correct: 0, checked: 0 });
    expect(
      conceptEvidence(concepts, {
        ...EMPTY_STUDIO,
        attempts: [attempt(0, "incorrect"), attempt(1)],
      })[0],
    ).toMatchObject({ status: "practicing", correct: 1, checked: 1 });
  });
});
