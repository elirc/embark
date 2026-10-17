"use client";

/**
 * The landing page's live editor and three-task mini tutorial (SPEC 3 "Code within 30
 * seconds", 5.2). A `hoist/pen` program and its drawing are on the page from the first paint;
 * every edit redraws after 400 ms (Ctrl/Cmd+Enter at once). Check runs the current task's real
 * checks (`runTask`) on a fresh hidden sandbox. Finishing offers the first project.
 *
 * Milestone 12, performance round 2: the first paint is static. The page (app/page.tsx) renders
 * the starter code as a look-alike of the editor (lib/editor/StaticCodeEditor.tsx) and the
 * starter's drawing as SVG (components/landing/StaticDrawing.tsx), so loading the page runs
 * neither CodeMirror nor the runner. CodeMirror loads when a visitor shows up: the first pointer
 * movement, press, key, focus, touch or wheel anywhere on the page, and at once when the static
 * editor is clicked or focused. The real editor then takes the static one's place (they look the
 * same) with focus and the caret where the visitor clicked, and characters typed meanwhile are
 * inserted. The runner warms on the same first interaction (lib/workspace/use-runner.ts) and draws
 * on the first edit, Run or Check. A returning visitor whose saved code differs from the starter
 * gets the editor and a live drawing straight away, as before.
 *
 * The visitor's place (tasks passed and code) is kept in localStorage so a reload does not lose
 * it; storage failures are ignored. Nothing here needs an account.
 */
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { CheckFeedback, PassMark, type CheckStatus } from "@/components/workspace/CheckFeedback";
import {
  ErrorCard,
  errorLineOf,
  FrameLinksContext,
  useEditorFrameLinks,
} from "@/components/workspace/ErrorCard";
import { HintPanel } from "@/components/workspace/HintPanel";
import { Preview } from "@/components/workspace/Preview";
import { Button, buttonClasses } from "@/components/ui/Button";
import { buildRequest } from "@/lib/checker/request";
import { runTask } from "@/lib/checker/lazy";
import type { TaskResult } from "@/lib/checker/types";
import type { CodeEditorHandle, CodeEditorProps } from "@/lib/editor/CodeEditor";
import { EditorSkeleton } from "@/lib/editor/EditorSkeleton";
import {
  parseTutorialSave,
  TUTORIAL_FILE,
  TUTORIAL_STARTER,
  TUTORIAL_STORAGE_KEY,
  TUTORIAL_TASKS,
  tutorialFiles,
  type TutorialSave,
} from "@/lib/landing/tutorial";
import { lazyActivation, type LazyActivation } from "@/lib/landing/visitor";
import { renderInline } from "@/lib/mdx/inline";
import { useReducedMotion } from "@/lib/settings/use-settings";
import { useCheckSandboxes, usePreviewRunner } from "@/lib/workspace/use-runner";

/**
 * CodeMirror and the JavaScript language together, so the editor's first paint is coloured.
 *
 * The view (with the state package) comes first, as in lib/editor/LazyCodeEditor.tsx: the
 * production build's language chunk expects the view's chunk to be there already, and loaded
 * side by side the language could be evaluated first and fail ("module factory is not
 * available"), about half the time when a visitor moved the mouse during page load. A failed
 * load is retried by the next sign of a visitor, or click, focus or key on the editor
 * (lib/landing/visitor.ts).
 */
function loadEditor(): Promise<ComponentType<CodeEditorProps>> {
  return import("@codemirror/view")
    .then(() =>
      Promise.all([
        import("@/lib/editor/CodeEditor"),
        import("@/lib/editor/languages").then((m) => m.loadLanguagesFor([TUTORIAL_FILE])),
      ]),
    )
    .then(([mod]) => mod.default);
}

const NO_PATHS: readonly string[] = [];
/** The tutorial has one file, so a frame link has no tab to switch to. */
const selectOnlyFile = () => {};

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

export function TryIt({
  project,
  staticEditor,
  staticDrawing,
}: {
  project: { href: string; title: string } | null;
  /** The starter code as a static editor (lib/editor/StaticCodeEditor.tsx), server-rendered. */
  staticEditor: ReactNode;
  /** The starter's drawing (StaticDrawing) and its canvas description, server-rendered. */
  staticDrawing: { content: ReactNode; description: string };
}) {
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

  // The real editor once loaded; until then the static one (or a skeleton, for saved code).
  const [Editor, setEditor] = useState<ComponentType<CodeEditorProps> | null>(null);
  const activation = useRef({
    /** Where focus goes once the editor exists: the click's coordinates, or just focus. */
    focus: null as { x?: number; y?: number } | null,
    /** Characters typed into the static editor before the real one arrived. */
    typed: "",
  });
  const loader = useRef<LazyActivation | null>(null);
  const activate = useCallback(() => loader.current?.start(), []);
  // The real editor's handle. An error card's stack frames link to their line ("Go to main.js
  // line 3") only once that editor is here; over the static editor or the skeleton they stay
  // plain text, as there is no cursor to move.
  const editorHandle = useRef<CodeEditorHandle | null>(null);
  const frameLinks = useEditorFrameLinks(
    editorHandle,
    Editor ? [TUTORIAL_FILE] : NO_PATHS,
    selectOnlyFile,
  );

  // When a visitor shows up, bring the editor in. A failed load (offline, or a chunk that did
  // not arrive) waits for the next sign of a visitor, or a click, focus or key on the editor.
  useEffect(() => {
    const current = lazyActivation(window, loadEditor, (component) => setEditor(() => component));
    loader.current = current;
    return () => {
      current.dispose();
      if (loader.current === current) loader.current = null;
    };
  }, []);

  // Restore the visitor's place. Saved code other than the starter is shown and drawn at once.
  useEffect(() => {
    const save = readSave() ?? { done: 0, code: TUTORIAL_STARTER };
    codeRef.current = save.code;
    // Restoring from storage after hydration is the point of this effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCode(save.code);
    setDone(save.done);
    setLoaded(save);
    if (save.code !== TUTORIAL_STARTER) activate();
  }, [activate]);

  const firstRun = useRef(false);
  useEffect(() => {
    if (!loaded || firstRun.current) return;
    firstRun.current = true;
    // The starter's drawing is already on the page (staticDrawing).
    if (loaded.code !== TUTORIAL_STARTER) void preview.run(request(loaded.code));
  }, [loaded, preview, request]);

  // The static editor hands over to the real one: focus, caret and anything typed meanwhile.
  const onEditorReady = useCallback((handle: CodeEditorHandle) => {
    const { focus, typed } = activation.current;
    activation.current.focus = null;
    activation.current.typed = "";
    const view = handle.view();
    if (!focus || !view) return;
    // Only while focus is where the static editor was (it is gone now, so on the body).
    const active = document.activeElement;
    if (active && active !== document.body) return;
    const pos =
      focus.x !== undefined && focus.y !== undefined
        ? view.posAtCoords({ x: focus.x, y: focus.y })
        : null;
    view.focus();
    if (pos !== null) view.dispatch({ selection: { anchor: pos } });
    if (typed) view.dispatch(view.state.replaceSelection(typed));
  }, []);

  const onStaticPointerDown = (event: PointerEvent) => {
    if (Editor) return;
    activation.current.focus = { x: event.clientX, y: event.clientY };
    activate();
  };
  const onStaticFocus = () => {
    if (Editor) return;
    activation.current.focus ??= {};
    activate();
  };
  const onStaticKeyDown = (event: KeyboardEvent) => {
    if (Editor || event.ctrlKey || event.metaKey || event.altKey || event.key.length !== 1) return;
    event.preventDefault();
    activation.current.typed += event.key;
    activation.current.focus ??= {};
    activate();
  };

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

  // Three columns from lg: the tutorial (tasks, then Check and hints), the editor, the canvas.
  // Below lg one column, in the order a visitor works: the task, the code, its drawing, then
  // Check and hints, so a failed check's message sits just under the code it is about. The DOM
  // keeps the desktop order (Check before the editor) for keyboard and screen reader users.
  return (
    <section
      aria-labelledby="tutorial-heading"
      className="grid gap-4 rounded-card border border-border bg-surface p-3 sm:p-4 lg:grid-cols-[16rem_minmax(0,1fr)_17rem] lg:grid-rows-[auto_1fr] xl:grid-cols-[15rem_minmax(0,1fr)_19rem]"
      data-testid="try-it"
      data-done={done}
    >
      {/* The tutorial: three tasks with ticks and the current task. */}
      <div className="min-w-0 space-y-4 lg:col-start-1 lg:row-start-1">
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
          <p
            className="rounded-card border border-border bg-background p-3 text-sm"
            data-testid="tutorial-task-text"
          >
            <span className="mb-1 block text-xs font-medium text-muted">
              Task {done + 1} of {TUTORIAL_TASKS.length}
            </span>
            {renderInline(task.text)}
          </p>
        ) : null}
      </div>

      {/* Check, its feedback and hints; or, once all three pass, the next step. */}
      <div className="order-last min-w-0 lg:order-none lg:col-start-1 lg:row-start-2">
        {task ? (
          <div className="space-y-3" data-testid="tutorial-check-area">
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
      </div>

      {/* The editor: static until a visitor shows up (see the comment at the top). Its box is at
          least as tall as the canvas next to it (17rem, 19rem from xl; plus the 1.25rem note
          below) and grows with the code. A grid, so the editor's 100% height resolves. */}
      <div
        className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1"
        data-testid="landing-editor"
        data-editor={Editor ? "ready" : "static"}
        onPointerDown={onStaticPointerDown}
        onFocus={onStaticFocus}
        onKeyDown={onStaticKeyDown}
      >
        <div
          className="grid min-h-[18.25rem] *:h-full xl:min-h-[20.25rem]"
          data-testid="landing-editor-box"
        >
          {Editor ? (
            <Editor
              key={editorKey}
              files={files}
              activeFile={TUTORIAL_FILE}
              label="Code editor, main.js"
              onChange={onChange}
              onRun={run}
              onCheck={() => void doCheck()}
              errorLine={errorLine}
              testHook
              height="100%"
              onReady={onEditorReady}
              handleRef={editorHandle}
            />
          ) : loaded && loaded.code !== TUTORIAL_STARTER ? (
            <EditorSkeleton height="100%" lines={8} />
          ) : (
            staticEditor
          )}
        </div>
        {firstError ? (
          <div className="mt-3">
            <FrameLinksContext value={frameLinks}>
              <ErrorCard error={firstError} files={files} />
            </FrameLinksContext>
          </div>
        ) : null}
      </div>

      {/* The canvas: the most colourful thing on the page is the visitor's own drawing. */}
      <div className="min-w-0 lg:col-start-3 lg:row-span-2 lg:row-start-1">
        <Preview
          runner={preview}
          mode="canvas"
          emptyText="Drawing…"
          placeholder={loaded && loaded.code !== TUTORIAL_STARTER ? undefined : staticDrawing}
          className="mx-auto w-full max-w-[22rem]"
        />
      </div>
    </section>
  );
}
