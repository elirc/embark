"use client";

/**
 * The landing page's live editor and three-task mini tutorial (SPEC 3 "Code within 30
 * seconds", 5.2). A `hoist/pen` program draws on the canvas as soon as the page is interactive;
 * every edit redraws after 400 ms (Ctrl/Cmd+Enter at once). Check runs the current task's real
 * checks (`runTask`) on a fresh hidden sandbox. Finishing offers the first project.
 *
 * The visitor's place (tasks passed and code) is kept in localStorage so a reload does not lose
 * it; storage failures are ignored. Nothing here needs an account.
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { CheckFeedback, PassMark, type CheckStatus } from "@/components/workspace/CheckFeedback";
import { ErrorCard, errorLineOf } from "@/components/workspace/ErrorCard";
import { HintPanel } from "@/components/workspace/HintPanel";
import { Preview } from "@/components/workspace/Preview";
import { Button, buttonClasses } from "@/components/ui/Button";
import { buildRequest } from "@/lib/checker/request";
import { runTask } from "@/lib/checker/run";
import type { TaskResult } from "@/lib/checker/types";
import { EditorSkeleton, LazyCodeEditor } from "@/lib/editor/LazyCodeEditor";
import {
  parseTutorialSave,
  TUTORIAL_FILE,
  TUTORIAL_STARTER,
  TUTORIAL_STORAGE_KEY,
  TUTORIAL_TASKS,
  tutorialFiles,
  type TutorialSave,
} from "@/lib/landing/tutorial";
import { renderInline } from "@/lib/mdx/inline";
import { useReducedMotion } from "@/lib/settings/use-settings";
import { useCheckSandboxes, usePreviewRunner } from "@/lib/workspace/use-runner";

function readSave(): TutorialSave | null {
  try {
    return parseTutorialSave(localStorage.getItem(TUTORIAL_STORAGE_KEY));
  } catch {
    return null;
  }
}

function writeSave(save: TutorialSave) {
  try {
    localStorage.setItem(TUTORIAL_STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Private windows and blocked storage: the tutorial still works for this visit.
  }
}

function clearSave() {
  try {
    localStorage.removeItem(TUTORIAL_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function TryIt({ project }: { project: { href: string; title: string } | null }) {
  const reduced = useReducedMotion();
  const preview = usePreviewRunner("canvas");
  const sandboxFor = useCheckSandboxes();
  const [loaded, setLoaded] = useState<TutorialSave | null>(null);
  const [done, setDone] = useState(0);
  const [editorKey, setEditorKey] = useState(0);
  const codeRef = useRef(TUTORIAL_STARTER);
  const [code, setCode] = useState(TUTORIAL_STARTER);
  const [check, setCheck] = useState<{ status: CheckStatus; result: TaskResult | null }>({
    status: "idle",
    result: null,
  });
  const [attempts, setAttempts] = useState(0);
  const finishRef = useRef<HTMLAnchorElement>(null);
  const focusFinish = useRef(false);
  // After the last task passes, move focus to the offered next step (once it has rendered).
  useEffect(() => {
    if (focusFinish.current && done >= TUTORIAL_TASKS.length) {
      focusFinish.current = false;
      finishRef.current?.focus();
    }
  }, [done]);

  const request = useCallback(
    (text: string) => ({
      ...buildRequest(tutorialFiles(text), { mode: "canvas" }, "landing"),
      animate: !reduced,
    }),
    [reduced],
  );

  // Restore the visitor's place, then draw the starting picture.
  useEffect(() => {
    const save = readSave() ?? { done: 0, code: TUTORIAL_STARTER };
    codeRef.current = save.code;
    // Restoring from storage after hydration is the point of this effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCode(save.code);
    setDone(save.done);
    setLoaded(save);
  }, []);

  const firstRun = useRef(false);
  useEffect(() => {
    if (!loaded || firstRun.current) return;
    firstRun.current = true;
    void preview.run(request(loaded.code));
  }, [loaded, preview, request]);

  const onChange = (_path: string, text: string) => {
    codeRef.current = text;
    setCode(text);
    writeSave({ done, code: text });
    void preview.schedule(request(text));
  };

  const finished = done >= TUTORIAL_TASKS.length;
  const task = finished ? null : TUTORIAL_TASKS[done]!;

  const doCheck = async () => {
    if (!task || check.status === "checking") return;
    const text = codeRef.current;
    setCheck({ status: "checking", result: null });
    void preview.run(request(text));
    let result: TaskResult;
    try {
      result = await runTask(
        sandboxFor("canvas"),
        buildRequest(tutorialFiles(text), { mode: "canvas" }, "landing-check"),
        task.checks,
      );
    } catch (error) {
      result = {
        pass: false,
        results: [],
        firstFailure: {
          pass: false,
          checkIndex: 0,
          message: `The check could not finish (${error instanceof Error ? error.message : String(error)}). Try again.`,
        },
      };
    }
    setCheck({ status: "done", result });
    if (!result.pass) {
      setAttempts((a) => a + 1);
      return;
    }
    const next = done + 1;
    focusFinish.current = next >= TUTORIAL_TASKS.length;
    setDone(next);
    setAttempts(0);
    writeSave({ done: next, code: text });
  };

  const run = () => void preview.run(request(codeRef.current));

  const startOver = () => {
    clearSave();
    codeRef.current = TUTORIAL_STARTER;
    setCode(TUTORIAL_STARTER);
    setDone(0);
    setAttempts(0);
    setCheck({ status: "idle", result: null });
    setEditorKey((k) => k + 1);
    void preview.run(request(TUTORIAL_STARTER));
  };

  const files = tutorialFiles(code);
  const errorLine = errorLineOf(preview.state.errors, files, TUTORIAL_FILE);
  const firstError = preview.state.errors[0];
  const lastPassed = done > 0 ? TUTORIAL_TASKS[done - 1]! : null;

  return (
    <div
      className="grid gap-4 rounded-card border border-border bg-surface p-3 sm:p-4 lg:grid-cols-[16rem_minmax(0,1fr)_17rem] xl:grid-cols-[17rem_minmax(0,1fr)_20rem]"
      data-testid="try-it"
      data-done={done}
    >
      {/* The tutorial: three tasks with ticks, the current task, Check, hints. */}
      <section aria-labelledby="tutorial-heading" className="min-w-0 space-y-4 lg:order-1">
        <div>
          <h2 id="tutorial-heading" className="text-lg font-bold">
            Try it: three small tasks
          </h2>
          <p className="text-sm text-muted">Edit the code. The drawing updates as you type.</p>
        </div>
        <ol className="space-y-1.5" aria-label="Tutorial progress" data-testid="tutorial-tasks">
          {TUTORIAL_TASKS.map((t, i) => {
            const state = i < done ? "done" : i === done ? "current" : "todo";
            return (
              <li
                key={t.id}
                className={`flex items-center gap-2 text-sm ${state === "current" ? "font-semibold" : state === "todo" ? "text-muted" : ""}`}
                aria-current={state === "current" ? "step" : undefined}
                data-task={t.id}
                data-done={state === "done" ? "true" : "false"}
              >
                {state === "done" ? (
                  <PassMark />
                ) : (
                  <span
                    aria-hidden
                    className={`grid h-[18px] w-[18px] shrink-0 place-items-center rounded-pill border text-[10px] ${state === "current" ? "border-foreground" : "border-control-border"}`}
                  >
                    {i + 1}
                  </span>
                )}
                <span>
                  <span className="sr-only">
                    {state === "done" ? "Done: " : state === "current" ? "Current: " : "Next: "}
                  </span>
                  {t.label}
                </span>
              </li>
            );
          })}
        </ol>

        {task ? (
          <div className="space-y-3">
            <p
              className="rounded-card border border-border bg-background p-3 text-sm"
              data-testid="tutorial-task-text"
            >
              <span className="mb-1 block text-xs font-medium text-muted">
                Task {done + 1} of {TUTORIAL_TASKS.length}
              </span>
              {renderInline(task.text)}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                onClick={() => void doCheck()}
                disabled={!loaded}
                aria-keyshortcuts="Control+Shift+Enter"
                data-testid="tutorial-check"
              >
                Check
              </Button>
              <Button variant="ghost" size="sm" onClick={run} aria-keyshortcuts="Control+Enter">
                Run again
              </Button>
            </div>
            <CheckFeedback
              status={check.status}
              result={check.status === "done" && check.result?.pass ? null : check.result}
            />
            {lastPassed && check.status === "done" && check.result?.pass ? (
              <p className="flex items-center gap-2 text-sm text-success-text" role="status">
                <PassMark className="hoist-pass" />
                {lastPassed.passText} On to the next task.
              </p>
            ) : null}
            <HintPanel
              hints={task.hints}
              failedAttempts={attempts}
              solutionShown={false}
              resetKey={task.id}
            />
          </div>
        ) : (
          <div className="space-y-3" data-testid="tutorial-finished">
            <p
              className="flex items-center gap-2 text-sm font-medium text-success-text"
              role="status"
            >
              <PassMark className="hoist-pass" />
              All three tasks done. You just wrote a program.
            </p>
            {project ? (
              <>
                <p className="text-sm">
                  Next, build a whole picture one checked step at a time:{" "}
                  <span className="font-medium">{project.title}</span>.
                </p>
                <Link
                  ref={finishRef}
                  href={project.href}
                  className={buttonClasses("primary", "md")}
                  data-testid="start-first-project"
                >
                  Start your first project
                </Link>
              </>
            ) : (
              <Link ref={finishRef} href="/learn" className={buttonClasses("primary", "md")}>
                See the tracks
              </Link>
            )}
            <div>
              <Button variant="ghost" size="sm" onClick={startOver}>
                Start the tutorial over
              </Button>
            </div>
          </div>
        )}
      </section>

      {/* The editor. */}
      <div className="min-w-0 lg:order-2" data-testid="landing-editor">
        {loaded ? (
          <LazyCodeEditor
            key={editorKey}
            files={files}
            activeFile={TUTORIAL_FILE}
            label="Code editor, main.js"
            onChange={onChange}
            onRun={run}
            onCheck={() => void doCheck()}
            errorLine={errorLine}
            testHook
            height="17rem"
          />
        ) : (
          <EditorSkeleton height="17rem" lines={8} />
        )}
        {firstError ? (
          <div className="mt-3">
            <ErrorCard error={firstError} files={files} />
          </div>
        ) : null}
      </div>

      {/* The canvas: the most colourful thing on the page is the visitor's own drawing. */}
      <div className="min-w-0 lg:order-3">
        <Preview
          runner={preview}
          mode="canvas"
          emptyText="Drawing…"
          className="mx-auto w-full max-w-[22rem]"
        />
      </div>
    </div>
  );
}
