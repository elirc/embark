"use client";

/**
 * /review (SPEC 5.13): up to 15 due cards, one at a time, each with its real lesson content
 * (quiz questions with their explanations, predict exercises graded like the lesson); every
 * answer goes to `answerCard` (Leitner boxes, 2 XP, streak credit). Ends with a summary and links
 * to the lessons behind any misses. Keyboard-first: focus moves to the card heading on each new
 * card and to "Next" after each answer.
 */
import Link from "next/link";
import { useEffect, useReducer, useRef, useState, type ReactNode } from "react";
import { QuestionView } from "@/components/exercises/QuestionView";
import { Button, buttonClasses } from "@/components/ui/Button";
import { useLocalToday } from "@/lib/challenges/today";
import type { ExerciseOf, Question } from "@/lib/content/schemas";
import { answerCard, DEFAULT_SESSION_SIZE, getAllCards, getDueCards } from "@/lib/progress/review";
import { useCheckSandboxes } from "@/lib/workspace/use-runner";
import { PredictCard } from "./PredictCard";
import { initialSession, sessionReducer, summarize } from "./session";

export type ReviewCardContent =
  | { kind: "quiz"; lessonId: string; question: Question; prompt: ReactNode }
  | { kind: "predict"; lessonId: string; exercise: ExerciseOf<"predict">; prompt: ReactNode };

export interface ReviewSessionProps {
  cards: Record<string, ReviewCardContent>;
  lessons: Record<string, { title: string; href: string }>;
  allowTodayOverride: boolean;
}

const formatDay = (day: string) => {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
};

export function ReviewSession({ cards, lessons, allowTodayOverride }: ReviewSessionProps) {
  const today = useLocalToday(allowTodayOverride);
  const [state, dispatch] = useReducer(sessionReducer, initialSession);
  const [round, setRound] = useState(0);
  const [saving, setSaving] = useState(false);
  const checkSandbox = useCheckSandboxes();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!today) return;
    let cancelled = false;
    void (async () => {
      // Cards whose content no longer exists (a lesson was rewritten) stay in the deck, unseen.
      const [due, all] = await Promise.all([
        getDueCards(today, Number.MAX_SAFE_INTEGER),
        getAllCards(),
      ]);
      if (cancelled) return;
      dispatch({
        type: "loaded",
        due: due.filter((c) => cards[c.cardId]).slice(0, DEFAULT_SESSION_SIZE),
        all,
        today,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [today, cards, round]);

  // Focus the new card's heading, or the summary's: the button just pressed is gone.
  const focusKey =
    state.phase === "active" ? `card-${state.index}` : state.phase === "summary" ? "summary" : null;
  useEffect(() => {
    if (focusKey) headingRef.current?.focus();
  }, [focusKey]);

  // After an answer (and once it is saved), "Next" takes focus so Enter moves on.
  const answeredKey =
    state.phase === "active" && state.answered && !saving ? `answered-${state.index}` : null;
  useEffect(() => {
    if (answeredKey) nextRef.current?.focus();
  }, [answeredKey]);

  const onAnswer = async (correct: boolean) => {
    if (state.phase !== "active" || state.answered || !today) return;
    const card = state.cards[state.index]!;
    setSaving(true);
    try {
      await answerCard(card.cardId, correct, today);
    } finally {
      setSaving(false);
    }
    dispatch({ type: "answer", correct });
  };

  if (state.phase === "loading") {
    return (
      <div className="space-y-3" aria-busy="true" data-testid="review-loading">
        <p className="text-muted">Loading your review deck…</p>
        <div className="h-40 animate-pulse rounded-card bg-border" aria-hidden />
      </div>
    );
  }

  if (state.phase === "empty") {
    return (
      <section
        className="rounded-card border border-border bg-surface p-6"
        data-testid="review-empty"
      >
        {state.total === 0 ? (
          <>
            <h2 className="text-xl font-bold">Your review deck is empty</h2>
            <p className="mt-2 max-w-prose text-muted">
              Finish a lesson and its quiz questions and predict-the-output exercises join your
              deck. They come back here a day later, then after 3, 7, 14 and 30 days as you keep
              getting them right.
            </p>
            <Link href="/learn" className={`${buttonClasses("primary", "md")} mt-4`}>
              Find a lesson
            </Link>
          </>
        ) : (
          <>
            <h2 className="text-xl font-bold">Nothing to review today</h2>
            <p className="mt-2 text-muted" data-testid="next-due">
              {state.nextDue
                ? `Your next cards are due on ${formatDay(state.nextDue)}.`
                : "No cards are scheduled."}{" "}
              You have {state.total} card{state.total === 1 ? "" : "s"} in your deck.
            </p>
            <Link href="/dashboard" className={`${buttonClasses("secondary", "md")} mt-4`}>
              Back to your dashboard
            </Link>
          </>
        )}
      </section>
    );
  }

  if (state.phase === "summary") {
    const summary = summarize(state.answers);
    return (
      <section
        aria-labelledby="summary-heading"
        className="space-y-4 rounded-card border border-border bg-surface p-6"
        data-testid="review-summary"
      >
        <h2
          id="summary-heading"
          ref={headingRef}
          tabIndex={-1}
          className="text-2xl font-bold focus:outline-none"
        >
          Session complete
        </h2>
        <dl className="grid grid-cols-3 gap-3 text-center">
          <div className="rounded-card border border-border p-3">
            <dt className="text-sm text-muted">Correct</dt>
            <dd className="text-2xl font-bold" data-testid="summary-correct">
              {summary.correct}
            </dd>
          </div>
          <div className="rounded-card border border-border p-3">
            <dt className="text-sm text-muted">To revisit</dt>
            <dd className="text-2xl font-bold" data-testid="summary-wrong">
              {summary.wrong}
            </dd>
          </div>
          <div className="rounded-card border border-border p-3">
            <dt className="text-sm text-muted">XP</dt>
            <dd className="font-mono text-2xl font-bold text-success-text" data-testid="summary-xp">
              +{summary.xp}
            </dd>
          </div>
        </dl>
        {summary.missedLessons.length > 0 ? (
          <div>
            <h3 className="font-bold">Lessons worth another look</h3>
            <p className="text-sm text-muted">The cards you missed come back tomorrow.</p>
            <ul className="mt-2 space-y-1" data-testid="missed-lessons">
              {summary.missedLessons.map((id) => (
                <li key={id}>
                  <Link
                    href={lessons[id]?.href ?? `/lessons/${id}`}
                    className="font-medium underline underline-offset-2"
                  >
                    {lessons[id]?.title ?? id}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p>Every card right. They move up a box and come back later.</p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              dispatch({ type: "restart" });
              setRound((r) => r + 1);
            }}
          >
            Check for more cards
          </Button>
          <Link href="/dashboard" className={buttonClasses("primary", "md")}>
            Back to your dashboard
          </Link>
        </div>
      </section>
    );
  }

  const card = state.cards[state.index]!;
  const content = cards[card.cardId]!;
  const lesson = lessons[content.lessonId];
  const last = state.index + 1 === state.cards.length;
  const lastAnswer = state.answered ? state.answers[state.answers.length - 1] : null;

  return (
    <section
      aria-labelledby="card-heading"
      className="space-y-4"
      data-testid="review-card"
      data-card-id={card.cardId}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="card-heading"
          ref={headingRef}
          tabIndex={-1}
          className="text-xl font-bold focus:outline-none"
        >
          Card {state.index + 1} of {state.cards.length}
        </h2>
        <p className="text-sm text-muted">
          From{" "}
          {lesson ? (
            <Link href={lesson.href} className="underline underline-offset-2">
              {lesson.title}
            </Link>
          ) : (
            content.lessonId
          )}{" "}
          · box {card.box} of 5
        </p>
      </div>
      <div
        role="progressbar"
        aria-label="Session progress"
        aria-valuemin={0}
        aria-valuemax={state.cards.length}
        aria-valuenow={state.answers.length}
        className="h-2 max-w-md overflow-hidden rounded-pill bg-border"
      >
        <div
          className="h-full bg-accent"
          style={{ width: `${(state.answers.length / state.cards.length) * 100}%` }}
        />
      </div>
      <div className="rounded-card border border-border bg-surface p-4 sm:p-6">
        {content.kind === "quiz" ? (
          <QuestionView
            key={card.cardId}
            question={content.question}
            prompt={content.prompt}
            name={`review-${card.cardId}`}
            allowRetry={false}
            onAnswer={(_selected, correct) => void onAnswer(correct)}
          />
        ) : (
          <PredictCard
            key={card.cardId}
            exercise={content.exercise}
            prompt={content.prompt}
            checkSandbox={checkSandbox}
            onAnswer={(correct) => void onAnswer(correct)}
          />
        )}
      </div>
      {state.answered ? (
        <div className="flex flex-wrap items-center gap-3">
          <Button
            ref={nextRef}
            onClick={() => dispatch({ type: "next" })}
            disabled={saving}
            data-testid="next-card"
          >
            {last ? "See your summary" : "Next card"}
          </Button>
          <p className="text-sm text-muted">
            {lastAnswer?.correct
              ? "This card moves up a box."
              : "This card goes back to box 1 and returns tomorrow."}
          </p>
        </div>
      ) : null}
    </section>
  );
}
