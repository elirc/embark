"use client";

/**
 * The optional placement quiz (SPEC 5.3): 12 multiple-choice questions, one at a time, as native
 * radio buttons in a fieldset (arrow keys choose, Tab reaches the buttons). "I'm not sure yet"
 * is always an option, and the quiz can be skipped at any point. The result is a recommended
 * starting track with a one-line reason, kept on this device in localStorage.
 */
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { HighlightedCode } from "@/lib/mdx/highlight-client";
import { renderInline } from "@/lib/mdx/inline";
import { NOT_SURE, PLACEMENT_QUESTIONS } from "@/lib/placement/questions";
import {
  recommend,
  scorePlacement,
  type PlacementRecommendation,
  type PublishedTrack,
} from "@/lib/placement/score";

type Phase =
  { kind: "intro"; skipped?: boolean } | { kind: "quiz"; index: number } | { kind: "result" };

export function PlacementQuiz({
  result,
  onResult,
  onClear,
}: {
  /** The stored recommendation, if any. */
  result: PlacementRecommendation | null;
  onResult(answers: Record<string, string>): void;
  onClear(): void;
}) {
  const [phase, setPhase] = useState<Phase>({ kind: "intro" });
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const headingRef = useRef<HTMLHeadingElement>(null);
  const focusNext = useRef(false);
  const baseId = useId();

  useEffect(() => {
    if (focusNext.current) {
      focusNext.current = false;
      headingRef.current?.focus();
    }
  });

  const go = (next: Phase) => {
    focusNext.current = true;
    setPhase(next);
  };

  const showing = phase.kind === "result" || (phase.kind === "intro" && result && !phase.skipped);

  if (phase.kind === "quiz") {
    const q = PLACEMENT_QUESTIONS[phase.index]!;
    const total = PLACEMENT_QUESTIONS.length;
    const chosen = answers[q.id];
    const last = phase.index === total - 1;
    const name = `${baseId}-${q.id}`;
    return (
      <section
        aria-labelledby={`${baseId}-heading`}
        className="space-y-4 rounded-card border border-border bg-surface p-4"
        data-testid="placement-quiz"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!chosen) return;
            if (last) {
              onResult(answers);
              go({ kind: "result" });
            } else {
              go({ kind: "quiz", index: phase.index + 1 });
            }
          }}
          className="space-y-4"
        >
          <fieldset className="space-y-3">
            <legend className="w-full">
              <h2
                id={`${baseId}-heading`}
                ref={headingRef}
                tabIndex={-1}
                className="text-sm font-medium text-muted focus:outline-none"
              >
                Placement quiz: question {phase.index + 1} of {total}
              </h2>
              <span className="mt-1 block text-lg font-bold" data-testid="placement-prompt">
                {renderInline(q.prompt)}
              </span>
            </legend>
            {q.code ? <HighlightedCode code={q.code} label="Code for this question" /> : null}
            <div className="space-y-2">
              {[...q.options, { id: NOT_SURE, text: "I'm not sure yet" }].map((o) => (
                <label
                  key={o.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-control border p-3 text-sm has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus has-[:focus-visible]:outline-solid ${chosen === o.id ? "border-foreground" : "border-control-border"}`}
                >
                  <input
                    type="radio"
                    name={name}
                    value={o.id}
                    checked={chosen === o.id}
                    onChange={() => setAnswers((a) => ({ ...a, [q.id]: o.id }))}
                    // A token-drawn radio: Chrome's dark-scheme native one is a dark grey disc
                    // that looks disabled on the navy surface. Forced colours keep the native one.
                    className="mt-1 h-4 w-4 shrink-0 cursor-pointer appearance-none rounded-pill border-2 border-control-border bg-surface checked:border-focus checked:bg-focus checked:shadow-[inset_0_0_0_3px_var(--hoist-surface)] focus-visible:outline-none forced-colors:appearance-auto"
                  />
                  <span className={o.id === NOT_SURE ? "text-muted" : ""}>
                    {renderInline(o.text)}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <Button type="submit" disabled={!chosen} data-testid="placement-next">
              {last ? "See my starting track" : "Next question"}
            </Button>
            {phase.index > 0 ? (
              <Button
                variant="secondary"
                onClick={() => go({ kind: "quiz", index: phase.index - 1 })}
              >
                Back
              </Button>
            ) : null}
            <Button
              variant="ghost"
              onClick={() => go({ kind: "intro", skipped: true })}
              data-testid="placement-skip"
            >
              Skip the quiz
            </Button>
          </div>
        </form>
      </section>
    );
  }

  if (showing && result) {
    return (
      <section
        aria-labelledby={`${baseId}-heading`}
        className="space-y-3 rounded-card border border-border bg-surface p-4"
        data-testid="placement-result"
        data-track={result.track}
      >
        <h2
          id={`${baseId}-heading`}
          ref={headingRef}
          tabIndex={-1}
          className="text-lg font-bold focus:outline-none"
        >
          Start with Track {result.track}: {result.title}
        </h2>
        <p data-testid="placement-reason">{result.reason}</p>
        <p className="text-sm text-muted">
          {result.correct} of {result.total} answered correctly. This is a suggestion: every track
          stays open.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          {result.start ? (
            <Link href={`/tracks/${result.start.slug}`} className={buttonClasses("primary", "md")}>
              Go to {result.start.title}
            </Link>
          ) : null}
          <Button
            variant="secondary"
            onClick={() => {
              setAnswers({});
              go({ kind: "quiz", index: 0 });
            }}
          >
            Take the quiz again
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              onClear();
              go({ kind: "intro" });
            }}
          >
            Clear the suggestion
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-labelledby={`${baseId}-heading`}
      className="space-y-3 rounded-card border border-border bg-surface p-4"
      data-testid="placement-intro"
    >
      <h2
        id={`${baseId}-heading`}
        ref={headingRef}
        tabIndex={-1}
        className="text-lg font-bold focus:outline-none"
      >
        Not sure where to start?
      </h2>
      <p className="text-sm">
        Answer {PLACEMENT_QUESTIONS.length} short questions and get a suggested starting track. It
        takes about five minutes, it is optional, and you can skip it at any point.
      </p>
      {phase.kind === "intro" && phase.skipped ? (
        <p className="text-sm text-muted" role="status">
          Quiz skipped. Start anywhere on the map below.
        </p>
      ) : null}
      <Button
        variant="secondary"
        onClick={() => {
          setAnswers({});
          go({ kind: "quiz", index: 0 });
        }}
        data-testid="placement-start"
      >
        Take the placement quiz
      </Button>
    </section>
  );
}

/** Score answers and build the recommendation (kept here so LearnView stays small). */
export function placementFromAnswers(
  answers: Record<string, string>,
  tracks: readonly PublishedTrack[],
) {
  const score = scorePlacement(answers);
  return { score, recommendation: recommend(score, tracks) };
}
