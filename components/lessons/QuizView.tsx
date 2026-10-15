"use client";

import { useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { QuestionView } from "@/components/exercises/QuestionView";
import type { Question } from "@/lib/content/schemas";
import { itemKey, useProgress } from "@/lib/progress/store";
import { XP } from "@/lib/progress/xp";

export interface QuizItem {
  question: Question;
  prompt: ReactNode;
}

/**
 * The end-of-lesson quiz (SPEC 5.4): one question at a time, each answered once with every
 * option explained afterwards; 5 XP per correct answer (SPEC 5.15).
 */
export function QuizView({
  lessonRef,
  items,
  onFinished,
}: {
  lessonRef: string;
  items: QuizItem[];
  onFinished(): void;
}) {
  const completions = useProgress((s) => s.completions);
  const complete = useProgress((s) => s.complete);
  const answeredOf = (q: Question) => completions[itemKey("quiz", `${lessonRef}/${q.id}`)];
  const firstOpen = items.findIndex((i) => !answeredOf(i.question));
  const [chosen, setChosen] = useState<number | null>(null);
  const index = chosen ?? (firstOpen === -1 ? items.length - 1 : firstOpen);
  const [notice, setNotice] = useState<{ text: string; key: number } | null>(null);
  // What the learner picked on this page view: the question remounts once its completion is
  // stored, and must keep showing their (possibly wrong) choice rather than clearing it.
  const [picked, setPicked] = useState<Record<string, string[]>>({});
  const headingRef = useRef<HTMLHeadingElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  if (items.length === 0) {
    // Nothing to ask (the schema allows an empty quiz): go straight on to the recap.
    return (
      <section className="space-y-4" data-testid="quiz">
        <p>This lesson has no quiz questions.</p>
        <Button onClick={onFinished}>See your recap</Button>
      </section>
    );
  }
  const item = items[index]!;
  const done = answeredOf(item.question);
  const answeredCount = items.filter((i) => answeredOf(i.question)).length;
  const correctCount = items.filter((i) => (answeredOf(i.question)?.xp ?? 0) > 0).length;
  const allAnswered = answeredCount === items.length;

  const go = (next: number) => {
    setChosen(next);
    requestAnimationFrame(() => headingRef.current?.focus());
  };

  return (
    <section aria-labelledby="quiz-heading" className="space-y-4" data-testid="quiz">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3
          id="quiz-heading"
          ref={headingRef}
          tabIndex={-1}
          className="text-lg font-bold focus:outline-none"
        >
          Question {index + 1} of {items.length}
        </h3>
        <p className="text-sm text-muted">{correctCount} correct so far</p>
      </div>
      <QuestionView
        key={`${item.question.id}-${done ? "done" : "open"}`}
        question={item.question}
        prompt={item.prompt}
        name={`quiz-${item.question.id}`}
        allowRetry={false}
        answered={
          done
            ? {
                selected: picked[item.question.id] ?? (done.xp > 0 ? item.question.correct : []),
                correct: done.xp > 0,
              }
            : null
        }
        onAnswer={async (selected, correct) => {
          // Stay on this question to read the explanations; "Next question" moves on.
          setChosen(index);
          setPicked((p) => ({ ...p, [item.question.id]: selected }));
          const result = await complete({
            itemType: "quiz",
            itemId: `${lessonRef}/${item.question.id}`,
            xp: correct ? XP.quizAnswer : 0,
          });
          if (result.xpAwarded > 0) setNotice({ text: `+${result.xpAwarded} XP`, key: Date.now() });
          requestAnimationFrame(() => nextRef.current?.focus());
        }}
      />
      <Notice message={notice} tone="success" className="font-mono" />
      <div className="flex flex-wrap gap-2">
        {index > 0 ? (
          <Button variant="secondary" onClick={() => go(index - 1)}>
            Previous question
          </Button>
        ) : null}
        {index < items.length - 1 ? (
          <Button
            ref={nextRef}
            variant={done ? "primary" : "secondary"}
            disabled={!done}
            onClick={() => go(index + 1)}
          >
            Next question
          </Button>
        ) : (
          <Button ref={nextRef} disabled={!allAnswered} onClick={onFinished}>
            See your recap
          </Button>
        )}
      </div>
      {allAnswered ? (
        <p className="text-sm" data-testid="quiz-score">
          You answered {correctCount} of {items.length} correctly.
        </p>
      ) : null}
    </section>
  );
}
