"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/Button";
import { CheckFeedback } from "@/components/workspace/CheckFeedback";
import { ConsolePanel } from "@/components/workspace/ConsolePanel";
import { HintPanel } from "@/components/workspace/HintPanel";
import { exerciseRequest, runExercise } from "@/lib/checker/exercise";
import type { TaskResult } from "@/lib/checker/types";
import type { ExerciseOf } from "@/lib/content/schemas";
import { codeLanguage, HighlightedCode } from "@/lib/mdx/highlight-client";
import { useReducedMotion } from "@/lib/settings/use-settings";
import { usePreviewRunner } from "@/lib/workspace/use-runner";
import { Preview } from "@/components/workspace/Preview";
import { checkError } from "./CodeExercise";
import { CompletedLine, EMPTY_FEEDBACK_NO_GAP, type ExerciseComponentProps } from "./shared";
import { useExerciseItem } from "./useExerciseItem";

/**
 * Predict the output (SPEC 5.10): read the code, type or choose what it prints, then "Run it"
 * shows the real output and the verdict. A wrong prediction still completes the section (the
 * learner has now seen the answer) but earns no XP and counts as a revealed answer.
 */
export function PredictExercise({
  exercise,
  itemId,
  checkSandbox,
  onCompleted,
}: ExerciseComponentProps<ExerciseOf<"predict">>) {
  const item = useExerciseItem(itemId);
  const reduced = useReducedMotion();
  const runner = usePreviewRunner(exercise.mode);
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState<TaskResult | null>(null);
  const [checking, setChecking] = useState(false);
  const labelId = useId();
  const answered = result !== null;

  const runIt = async () => {
    if (checking || answer.trim() === "") return;
    setChecking(true);
    void runner.run({ ...exerciseRequest(exercise, exercise.starter), animate: !reduced });
    let verdict: TaskResult;
    try {
      verdict = await runExercise(checkSandbox(exercise.mode), exercise, {
        kind: "predict",
        answer,
      });
    } catch (error) {
      verdict = checkError(error);
    }
    setResult(verdict);
    setChecking(false);
    // A wrong prediction showed the real output, so a later right one (after a reload) must not
    // earn the XP it forfeited.
    if (verdict.pass && !item.completion?.solutionRevealed) await item.pass();
    else await item.pass({ xp: 0, solutionRevealed: true });
    onCompleted();
  };

  const files = Object.entries(exercise.starter);

  return (
    <div className={`space-y-4 ${EMPTY_FEEDBACK_NO_GAP}`} data-exercise-type="predict">
      {files.map(([path, code]) => (
        <div key={path}>
          {files.length > 1 ? <p className="mb-1 font-mono text-sm text-muted">{path}</p> : null}
          <HighlightedCode
            code={code}
            language={codeLanguage(path)}
            label={`Program to read, ${path}`}
          />
        </div>
      ))}
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          void runIt();
        }}
      >
        {exercise.answerMode === "choose" && exercise.options ? (
          <fieldset className="space-y-2" disabled={answered}>
            <legend id={labelId} className="font-medium">
              What does it print?
            </legend>
            {exercise.options.map((option, i) => (
              <label
                key={i}
                className="flex cursor-pointer items-start gap-3 rounded-card border border-border bg-surface p-3 has-[:checked]:border-accent"
              >
                <input
                  type="radio"
                  name={`${itemId}-prediction`}
                  value={option}
                  checked={answer === option}
                  onChange={() => setAnswer(option)}
                  className="mt-1 accent-[var(--hoist-accent)]"
                />
                <pre className="font-mono text-code whitespace-pre-wrap">{option}</pre>
              </label>
            ))}
          </fieldset>
        ) : (
          <div className="space-y-1">
            <label htmlFor={`${labelId}-answer`} className="block font-medium">
              Your prediction: what the console shows, one line per line of output
            </label>
            <textarea
              id={`${labelId}-answer`}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                  e.preventDefault();
                  void runIt();
                }
              }}
              rows={Math.max(3, exercise.answer.split("\n").length + 1)}
              readOnly={answered}
              spellCheck={false}
              className="w-full rounded-control border border-control-border bg-surface p-2 font-mono text-code text-foreground"
              data-testid="prediction"
            />
            <p className="text-xs text-muted">Ctrl or Cmd + Enter runs it.</p>
          </div>
        )}
        <Button
          type="submit"
          variant={answered ? "secondary" : "primary"}
          disabled={checking || answer.trim() === "" || answered}
        >
          Run it
        </Button>
      </form>
      <CheckFeedback
        status={checking ? "checking" : result ? "done" : "idle"}
        result={result}
        passText="Your prediction was right."
      />
      {result && !result.pass ? (
        <p className="text-sm">
          Compare your prediction with the real output below. The section is unlocked.
        </p>
      ) : null}
      <CompletedLine completed={item.completed} xpNotice={item.xpNotice} revealed={item.revealed} />
      {exercise.mode !== "console" ? (
        <Preview runner={runner} mode={exercise.mode} className="max-w-sm" />
      ) : null}
      {runner.state.status !== "idle" ? (
        <ConsolePanel
          entries={runner.state.console}
          errors={runner.state.errors}
          files={exercise.starter}
          status={runner.state.status}
          label="Real output"
        />
      ) : null}
      <HintPanel
        hints={exercise.hints}
        failedAttempts={item.failedAttempts}
        solutionShown={item.revealed}
        resetKey={itemId}
      />
    </div>
  );
}
