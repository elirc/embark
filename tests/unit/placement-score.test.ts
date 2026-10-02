/**
 * Placement quiz (lib/placement): the question bank's shape and the scoring rule that turns
 * answers into a recommended starting track with a one-line reason.
 */
import { describe, expect, it } from "vitest";
import { NOT_SURE, PLACEMENT_QUESTIONS, type PlacementQuestion } from "@/lib/placement/questions";
import {
  parseStoredPlacement,
  recommend,
  scorePlacement,
  storedToScore,
  toStored,
  type PlacementAnswers,
} from "@/lib/placement/score";

const all = (pick: (q: PlacementQuestion) => string): PlacementAnswers =>
  Object.fromEntries(PLACEMENT_QUESTIONS.map((q) => [q.id, pick(q)]));
const right = (q: PlacementQuestion) => q.correct;
const wrong = (q: PlacementQuestion) => q.options.find((o) => o.id !== q.correct)!.id;

/** Right up to (not including) `track`, wrong from there on. */
const rightBefore = (track: number) => all((q) => (q.track < track ? right(q) : wrong(q)));

const FIRST_ONLY = [{ order: 1, slug: "first-steps", title: "First steps" }];
const THREE = [
  ...FIRST_ONLY,
  { order: 2, slug: "decisions-and-loops", title: "Decisions and loops" },
  { order: 3, slug: "functions", title: "Functions" },
];

describe("placement questions", () => {
  it("has 12 original questions spanning tracks 1 to 10", () => {
    expect(PLACEMENT_QUESTIONS).toHaveLength(12);
    expect(new Set(PLACEMENT_QUESTIONS.map((q) => q.id)).size).toBe(12);
    expect([...new Set(PLACEMENT_QUESTIONS.map((q) => q.track))].sort((a, b) => a - b)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
    ]);
  });

  it("gives every question one correct option among unique ids, and never uses the not-sure id", () => {
    for (const q of PLACEMENT_QUESTIONS) {
      const ids = q.options.map((o) => o.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids).toContain(q.correct);
      expect(ids).not.toContain(NOT_SURE);
      expect(q.options.length).toBeGreaterThanOrEqual(3);
      expect(q.topic.length).toBeGreaterThan(3);
    }
  });

  it("lists questions in curriculum order", () => {
    const tracks = PLACEMENT_QUESTIONS.map((q) => q.track);
    expect(tracks).toEqual([...tracks].sort((a, b) => a - b));
  });
});

describe("scorePlacement", () => {
  it("recommends track 1 when nothing is answered or everything is 'not sure'", () => {
    expect(scorePlacement({}).track).toBe(1);
    const score = scorePlacement(all(() => NOT_SURE));
    expect(score.track).toBe(1);
    expect(score.correct).toBe(0);
    expect(score.total).toBe(12);
    expect(score.firstMiss?.track).toBe(1);
  });

  it("recommends the first track with a missed question", () => {
    for (const track of [2, 3, 5, 7, 9, 10]) {
      expect(scorePlacement(rightBefore(track)).track).toBe(track);
    }
  });

  it("ignores lucky answers after the first miss", () => {
    const answers = { ...all(right), [PLACEMENT_QUESTIONS[2]!.id]: NOT_SURE };
    const score = scorePlacement(answers);
    expect(score.track).toBe(PLACEMENT_QUESTIONS[2]!.track);
    expect(score.correct).toBe(11);
  });

  it("a miss in either question of a track counts", () => {
    const second = PLACEMENT_QUESTIONS.filter((q) => q.track === 1)[1]!;
    expect(scorePlacement({ ...all(right), [second.id]: wrong(second) }).track).toBe(1);
  });

  it("recommends the last tested track when everything is right", () => {
    const score = scorePlacement(all(right));
    expect(score).toMatchObject({ track: 10, correct: 12, total: 12 });
    expect(score.firstMiss).toBeUndefined();
  });
});

describe("recommend", () => {
  it("names a published track and gives a one-line reason", () => {
    const rec = recommend(scorePlacement(rightBefore(2)), THREE);
    expect(rec.track).toBe(2);
    expect(rec.title).toBe("Decisions and loops");
    expect(rec.start?.slug).toBe("decisions-and-loops");
    expect(rec.reason).toMatch(/^You answered every question before .+ correctly/);
    expect(rec.reason.split(". ").length).toBe(1);
  });

  it("starts at the beginning for a first-track miss", () => {
    const rec = recommend(scorePlacement({}), FIRST_ONLY);
    expect(rec.start?.slug).toBe("first-steps");
    expect(rec.reason).toMatch(/start at the beginning with First steps/);
  });

  it("falls back to the nearest earlier published track when the recommendation is not out yet", () => {
    const rec = recommend(scorePlacement(rightBefore(6)), THREE);
    expect(rec.track).toBe(6);
    expect(rec.title).toBe("Asynchronous JavaScript");
    expect(rec.start?.slug).toBe("functions");
    expect(rec.reason).toMatch(/not published yet, so begin with Functions/);
  });

  it("praises a perfect score", () => {
    const rec = recommend(scorePlacement(all(right)), FIRST_ONLY);
    expect(rec.reason).toMatch(/all 12 questions correctly/);
    expect(rec.start?.slug).toBe("first-steps");
  });

  it("has no start when no track is published", () => {
    expect(recommend(scorePlacement({}), []).start).toBeUndefined();
  });
});

describe("stored placement", () => {
  it("round-trips through storage and rebuilds the same reason", () => {
    const score = scorePlacement(rightBefore(3));
    const stored = toStored(score, 1234);
    expect(stored).toMatchObject({ track: 3, at: 1234, missId: score.firstMiss!.id });
    const parsed = parseStoredPlacement(JSON.stringify(stored))!;
    expect(recommend(storedToScore(parsed), THREE).reason).toBe(recommend(score, THREE).reason);
  });

  it("rejects malformed values", () => {
    expect(parseStoredPlacement(null)).toBeNull();
    expect(parseStoredPlacement("not json")).toBeNull();
    expect(parseStoredPlacement(JSON.stringify({ track: "2" }))).toBeNull();
  });

  it("a perfect stored score has no miss", () => {
    const stored = toStored(scorePlacement(all(right)), 1);
    expect(stored.missId).toBeUndefined();
    expect(storedToScore(stored).firstMiss).toBeUndefined();
  });
});
