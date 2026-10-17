"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { CheckFeedback, type CheckStatus } from "@/components/workspace/CheckFeedback";
import { ConsolePanel } from "@/components/workspace/ConsolePanel";
import {
  errorLineOf,
  FrameLinksContext,
  useEditorFrameLinks,
} from "@/components/workspace/ErrorCard";
import { HintPanel } from "@/components/workspace/HintPanel";
import { Preview } from "@/components/workspace/Preview";
import { exerciseRequest, runExercise } from "@/lib/checker/exercise";
import type { TaskResult } from "@/lib/checker/types";
import { DEFAULT_ENTRY } from "@/lib/content/constants";
import type { ExerciseOf, Files } from "@/lib/content/schemas";
import { EditorSkeleton, LazyCodeEditor, type CodeEditorHandle } from "@/lib/editor/LazyCodeEditor";
import { useReducedMotion } from "@/lib/settings/use-settings";
import { usePreviewRunner } from "@/lib/workspace/use-runner";
import { useSavedFiles } from "@/lib/workspace/use-saved-files";
import { useStorageShim } from "@/lib/workspace/use-storage-shim";
import { CompletedLine, EMPTY_FEEDBACK_NO_GAP, type ExerciseComponentProps } from "./shared";
import { useExerciseItem } from "./useExerciseItem";

export function checkError(error: unknown): TaskResult {
  const message = `The check could not run: ${error instanceof Error ? error.message : String(error)}. Try again.`;
  const failure = { pass: false, message, checkIndex: 0 };
  return { pass: false, results: [failure], firstFailure: failure };
}

/** Write-the-code and fix-the-bug exercises: an editor, Run, Check, hints and the output. */
export function CodeExercise({
  exercise,
  itemId,
  checkSandbox,
  onCompleted,
}: ExerciseComponentProps<ExerciseOf<"code" | "fix">>) {
  const item = useExerciseItem(itemId);
  const saved = useSavedFiles("exercise", itemId, exercise.starter);
  const reduced = useReducedMotion();
  const handle = useRef<CodeEditorHandle | null>(null);
  const entry = exercise.entry ?? DEFAULT_ENTRY[exercise.mode];
  const paths = Object.keys(exercise.starter);
  const [active, setActive] = useState(paths.includes(entry) ? entry : paths[0]!);
  const frameLinks = useEditorFrameLinks(handle, paths, setActive);
  const [check, setCheck] = useState<{ status: CheckStatus; result: TaskResult | null }>({
    status: "idle",
    result: null,
  });

  // Content tooling pass 3: with a `storageKey` the preview keeps localStorage between runs;
  // otherwise every run starts from the exercise's `storage` seed (or empty).
  const shim = useStorageShim(
    exercise.storageKey ? `exercise:${exercise.storageKey}` : null,
    exercise.storage,
  );
  const runner = usePreviewRunner(exercise.mode, { onStorage: shim.save });
  const previewRequest = (files: Files) => {
    const storage = shim.current();
    return {
      ...exerciseRequest(exercise, files),
      animate: !reduced,
      ...(storage ? { storage } : {}),
    };
  };

  // A verdict describes the code it checked: once the code changes or runs again it is hidden
  // (the result is kept for the assistant context), so it never contradicts newer output.
  const staleCheck = () =>
    setCheck((c) => (c.status === "done" ? { status: "idle", result: c.result } : c));

  const run = () => {
    staleCheck();
    void runner.run(previewRequest(saved.files));
  };

  const doCheck = async () => {
    if (check.status === "checking") return;
    const files = saved.files;
    setCheck({ status: "checking", result: null });
    void runner.run(previewRequest(files));
    let result: TaskResult;
    try {
      result = await runExercise(checkSandbox(exercise.mode), exercise, { kind: "files", files });
    } catch (error) {
      result = checkError(error);
    }
    setCheck({ status: "done", result });
    if (result.pass) {
      await item.pass();
      onCompleted();
    } else item.fail();
  };

  const onChange = (path: string, text: string) => {
    if (text !== saved.files[path]) staleCheck();
    saved.setFile(path, text);
    if (exercise.mode !== "console") {
      void runner.schedule(previewRequest({ ...saved.files, [path]: text }));
    }
  };

  /**
   * Put whole files in the editor (Reset code, Show solution). Before the editor has loaded the
   * saved files take them directly. The preview runs once with the complete new set: each
   * setDoc schedules one from a render-time snapshot that only holds that file's change.
   */
  const replaceFiles = (next: Record<string, string>) => {
    for (const [path, text] of Object.entries(next)) {
      if (handle.current) handle.current.setDoc(path, text);
      else saved.setFile(path, text);
    }
    if (exercise.mode !== "console")
      void runner.schedule(previewRequest({ ...saved.files, ...next }));
  };

  const showSolution = async () => {
    await item.reveal();
    replaceFiles(exercise.solution);
  };

  const errorLine = errorLineOf(runner.state.errors, saved.files, entry);

  return (
    <div className={`space-y-4 ${EMPTY_FEEDBACK_NO_GAP}`} data-exercise-type={exercise.type}>
      {paths.length > 1 ? (
        <div className="flex flex-wrap gap-1" role="group" aria-label="Files">
          {paths.map((p) => (
            <Button
              key={p}
              size="sm"
              variant={p === active ? "secondary" : "ghost"}
              aria-pressed={p === active}
              onClick={() => setActive(p)}
            >
              {p}
            </Button>
          ))}
        </div>
      ) : null}
      {saved.ready ? (
        <LazyCodeEditor
          files={saved.files}
          activeFile={active}
          label={`Your code, ${active}`}
          onChange={onChange}
          onRun={run}
          onCheck={() => void doCheck()}
          errorLine={errorLine}
          handleRef={handle}
          testHook
          height="14rem"
        />
      ) : (
        <EditorSkeleton height="14rem" />
      )}
      {/* Same size and Reset style as the example runner's row (SPEC 8: one primary action;
          Check steps back once the exercise is passed so Continue is the only primary). */}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant={item.completed ? "secondary" : "primary"}
          onClick={() => void doCheck()}
          aria-keyshortcuts="Control+Shift+Enter"
          disabled={!saved.ready}
        >
          Check
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={run}
          aria-keyshortcuts="Control+Enter"
          disabled={!saved.ready}
        >
          Run
        </Button>
        <Button
          size="sm"
          variant="ghost"
          aria-label="Reset code"
          onClick={() => replaceFiles(exercise.starter)}
          disabled={!saved.ready}
        >
          Reset
        </Button>
      </div>
      <CheckFeedback status={check.status} result={check.result} passText="Correct. Well done." />
      <CompletedLine completed={item.completed} xpNotice={item.xpNotice} revealed={item.revealed} />
      {exercise.mode !== "console" ? (
        <Preview
          runner={runner}
          mode={exercise.mode}
          emptyText="Run your code to see the result."
          className="max-w-sm"
        />
      ) : null}
      <FrameLinksContext value={frameLinks}>
        <ConsolePanel
          entries={runner.state.console}
          errors={runner.state.errors}
          files={saved.files}
          status={runner.state.status}
          truncated={runner.state.result?.truncated}
        />
      </FrameLinksContext>
      <HintPanel
        hints={exercise.hints}
        failedAttempts={item.failedAttempts}
        solutionShown={item.revealed}
        onShowSolution={item.completed ? undefined : () => void showSolution()}
        resetKey={itemId}
        assistantContext={() => ({
          kind: "exercise",
          itemId,
          instruction: exercise.prompt,
          files: saved.files,
          lastFailure: check.result?.firstFailure?.message,
          hintsShown: [],
        })}
      />
    </div>
  );
}
