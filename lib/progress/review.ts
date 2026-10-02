/**
 * Spaced review data layer (SPEC 5.13). Milestone 8 builds the `/review` session on these
 * functions; the dashboard shows `getDueCount`.
 *
 * - Completing a lesson adds its quiz questions and predict-the-output exercises
 *   (`addCardsForLesson`). New cards start in box 1, due tomorrow.
 * - Five boxes, due again after 1, 3, 7, 14 and 30 days. A correct answer moves a card up one
 *   box (box 5 stays in box 5); a wrong answer returns it to box 1.
 * - Every answer records a `review` completion `<cardId>@<day>` worth 2 XP, which also counts
 *   the day toward the streak. A card is answered at most once a day, so the id is unique.
 *
 * Card ids: quiz `<track>/<lesson>/<questionId>`, predict `<track>/<lesson>/<exerciseId>` (the
 * same ids as the lesson player's quiz and exercise completions).
 *
 * Guests and signed-in learners use the same IndexedDB store; for a signed-in learner each
 * change is synced to the `review_cards` table by lib/progress/sync.ts.
 *
 * `today` is the learner's local day, `YYYY-MM-DD` (`localDay()` from lib/progress/local.ts).
 */
import { addDays } from "./days";
import {
  addReviewCardIfMissing,
  getReviewCard,
  listReviewCards,
  markComplete,
  putReviewCard,
} from "./local";
import type { ReviewCard, ReviewKind } from "./types";
import { XP } from "./xp";

export type { ReviewCard, ReviewKind } from "./types";

/** Days until a card in box n (1-based) is due again. */
export const BOX_INTERVALS = [1, 3, 7, 14, 30] as const;
export const MAX_BOX = BOX_INTERVALS.length;
export const DEFAULT_SESSION_SIZE = 15;

/** Days a card in `box` waits before it is due again. */
export function intervalForBox(box: number): number {
  const index = Math.min(MAX_BOX, Math.max(1, Math.floor(box))) - 1;
  return BOX_INTERVALS[index]!;
}

/** `<track>/<lesson>` of a card id `<track>/<lesson>/<item>`. */
export function lessonOfCard(cardId: string): string {
  return cardId.split("/").slice(0, 2).join("/");
}

/** The card after an answer (pure; `answerCard` stores it). */
export function scheduleAnswer(
  card: ReviewCard,
  correct: boolean,
  today: string,
  at: number = Date.now(),
): ReviewCard {
  const box = correct ? Math.min(MAX_BOX, card.box + 1) : 1;
  return {
    ...card,
    box,
    dueOn: addDays(today, intervalForBox(box)),
    lastResult: correct ? "correct" : "wrong",
    lastReviewedAt: at,
  };
}

/** Cards due on or before `today`, most overdue first (ties by id), at most `limit`. */
export function selectDue(
  cards: readonly ReviewCard[],
  today: string,
  limit: number,
): ReviewCard[] {
  return cards
    .filter((c) => c.dueOn <= today)
    .sort((a, b) =>
      a.dueOn === b.dueOn ? (a.cardId < b.cardId ? -1 : 1) : a.dueOn < b.dueOn ? -1 : 1,
    )
    .slice(0, Math.max(0, limit));
}

/**
 * Add a lesson's cards to the deck. Idempotent: a card already in the deck keeps its box and
 * due day.
 */
export async function addCardsForLesson(
  lessonId: string,
  cards: { cardId: string; kind: "quiz" | "predict" }[],
  today: string,
): Promise<void> {
  const dueOn = addDays(today, 1);
  for (const { cardId, kind } of cards) {
    await addReviewCardIfMissing({ cardId, lessonId, kind: kind as ReviewKind, box: 1, dueOn });
  }
}

/** Up to `limit` cards due today (or overdue). */
export async function getDueCards(
  today: string,
  limit = DEFAULT_SESSION_SIZE,
): Promise<ReviewCard[]> {
  return selectDue(await listReviewCards(), today, limit);
}

/**
 * Record an answer: move the card (correct → up one box, wrong → box 1), schedule it, award
 * 2 XP and count the day toward the streak. Throws when the card is not in the deck.
 */
export async function answerCard(
  cardId: string,
  correct: boolean,
  today: string,
): Promise<ReviewCard> {
  const card = await getReviewCard(cardId);
  if (!card) throw new Error(`review card not found: ${cardId}`);
  const next = scheduleAnswer(card, correct, today);
  await putReviewCard(next);
  await markComplete({ itemType: "review", itemId: `${cardId}@${today}`, xp: XP.reviewCard });
  return next;
}

/** How many cards are due today (or overdue). */
export async function getDueCount(today: string): Promise<number> {
  return (await listReviewCards()).filter((c) => c.dueOn <= today).length;
}

/** Every card in the deck, sorted by id. */
export async function getAllCards(): Promise<ReviewCard[]> {
  return (await listReviewCards()).sort((a, b) => (a.cardId < b.cardId ? -1 : 1));
}
