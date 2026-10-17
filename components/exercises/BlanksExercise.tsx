"use client";

import { Fragment, useMemo, useState, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/Button";
import { CheckFeedback, type CheckStatus } from "@/components/workspace/CheckFeedback";
import { ConsolePanel } from "@/components/workspace/ConsolePanel";
import { HintPanel } from "@/components/workspace/HintPanel";
import { Preview } from "@/components/workspace/Preview";
import { exerciseRequest, fillBlanks, runExercise } from "@/lib/checker/exercise";
import type { TaskResult } from "@/lib/checker/types";
import type { ExerciseOf, Files } from "@/lib/content/schemas";
import { codeLanguage, useHighlight } from "@/lib/mdx/highlight-client";
import { useReducedMotion } from "@/lib/settings/use-settings";
import { usePreviewRunner } from "@/lib/workspace/use-runner";
import { useSavedFiles } from "@/lib/workspace/use-saved-files";
import { checkError } from "./CodeExercise";
import { CompletedLine, EMPTY_FEEDBACK_NO_GAP, type ExerciseComponentProps } from "./shared";
import { useExerciseItem } from "./useExerciseItem";

const MARKER = /\{\{([A-Za-z0-9_-]+)\}\}/g;

type Segment = { kind: "code"; text: string } | { kind: "blank"; id: string };

export function splitBlanks(source: string): Segment[] {
  const out: Segment[] = [];
  let last = 0;
  for (const m of source.matchAll(MARKER)) {
    if (m.index! > last) out.push({ kind: "code", text: source.slice(last, m.index) });
    out.push({ kind: "blank", id: m[1]! });
    last = m.index! + m[0].length;
  }
  if (last < source.length) out.push({ kind: "code", text: source.slice(last) });
  return out;
}

/** Recover blank values from a filled-in file (saved code), or null when it does not fit. */
export function readBlanks(template: string, filled: string): Record<string, string> | null {
  const ids: string[] = [];
  const pattern = splitBlanks(template)
    .map((s) => {
      if (s.kind === "code") return s.text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      ids.push(s.id);
      return "([^\\n]*?)";
    })
    .join("");
  const m = new RegExp(`^${pattern}$`).exec(filled);
  if (!m) return null;
  return Object.fromEntries(ids.map((id, i) => [id, m[i + 1] ?? ""]));
}

/**
 * Fill the blanks (SPEC 5.10): the snippet is shown as code with a labelled text box at each
 * gap. Enter in any box checks. The filled-in program is saved like any other exercise code.
 */
export function BlanksExercise({
  exercise,
  itemId,
  checkSandbox,
  onCompleted,
}: ExerciseComponentProps<ExerciseOf<"blanks">>) {
  const item = useExerciseItem(itemId);
  const highlightNodes = useHighlight();
  const saved = useSavedFiles("exercise", itemId, exercise.starter);
  const reduced = useReducedMotion();
  const runner = usePreviewRunner(exercise.mode);
  const [edited, setEdited] = useState<Record<string, string> | null>(null);
  const [check, setCheck] = useState<{ status: CheckStatus; result: TaskResult | null }>({
    status: "idle",
    result: null,
  });

  const restored = useMemo(() => {
    const values: Record<string, string> = {};
    for (const [path, template] of Object.entries(exercise.starter)) {
      const found = saved.restored ? readBlanks(template, saved.restored.files[path] ?? "") : null;
      Object.assign(values, found ?? {});
    }
    return values;
  }, [exercise.starter, saved.restored]);
  const values = edited ?? restored;
  const order = exercise.blanks.map((b) => b.id);

  const setValue = (id: string, value: string) => {
    // The last verdict described other answers: hide it (SPEC 5.7 feedback is about this code).
    setCheck((c) => (c.status === "done" ? { status: "idle", result: c.result } : c));
    const next = { ...values, [id]: value };
    setEdited(next);
    saved.setFiles(fillBlanks(exercise.starter, next));
  };

  const doCheck = async () => {
    if (check.status === "checking") return;
    setCheck({ status: "checking", result: null });
    const files: Files = fillBlanks(exercise.starter, values);
    void runner.run({ ...exerciseRequest(exercise, files), animate: !reduced });
    let result: TaskResult;
    try {
      result = await runExercise(checkSandbox(exercise.mode), exercise, { kind: "blanks", values });
    } catch (error) {
      result = checkError(error);
    }
    setCheck({ status: "done", result });
    if (result.pass) {
      await item.pass();
      onCompleted();
    } else item.fail();
  };

  const onKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      void doCheck();
    }
  };

  const paths = Object.keys(exercise.starter);

  return (
    <div className={`space-y-4 ${EMPTY_FEEDBACK_NO_GAP}`} data-exercise-type="blanks">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void doCheck();
        }}
        className="space-y-3"
        aria-label="Fill in the blanks"
      >
        {paths.map((path) => (
          <div key={path}>
            {paths.length > 1 ? <p className="mb-1 font-mono text-sm text-muted">{path}</p> : null}
            <pre className="rounded-card border border-border bg-surface p-3 text-code leading-loose whitespace-pre-wrap break-words">
              <code>
                {splitBlanks(exercise.starter[path]!).map((segment, i) =>
                  segment.kind === "code" ? (
                    <Fragment key={i}>{highlightNodes(segment.text, codeLanguage(path))}</Fragment>
                  ) : (
                    <input
                      key={i}
                      type="text"
                      value={values[segment.id] ?? ""}
                      onChange={(e) => setValue(segment.id, e.target.value)}
                      onKeyDown={onKey}
                      aria-label={`Blank ${order.indexOf(segment.id) + 1} of ${order.length}`}
                      data-blank={segment.id}
                      spellCheck={false}
                      autoComplete="off"
                      autoCapitalize="off"
                      size={Math.max(
                        4,
                        (exercise.blanks.find((b) => b.id === segment.id)?.answer.length ?? 4) + 2,
                      )}
                      className="mx-0.5 rounded-control border border-control-border bg-background px-1.5 py-0.5 font-mono text-code text-foreground"
                    />
                  ),
                )}
              </code>
            </pre>
          </div>
        ))}
        <p className="text-sm text-muted">Press Enter in a blank to check.</p>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" variant={item.completed ? "secondary" : "primary"}>
            Check
          </Button>
        </div>
      </form>
      <CheckFeedback status={check.status} result={check.result} passText="Correct. Well done." />
      <CompletedLine completed={item.completed} xpNotice={item.xpNotice} revealed={item.revealed} />
      {exercise.mode !== "console" ? (
        <Preview runner={runner} mode={exercise.mode} className="max-w-sm" />
      ) : null}
      <ConsolePanel
        entries={runner.state.console}
        errors={runner.state.errors}
        files={fillBlanks(exercise.starter, values)}
        status={runner.state.status}
        emptyText="Fill in the blanks and check to see what the program prints."
      />
      <HintPanel
        hints={exercise.hints}
        failedAttempts={item.failedAttempts}
        solutionShown={item.revealed}
        resetKey={itemId}
        onShowSolution={
          item.completed
            ? undefined
            : () => {
                void item.reveal();
                const answers = Object.fromEntries(exercise.blanks.map((b) => [b.id, b.answer]));
                setEdited(answers);
                saved.setFiles(fillBlanks(exercise.starter, answers));
              }
        }
      />
    </div>
  );
}
