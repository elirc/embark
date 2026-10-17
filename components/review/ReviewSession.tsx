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
import { SkeletonBar, SkeletonCard } from "@/components/dashboard/Skeleton";
import { PredictCard } from "./PredictCard";
import { initialSession, nextDuePhrase, sessionReducer, summarize } from "./session";

export type ReviewCardContent =
  | { kind: "quiz"; lessonId: string; question: Question; prompt: ReactNode }
  | { kind: "predict"; lessonId: string; exercise: ExerciseOf<"predict">; prompt: ReactNode };

export interface ReviewSessionProps {
  /**
   * Fetches the content of the given card ids (a server function; milestone 12). Ids whose
   * content no longer exists are left out of the result.
   */
  loadCards: (cardIds: string[]) => Promise<Record<string, ReviewCardContent>>;
  lessons: Record<string, { title: string; href: string }>;
  allowTodayOverride: boolean;
}

/** Due cards asked for beyond the session size, in case some no longer have content. */
const SPARE_CARDS = 15;

export function ReviewSession({ loadCards, lessons, allowTodayOverride }: ReviewSessionProps) {
  const today = useLocalToday(allowTodayOverride);
  const [state, dispatch] = useReducer(sessionReducer, initialSession);
  const [cards, setCards] = useState<Record<string, ReviewCardContent>>({});
  const [loadError, setLoadError] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  const [saving, setSaving] = useState(false);
  const checkSandbox = useCheckSandboxes();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);

  // A session belongs to the day it started on: when midnight passes mid-session the deck is
  // not reloaded (that restarted the session); "Check for more cards" uses the new day.
  const known = today !== null;
  const todayRef = useRef(today);
  useEffect(() => {
    todayRef.current = today;
  });

  useEffect(() => {
    const today = todayRef.current;
    if (!known || !today) return;
    let cancelled = false;
    void (async () => {
      const [due, all] = await Promise.all([
        getDueCards(today, DEFAULT_SESSION_SIZE + SPARE_CARDS),
        getAllCards(),
      ]);
      if (cancelled) return;
      // Cards whose content no longer exists (a lesson was rewritten) stay in the deck, unseen.
      let content: Record<string, ReviewCardContent> = {};
      if (due.length > 0) {
        try {
          content = await loadCards(due.map((c) => c.cardId));
        } catch {
          if (!cancelled) setLoadError("The review cards could not be loaded. Try again later.");
          return;
        }
      }
      if (cancelled) return;
      setCards(content);
      const shown = due.filter((c) => content[c.cardId]);
      dispatch({
        type: "loaded",
        due: shown.slice(0, DEFAULT_SESSION_SIZE),
        all,
        today,
        blocked: due.length - shown.length,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [known, loadCards, round]);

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
    if (state.phase !== "active" || state.answered) return;
    const card = state.cards[state.index]!;
    setSaving(true);
    let saved = true;
    try {
      await answerCard(card.cardId, correct, state.day);
    } catch {
      // Storage failed (or the card left the deck in another tab): the card is already locked,
      // so the session must still move on rather than strand the learner without "Next".
      saved = false;
    } finally {
      setSaving(false);
    }
    dispatch({ type: "answer", correct, saved });
  };

  if (loadError) {
    return (
      <section
        role="alert"
        className="rounded-card border border-border bg-surface p-4 sm:p-6"
        data-testid="review-error"
      >
        <h2 className="text-xl font-bold">Something went wrong</h2>
        <p className="mt-2 text-muted">{loadError}</p>
        <Button
          variant="secondary"
          className="mt-4"
          onClick={() => {
            setLoadError(null);
            setRound((r) => r + 1);
          }}
        >
          Try again
        </Button>
      </section>
    );
  }

  if (state.phase === "loading") {
    return (
      // Shaped like a card (heading row, session bar, bordered question with options), in the
      // dashboard's skeleton style (audit progress-9).
      <div className="space-y-4" aria-busy="true" data-testid="review-loading">
        <p role="status" className="sr-only">
          Loading your review deck…
        </p>
        <div className="flex flex-wrap items-baseline justify-between gap-2" aria-hidden>
          <SkeletonBar className="h-7 w-36" />
          <SkeletonBar className="h-4 w-56 max-w-full" />
        </div>
        <SkeletonBar className="h-2 w-full" />
        <SkeletonCard heading={false} className="sm:p-6">
          <SkeletonBar className="h-5 w-3/4" />
          <div className="mt-4 space-y-2">
            {[0, 1, 2, 3].map((i) => (
              <SkeletonBar key={i} className="h-11 w-full" />
            ))}
          </div>
        </SkeletonCard>
      </div>
    );
  }

  if (state.phase === "empty") {
    return (
      <section
        className="rounded-card border border-border bg-surface p-4 sm:p-6"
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
        ) : state.blocked > 0 ? (
          <>
            <h2 className="text-xl font-bold">Your due cards are waiting on their lessons</h2>
            <p className="mt-2 max-w-prose text-muted" data-testid="review-blocked">
              {state.blocked === 1 ? "1 card is" : `${state.blocked} cards are`} due, but{" "}
              {state.blocked === 1 ? "it comes" : "they come"} from lessons you cannot open right
              now: a Pro lesson, or a lesson that has changed since you finished it. They stay in
              your deck and come back here once their lesson is available.
            </p>
            <Link href="/dashboard" className={`${buttonClasses("secondary", "md")} mt-4`}>
              Back to your dashboard
            </Link>
          </>
        ) : (
          <>
            <h2 className="text-xl font-bold">Nothing to review today</h2>
            <p className="mt-2 text-muted" data-testid="next-due">
              {state.nextDue
                ? `Your next cards are due ${nextDuePhrase(state.nextDue, today ?? state.nextDue)}.`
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
        className="space-y-4 rounded-card border border-border bg-surface p-4 sm:p-6"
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
        className="h-2 overflow-hidden rounded-pill bg-border"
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
          <p
            className="text-sm text-muted"
            role={lastAnswer?.saved === false ? "alert" : undefined}
          >
            {lastAnswer?.saved === false
              ? "This answer could not be saved on this device, so the card stays due."
              : lastAnswer?.correct
                ? "This card moves up a box."
                : "This card goes back to box 1 and returns tomorrow."}
          </p>
        </div>
      ) : null}
    </section>
  );
}
