// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  initialSession,
  lessonCards,
  nextDueDate,
  nextDuePhrase,
  sessionReducer,
  summarize,
  type SessionState,
} from "@/components/review/session";
import type { ReviewCard } from "@/lib/progress/review";

const card = (cardId: string, dueOn: string, box = 1): ReviewCard => ({
  cardId,
  lessonId: cardId.split("/").slice(0, 2).join("/"),
  kind: "quiz",
  box,
  dueOn,
});

const A = card("first-steps/printing/q1", "2026-10-01");
const B = card("first-steps/printing/q2", "2026-10-02");
const C = card("first-steps/strings/predict-1", "2026-10-02");
const LATER = card("first-steps/strings/q9", "2026-10-09", 3);

describe("review session reducer", () => {
  it("starts empty with the next due date when nothing is due", () => {
    const s = sessionReducer(initialSession, {
      type: "loaded",
      due: [],
      all: [LATER, card("x/y/z", "2026-10-05")],
      today: "2026-10-02",
    });
    expect(s).toEqual({ phase: "empty", nextDue: "2026-10-05", total: 2, blocked: 0 });
    expect(
      sessionReducer(initialSession, { type: "loaded", due: [], all: [], today: "2026-10-02" }),
    ).toEqual({
      phase: "empty",
      nextDue: null,
      total: 0,
      blocked: 0,
    });
  });

  it("reports due cards that were left out (content unavailable) as blocked, not 'nothing due'", () => {
    const s = sessionReducer(initialSession, {
      type: "loaded",
      due: [],
      all: [A, B],
      today: "2026-10-02",
      blocked: 2,
    });
    expect(s).toEqual({ phase: "empty", nextDue: null, total: 2, blocked: 2 });
  });

  it("remembers the day the session started on", () => {
    const s = sessionReducer(initialSession, {
      type: "loaded",
      due: [A],
      all: [A],
      today: "2026-10-02",
    });
    expect(s).toMatchObject({ phase: "active", day: "2026-10-02" });
  });

  it("walks through the cards, one answer each, then summarises", () => {
    let s: SessionState = sessionReducer(initialSession, {
      type: "loaded",
      due: [A, B, C],
      all: [A, B, C, LATER],
      today: "2026-10-02",
    });
    expect(s).toMatchObject({ phase: "active", index: 0, answered: false });

    // "next" before answering does nothing; a second answer is ignored.
    expect(sessionReducer(s, { type: "next" })).toBe(s);
    s = sessionReducer(s, { type: "answer", correct: true });
    expect(sessionReducer(s, { type: "answer", correct: false })).toBe(s);
    s = sessionReducer(s, { type: "next" });
    expect(s).toMatchObject({ phase: "active", index: 1, answered: false });

    s = sessionReducer(sessionReducer(s, { type: "answer", correct: false }), { type: "next" });
    s = sessionReducer(sessionReducer(s, { type: "answer", correct: false }), { type: "next" });
    expect(s.phase).toBe("summary");
    if (s.phase !== "summary") throw new Error("unreachable");
    expect(s.answers.map((a) => a.correct)).toEqual([true, false, false]);

    expect(summarize(s.answers)).toEqual({
      correct: 1,
      wrong: 2,
      xp: 6,
      missedLessons: ["first-steps/printing", "first-steps/strings"],
    });
    expect(sessionReducer(s, { type: "restart" })).toEqual(initialSession);
  });

  it("lists each missed lesson once, in order", () => {
    expect(
      summarize([
        { cardId: "a/b/1", lessonId: "a/b", correct: false },
        { cardId: "a/b/2", lessonId: "a/b", correct: false },
        { cardId: "c/d/1", lessonId: "c/d", correct: true },
      ]).missedLessons,
    ).toEqual(["a/b"]);
  });

  it("finds the next due date after today", () => {
    expect(nextDueDate([A, B, LATER], "2026-10-02")).toBe("2026-10-09");
    expect(nextDueDate([A], "2026-10-02")).toBeNull();
  });

  it("builds a finished lesson's cards: quiz questions then predict exercises", () => {
    expect(lessonCards("first-steps/printing", ["q1", "q2"], ["guess"])).toEqual([
      { cardId: "first-steps/printing/q1", kind: "quiz" },
      { cardId: "first-steps/printing/q2", kind: "quiz" },
      { cardId: "first-steps/printing/guess", kind: "predict" },
    ]);
  });
});

describe("review session: an answer that could not be saved", () => {
  it("is recorded as unsaved and earns no XP in the summary", () => {
    let s: SessionState = sessionReducer(initialSession, {
      type: "loaded",
      due: [A, B],
      all: [A, B],
      today: "2026-10-02",
    });
    s = sessionReducer(sessionReducer(s, { type: "answer", correct: true }), { type: "next" });
    s = sessionReducer(s, { type: "answer", correct: true, saved: false });
    if (s.phase !== "active") throw new Error("expected an active session");
    expect(s.answers[1]).toMatchObject({ correct: true, saved: false });
    const summary = summarize(s.answers);
    expect(summary.correct).toBe(2);
    expect(summary.xp).toBe(summarize([s.answers[0]!]).xp);
  });
});

describe("next due wording (audit progress-20)", () => {
  it("says tomorrow, then a weekday within the week, then the full date", () => {
    expect(nextDuePhrase("2026-10-17", "2026-10-16")).toBe("tomorrow");
    // Across a month end too.
    expect(nextDuePhrase("2026-11-01", "2026-10-31")).toBe("tomorrow");
    const weekday = new Date(2026, 9, 18).toLocaleDateString(undefined, { weekday: "long" });
    expect(nextDuePhrase("2026-10-18", "2026-10-16")).toBe(`on ${weekday}`);
    const later = nextDuePhrase("2026-10-30", "2026-10-16");
    expect(later).toMatch(/^on /);
    expect(later).toContain("30");
  });
});
