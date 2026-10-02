"use client";

/**
 * A predict-the-output review card: the lesson's program, the learner's prediction, then the
 * real output and the verdict, graded exactly like the lesson (`runExercise` with a `predict`
 * submission). Unlike the lesson it records nothing itself: the session calls `answerCard`.
 */
import { useId, useState, type ReactNode } from "react";
import { checkError } from "@/components/exercises/CodeExercise";
import { Button } from "@/components/ui/Button";
import { CheckFeedback } from "@/components/workspace/CheckFeedback";
import { ConsolePanel } from "@/components/workspace/ConsolePanel";
import { Preview } from "@/components/workspace/Preview";
import { runExercise } from "@/lib/checker/exercise";
import { buildRequest } from "@/lib/checker/request";
import type { TaskResult } from "@/lib/checker/types";
import type { ExerciseOf, RunMode } from "@/lib/content/schemas";
import { codeLanguage, HighlightedCode } from "@/lib/mdx/highlight";
import type { Sandbox } from "@/lib/runner";
import { useReducedMotion } from "@/lib/settings/use-settings";
import { usePreviewRunner } from "@/lib/workspace/use-runner";

export function PredictCard({
  exercise,
  prompt,
  checkSandbox,
  onAnswer,
}: {
  exercise: ExerciseOf<"predict">;
  prompt: ReactNode;
  checkSandbox(mode: RunMode): Sandbox;
  onAnswer(correct: boolean): void;
}) {
  const reduced = useReducedMotion();
  const runner = usePreviewRunner(exercise.mode);
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState<TaskResult | null>(null);
  const [checking, setChecking] = useState(false);
  const id = useId();
  const files = Object.entries(exercise.starter);

  const runIt = async () => {
    if (checking || result || answer.trim() === "") return;
    setChecking(true);
    void runner.run(
      buildRequest(exercise.starter, {
        mode: exercise.mode,
        entry: exercise.entry,
        fixtures: exercise.fixtures,
        seed: exercise.seed,
        fakeClock: exercise.fakeClock,
        animate: !reduced,
      }),
    );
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
    onAnswer(verdict.pass);
  };

  return (
    <div className="space-y-4" data-card-kind="predict">
      <div className="max-w-prose [&_p]:my-2">{prompt}</div>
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
          <fieldset className="space-y-2" disabled={!!result}>
            <legend className="font-medium">What does it print?</legend>
            {exercise.options.map((option, i) => (
              <label
                key={i}
                className="flex cursor-pointer items-start gap-3 rounded-card border border-border bg-surface p-3 has-[:checked]:border-accent"
              >
                <input
                  type="radio"
                  name={`${id}-prediction`}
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
            <label htmlFor={`${id}-answer`} className="block font-medium">
              Your prediction: what the console shows, one line per line of output
            </label>
            <textarea
              id={`${id}-answer`}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                  e.preventDefault();
                  void runIt();
                }
              }}
              rows={Math.max(3, exercise.answer.split("\n").length + 1)}
              readOnly={!!result}
              spellCheck={false}
              className="w-full rounded-control border border-control-border bg-surface p-2 font-mono text-code text-foreground"
              data-testid="prediction"
            />
            <p className="text-xs text-muted">Ctrl or Cmd + Enter runs it.</p>
          </div>
        )}
        {!result ? (
          <Button type="submit" disabled={checking || answer.trim() === ""}>
            Run it
          </Button>
        ) : null}
      </form>
      <CheckFeedback
        status={checking ? "checking" : result ? "done" : "idle"}
        result={result}
        passText="Your prediction was right."
      />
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
    </div>
  );
}
