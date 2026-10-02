"use client";

import type { ReactNode } from "react";
import { ExampleRunner } from "@/components/workspace/ExampleRunner";
import { HintPanel } from "@/components/workspace/HintPanel";
import type { ExerciseOf } from "@/lib/content/schemas";
import { QuestionView } from "./QuestionView";
import { CompletedLine, type ExerciseComponentProps } from "./shared";
import { useExerciseItem } from "./useExerciseItem";

/** Multiple choice (SPEC 5.10): exact match; every option explains itself after answering. */
export function ChoiceExercise({
  exercise,
  itemId,
  onCompleted,
  questionPrompt,
}: ExerciseComponentProps<ExerciseOf<"choice">> & { questionPrompt: ReactNode }) {
  const item = useExerciseItem(itemId);
  return (
    <div className="space-y-4" data-exercise-type="choice">
      {exercise.example ? (
        <ExampleRunner
          files={exercise.example.files}
          mode={exercise.example.mode}
          entry={exercise.example.entry}
          title="Code for this question"
        />
      ) : null}
      <QuestionView
        key={item.completed ? "answered" : "open"}
        question={exercise.question}
        prompt={questionPrompt}
        name={`${itemId}-choice`}
        allowRetry
        answered={item.completed ? { selected: exercise.question.correct, correct: true } : null}
        onAnswer={async (_selected, correct) => {
          if (correct) {
            await item.pass();
            onCompleted();
          } else item.fail();
        }}
      />
      <CompletedLine completed={item.completed} xpNotice={item.xpNotice} revealed={item.revealed} />
      <HintPanel
        hints={exercise.hints}
        failedAttempts={item.failedAttempts}
        solutionShown={item.revealed}
        resetKey={itemId}
      />
    </div>
  );
}
