"use client";

import { useId, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { PassMark } from "@/components/workspace/CheckFeedback";
import type { Question } from "@/lib/content/schemas";
import { renderInline } from "@/lib/mdx/inline";

/**
 * One multiple-choice question (choice exercises and quizzes): a radio group, or checkboxes when
 * several answers are right. After answering, every option shows its explanation (SPEC 5.10).
 */
export function QuestionView({
  question,
  prompt,
  name,
  allowRetry,
  answered,
  onAnswer,
  submitLabel = "Check answer",
}: {
  question: Question;
  /** The rendered prompt (MDX from the server). */
  prompt: ReactNode;
  /** Unique radio group name. */
  name: string;
  /** Choice exercises may try again; quiz questions are answered once. */
  allowRetry: boolean;
  /** Restored answer (a question answered before this page view). */
  answered?: { selected: string[]; correct: boolean } | null;
  onAnswer(selected: string[], correct: boolean): void;
  submitLabel?: string;
}) {
  const [selected, setSelected] = useState<string[]>(answered?.selected ?? []);
  const [result, setResult] = useState<{ correct: boolean } | null>(
    answered ? { correct: answered.correct } : null,
  );
  const legendId = useId();
  const locked = result !== null && (!allowRetry || result.correct);
  const correctSet = new Set(question.correct);

  const submit = () => {
    if (selected.length === 0 || locked) return;
    const correct =
      selected.length === question.correct.length && selected.every((id) => correctSet.has(id));
    setResult({ correct });
    onAnswer(selected, correct);
  };

  const toggle = (id: string) => {
    if (locked) return;
    if (result && !result.correct) setResult(null);
    setSelected((s) =>
      question.multi ? (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]) : [id],
    );
  };

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      data-question={question.id}
    >
      <fieldset className="space-y-2" aria-describedby={result ? `${legendId}-result` : undefined}>
        <legend id={legendId} className="mb-2 [&_p]:my-1">
          {prompt}
          {question.multi ? (
            <span className="block text-sm text-muted">Choose every answer that applies.</span>
          ) : null}
        </legend>
        {question.options.map((option) => {
          const checked = selected.includes(option.id);
          const showExplanation = result !== null && (locked || checked);
          const isCorrect = correctSet.has(option.id);
          return (
            <div
              key={option.id}
              className="rounded-card border border-border bg-surface has-[:checked]:border-accent"
            >
              <label
                className={`flex items-start gap-3 p-3 ${locked ? "cursor-default" : "cursor-pointer"}`}
              >
                {/* Answered: aria-disabled, not disabled, so the learner's pick keeps the accent
                    colour instead of the browser's pale disabled grey (toggle ignores clicks). */}
                <input
                  type={question.multi ? "checkbox" : "radio"}
                  name={name}
                  value={option.id}
                  checked={checked}
                  onChange={() => toggle(option.id)}
                  aria-disabled={locked || undefined}
                  className="mt-1 accent-[var(--hoist-accent)]"
                />
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  {renderInline(option.text)}
                  {/* Under the option text, so a long option never pushes the tags off a phone. */}
                  {result !== null && (checked || (locked && isCorrect)) ? (
                    <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                      {checked ? (
                        // Visual only: the checked state already tells screen readers.
                        <span className="text-muted" data-testid="your-answer" aria-hidden>
                          Your answer
                        </span>
                      ) : null}
                      {locked && isCorrect ? (
                        <span className="flex items-center gap-1 text-success-text">
                          <PassMark /> Correct answer
                        </span>
                      ) : null}
                    </span>
                  ) : null}
                </span>
              </label>
              {showExplanation ? (
                <p
                  className="border-t border-border px-3 py-2 text-sm text-muted"
                  data-testid="option-explanation"
                >
                  {renderInline(option.explanation)}
                </p>
              ) : null}
            </div>
          );
        })}
      </fieldset>
      <p id={`${legendId}-result`} role="status" aria-live="polite" className="text-sm">
        {result ? (
          result.correct ? (
            <span className="font-medium text-success-text">Correct.</span>
          ) : allowRetry ? (
            "Not quite. Read the explanation, then try again."
          ) : (
            "Not quite. The correct answer is marked."
          )
        ) : null}
      </p>
      {!locked ? (
        <Button type="submit" disabled={selected.length === 0}>
          {submitLabel}
        </Button>
      ) : null}
    </form>
  );
}
