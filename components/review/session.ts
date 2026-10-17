/**
 * The review session as a pure reducer (SPEC 5.13): load up to 15 due cards, answer them one
 * at a time, then a summary. The UI persists each answer with `answerCard`; this only tracks
 * what the learner sees.
 */
import type { ReviewCard } from "@/lib/progress/review";
import { XP } from "@/lib/progress/xp";

export interface SessionAnswer {
  cardId: string;
  lessonId: string;
  correct: boolean;
  /** False when the answer could not be stored (it earns no XP; the card stays due). */
  saved?: boolean;
}

export type SessionState =
  | { phase: "loading" }
  | {
      phase: "empty";
      nextDue: string | null;
      total: number;
      /** Cards due now whose content cannot be shown (a Pro lesson, a rewritten lesson). */
      blocked: number;
    }
  | {
      phase: "active";
      /** The learner's day when the session started; every answer is saved against it. */
      day: string;
      cards: ReviewCard[];
      index: number;
      answers: SessionAnswer[];
      /** The current card has been answered; "Next" moves on. */
      answered: boolean;
    }
  | { phase: "summary"; cards: ReviewCard[]; answers: SessionAnswer[] };

export type SessionAction =
  | {
      type: "loaded";
      due: ReviewCard[];
      all: ReviewCard[];
      today: string;
      /** How many due cards were left out because their content is unavailable. */
      blocked?: number;
    }
  | { type: "answer"; correct: boolean; saved?: boolean }
  | { type: "next" }
  | { type: "restart" };

export const initialSession: SessionState = { phase: "loading" };

/** The earliest due date after today among the deck, or null. */
export function nextDueDate(all: readonly ReviewCard[], today: string): string | null {
  let best: string | null = null;
  for (const card of all) {
    if (card.dueOn > today && (best === null || card.dueOn < best)) best = card.dueOn;
  }
  return best;
}

export function sessionReducer(state: SessionState, action: SessionAction): SessionState {
  switch (action.type) {
    case "loaded":
      return action.due.length === 0
        ? {
            phase: "empty",
            nextDue: nextDueDate(action.all, action.today),
            total: action.all.length,
            blocked: action.blocked ?? 0,
          }
        : {
            phase: "active",
            day: action.today,
            cards: action.due,
            index: 0,
            answers: [],
            answered: false,
          };
    case "answer": {
      if (state.phase !== "active" || state.answered) return state;
      const card = state.cards[state.index]!;
      return {
        ...state,
        answered: true,
        answers: [
          ...state.answers,
          {
            cardId: card.cardId,
            lessonId: card.lessonId,
            correct: action.correct,
            ...(action.saved === false ? { saved: false } : {}),
          },
        ],
      };
    }
    case "next": {
      if (state.phase !== "active" || !state.answered) return state;
      if (state.index + 1 >= state.cards.length) {
        return { phase: "summary", cards: state.cards, answers: state.answers };
      }
      return { ...state, index: state.index + 1, answered: false };
    }
    case "restart":
      return initialSession;
  }
}

export interface SessionSummary {
  correct: number;
  wrong: number;
  xp: number;
  /** Lessons behind the misses, in first-miss order, without repeats. */
  missedLessons: string[];
}

export function summarize(answers: readonly SessionAnswer[]): SessionSummary {
  const correct = answers.filter((a) => a.correct).length;
  const missedLessons: string[] = [];
  for (const a of answers) {
    if (!a.correct && !missedLessons.includes(a.lessonId)) missedLessons.push(a.lessonId);
  }
  return {
    correct,
    wrong: answers.length - correct,
    xp: answers.filter((a) => a.saved !== false).length * XP.reviewCard,
    missedLessons,
  };
}

/** Card ids a finished lesson adds to the deck (quiz questions, then predict exercises). */
export function lessonCards(
  lessonId: string,
  quizIds: readonly string[],
  predictIds: readonly string[],
): { cardId: string; kind: "quiz" | "predict" }[] {
  return [
    ...quizIds.map((id) => ({ cardId: `${lessonId}/${id}`, kind: "quiz" as const })),
    ...predictIds.map((id) => ({ cardId: `${lessonId}/${id}`, kind: "predict" as const })),
  ];
}

const DAY_MS = 86_400_000;

/** Days from `from` to `to` (both `YYYY-MM-DD`), counted on the calendar, not in hours. */
function daysBetween(from: string, to: string): number {
  const utc = (day: string) => {
    const [y, m, d] = day.split("-").map(Number) as [number, number, number];
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((utc(to) - utc(from)) / DAY_MS);
}

/**
 * When the next cards are due, worded for the empty review screen (audit progress-20):
 * "tomorrow", "on Sunday" within the week, then "on Saturday, October 17".
 */
export function nextDuePhrase(next: string, today: string): string {
  const days = daysBetween(today, next);
  if (days === 1) return "tomorrow";
  const [y, m, d] = next.split("-").map(Number) as [number, number, number];
  const date = new Date(y, m - 1, d);
  if (days > 1 && days < 7) return `on ${date.toLocaleDateString(undefined, { weekday: "long" })}`;
  return `on ${date.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}`;
}
