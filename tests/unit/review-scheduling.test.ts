/** Spaced review data layer (SPEC 5.13): boxes 1, 3, 7, 14, 30 days. */
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it } from "vitest";
import {
  getActivity,
  getCompletion,
  getXpTotal,
  resetGuestStoreForTests,
  subscribeLocalChanges,
  type LocalChange,
} from "@/lib/progress/local";
import {
  addCardsForLesson,
  answerCard,
  BOX_INTERVALS,
  getAllCards,
  getDueCards,
  getDueCount,
  intervalForBox,
  lessonOfCard,
  scheduleAnswer,
  selectDue,
  type ReviewCard,
} from "@/lib/progress/review";

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  resetGuestStoreForTests();
});

const LESSON = "first-steps/printing";
const cards = [
  { cardId: `${LESSON}/q1`, kind: "quiz" as const },
  { cardId: `${LESSON}/q2`, kind: "quiz" as const },
  { cardId: `${LESSON}/predict-sum`, kind: "predict" as const },
];

describe("review deck", () => {
  it("adds a lesson's cards in box 1, due tomorrow, idempotently", async () => {
    await addCardsForLesson(LESSON, cards, "2026-03-10");
    const all = await getAllCards();
    expect(all).toHaveLength(3);
    expect(all[0]).toEqual({
      cardId: `${LESSON}/predict-sum`,
      lessonId: LESSON,
      kind: "predict",
      box: 1,
      dueOn: "2026-03-11",
    });
    expect(await getDueCount("2026-03-10")).toBe(0);
    expect(await getDueCount("2026-03-11")).toBe(3);
    // Adding again (a second completion, another day) changes nothing.
    await answerCard(`${LESSON}/q1`, true, "2026-03-11");
    await addCardsForLesson(LESSON, cards, "2026-03-20");
    expect((await getAllCards()).find((c) => c.cardId === `${LESSON}/q1`)!.box).toBe(2);
  });

  it("moves a correct card up one box and a wrong one back to box 1", async () => {
    await addCardsForLesson(LESSON, cards, "2026-03-10");
    let card = await answerCard(`${LESSON}/q1`, true, "2026-03-11");
    expect(card).toMatchObject({ box: 2, dueOn: "2026-03-14", lastResult: "correct" });
    expect(card.lastReviewedAt).toBeTypeOf("number");
    card = await answerCard(`${LESSON}/q1`, true, "2026-03-14");
    expect(card).toMatchObject({ box: 3, dueOn: "2026-03-21" });
    card = await answerCard(`${LESSON}/q1`, false, "2026-03-21");
    expect(card).toMatchObject({ box: 1, dueOn: "2026-03-22", lastResult: "wrong" });
    await expect(answerCard("nope/nope/nope", true, "2026-03-21")).rejects.toThrow(/not found/);
  });

  it("caps at box 5 (30 days) and schedules across month ends", () => {
    const card: ReviewCard = {
      cardId: "t/l/q",
      lessonId: "t/l",
      kind: "quiz",
      box: 4,
      dueOn: "2026-01-31",
    };
    const five = scheduleAnswer(card, true, "2026-01-31", 1);
    expect(five).toMatchObject({ box: 5, dueOn: "2026-03-02" });
    expect(scheduleAnswer(five, true, "2026-03-02", 2)).toMatchObject({
      box: 5,
      dueOn: "2026-04-01",
    });
    expect(BOX_INTERVALS).toEqual([1, 3, 7, 14, 30]);
    expect(intervalForBox(0)).toBe(1);
    expect(intervalForBox(9)).toBe(30);
    expect(lessonOfCard("track/lesson/item")).toBe("track/lesson");
  });

  it("serves due cards, most overdue first, at most 15 by default", async () => {
    const many = Array.from({ length: 20 }, (_, i) => ({
      cardId: `${LESSON}/q${String(i).padStart(2, "0")}`,
      kind: "quiz" as const,
    }));
    await addCardsForLesson(LESSON, many, "2026-03-01");
    await addCardsForLesson(
      "first-steps/strings",
      [{ cardId: "first-steps/strings/q1", kind: "quiz" }],
      "2026-02-20",
    );
    const due = await getDueCards("2026-03-05");
    expect(due).toHaveLength(15);
    expect(due[0]!.cardId).toBe("first-steps/strings/q1");
    expect(await getDueCards("2026-03-05", 3)).toHaveLength(3);
    expect(await getDueCount("2026-03-05")).toBe(21);
    expect(selectDue([], "2026-03-05", -1)).toEqual([]);
  });

  it("awards 2 XP per answer, counts the day for the streak and announces the change", async () => {
    const changes: LocalChange[] = [];
    subscribeLocalChanges((c) => changes.push(c));
    await addCardsForLesson(LESSON, cards, "2026-03-10");
    await answerCard(`${LESSON}/q2`, false, "2026-03-11");
    expect(await getCompletion("review", `${LESSON}/q2@2026-03-11`)).toMatchObject({ xp: 2 });
    expect(await getXpTotal()).toBe(2);
    expect(await getActivity()).toMatchObject({ xp: 2, items: 1 });
    expect(changes.map((c) => c.kind)).toEqual([
      "review",
      "review",
      "review",
      "review",
      "completion",
      "activity",
    ]);
  });
});
