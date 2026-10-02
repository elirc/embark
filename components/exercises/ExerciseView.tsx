"use client";

import type { ReactNode } from "react";
import type { Exercise } from "@/lib/content/schemas";
import { BlanksExercise } from "./BlanksExercise";
import { ChoiceExercise } from "./ChoiceExercise";
import { CodeExercise } from "./CodeExercise";
import { OrderExercise } from "./OrderExercise";
import { PredictExercise } from "./PredictExercise";
import type { ExerciseComponentProps } from "./shared";

export const EXERCISE_LABELS: Record<Exercise["type"], string> = {
  code: "Write code",
  fix: "Fix the bug",
  blanks: "Fill the blanks",
  predict: "Predict the output",
  order: "Put the lines in order",
  choice: "Multiple choice",
};

/** The interactive half of an exercise section, by type (SPEC 5.10). */
export function ExerciseView(props: ExerciseComponentProps & { questionPrompt?: ReactNode }) {
  const { exercise } = props;
  switch (exercise.type) {
    case "code":
    case "fix":
      return <CodeExercise {...props} exercise={exercise} />;
    case "blanks":
      return <BlanksExercise {...props} exercise={exercise} />;
    case "predict":
      return <PredictExercise {...props} exercise={exercise} />;
    case "order":
      return <OrderExercise {...props} exercise={exercise} />;
    case "choice":
      return (
        <ChoiceExercise {...props} exercise={exercise} questionPrompt={props.questionPrompt} />
      );
  }
}
