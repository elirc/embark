"use client";

/**
 * The project workspace (SPEC 5.6): instructions | editor | result in resizable panes (tabs
 * with a sticky Check button below 900 px), step navigation with a step drawer, task checks on a
 * fresh hidden sandbox, hints, solution reveal and comparison, autosave per file, reset step and
 * the finish screen. Keyboard shortcuts follow SPEC 8.
 */
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { ConfirmDialog, Dialog } from "@/components/ui/Dialog";
import { MENU_ITEM_HIGHLIGHT } from "@/components/ui/menu";
import { Notice } from "@/components/ui/Notice";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { runTask } from "@/lib/checker/lazy";
import { projectRequest } from "@/lib/checker/request";
import type { TaskResult } from "@/lib/checker/types";
import { DEFAULT_ENTRY } from "@/lib/content/constants";
import type { Files, Project, Step } from "@/lib/content/schemas";
import { formatCode } from "@/lib/editor/format";
import { EditorSkeleton, LazyCodeEditor, type CodeEditorHandle } from "@/lib/editor/LazyCodeEditor";
import { renderInline } from "@/lib/mdx/inline";
import { useActivityMinutes } from "@/lib/progress/activity";
import { itemKey, useProgress } from "@/lib/progress/store";
import { taskXp, XP } from "@/lib/progress/xp";
import {
  useReducedMotion,
  useReducedMotionAttribute,
  useSettings,
} from "@/lib/settings/use-settings";
import { useCheckSandboxes, usePreviewRunner } from "@/lib/workspace/use-runner";
import { useSavedFiles } from "@/lib/workspace/use-saved-files";
import { useStorageShim } from "@/lib/workspace/use-storage-shim";
import { checkError } from "@/components/exercises/CodeExercise";
import { CheckFeedback, CheckList, FailMark, PassMark, type CheckStatus } from "./CheckFeedback";
import { ConsolePanel } from "./ConsolePanel";
import { errorLineOf, FrameLinksContext, useEditorFrameLinks } from "./ErrorCard";
import { ExampleRunner } from "./ExampleRunner";
import { FinishScreen } from "./FinishScreen";
import { HintPanel } from "./HintPanel";
import { PaneLayout, useIsNarrow } from "./PaneLayout";
import { Preview } from "./Preview";
import { isTypingTarget, ShortcutsDialog } from "./ShortcutsDialog";

const DiffView = dynamic(() => import("@/lib/editor/DiffView"), {
  ssr: false,
  loading: () => <EditorSkeleton height="16rem" />,
});

export type WorkspaceStep = Omit<Step, "body">;
export type WorkspaceProject = Omit<Project, "steps" | "pitch"> & { steps: WorkspaceStep[] };

const MENU_ITEM_CLASSES =
  "flex cursor-pointer items-center gap-2 rounded-control px-2 py-2 text-sm outline-none select-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-60";

const KIND_LABEL: Record<Step["kind"], string> = {
  intro: "Introduction",
  concept: "Concept",
  practice: "Practice",
  recap: "Recap",
};

const isMac = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

export function ProjectWorkspace({
  project,
  stepBodies,
  track,
}: {
  project: WorkspaceProject;
  stepBodies: ReactNode[];
  track: { href: string; title: string };
}) {
  useReducedMotionAttribute();
  useActivityMinutes();
  const reduced = useReducedMotion();
  const settings = useSettings();
  const narrow = useIsNarrow();
  const slug = project.slug;
  const steps = project.steps;

  const completions = useProgress((s) => s.completions);
  const reveals = useProgress((s) => s.reveals);
  const complete = useProgress((s) => s.complete);
  const revealItem = useProgress((s) => s.reveal);
  useEffect(() => {
    void useProgress.getState().load();
  }, []);

  const saved = useSavedFiles("project", slug, project.initialFiles);
  const restoredIndex = saved.restored?.stepId
    ? steps.findIndex((s) => s.id === saved.restored!.stepId)
    : -1;
  const [chosen, setChosen] = useState<number | null>(null);
  const stepIndex = chosen ?? (restoredIndex >= 0 ? restoredIndex : 0);
  const step = steps[stepIndex]!;

  const taskKey = (taskId: string) => itemKey("task", `${slug}/${taskId}`);
  const taskDone = (taskId: string) => !!completions[taskKey(taskId)];
  const stepPassed = (s: WorkspaceStep) => s.tasks.every((t) => taskDone(t.id));
  const firstOpen = steps.findIndex((s) => !stepPassed(s));
  const furthest = firstOpen === -1 ? steps.length - 1 : firstOpen;
  const currentTask = step.tasks.find((t) => !taskDone(t.id)) ?? step.tasks.at(-1);
  const passed = stepPassed(step);
  const revealedStep = step.tasks.some((t) => reveals[taskKey(t.id)]);
  const projectDone = !!completions[itemKey("project", slug)];
  const projectXp = Object.values(completions)
    .filter(
      (c) =>
        (c.itemType === "task" && c.itemId.startsWith(`${slug}/`)) ||
        (c.itemType === "project" && c.itemId === slug),
    )
    .reduce((sum, c) => sum + c.xp, 0);

  // ---------------------------------------------------------------------------
  // Files, editor and runs
  // ---------------------------------------------------------------------------

  const entry = project.entry ?? DEFAULT_ENTRY[project.mode];
  const paths = Object.keys(saved.files);
  const [activeChoice, setActive] = useState<string | null>(null);
  const active =
    activeChoice && activeChoice in saved.files
      ? activeChoice
      : paths.includes(entry)
        ? entry
        : paths[0]!;
  const handle = useRef<CodeEditorHandle | null>(null);
  // The preview's localStorage persists per project and stays current between runs (content
  // tooling pass 3): every change the page saves is what the next Run starts from.
  const storageKey = `project:${project.storageKey ?? slug}`;
  const shim = useStorageShim(storageKey, project.storage);
  const preview = usePreviewRunner(project.mode, { onStorage: shim.save });
  const checkSandbox = useCheckSandboxes();

  const previewRequest = useCallback(
    (files: Files) => {
      const storage = shim.current();
      return {
        ...projectRequest(project, files),
        animate: !reduced,
        storageKey,
        ...(storage ? { storage } : {}),
      };
    },
    [project, reduced, storageKey, shim],
  );

  const run = useCallback(() => {
    void preview.run(previewRequest(saved.files));
  }, [preview, previewRequest, saved.files]);

  // Show the result as soon as the saved code is loaded (dom and canvas projects).
  const firstRun = useRef(false);
  useEffect(() => {
    if (!saved.ready || !shim.ready || firstRun.current || project.mode === "console") return;
    firstRun.current = true;
    void preview.run(previewRequest(saved.files));
  }, [saved.ready, shim.ready, saved.files, preview, previewRequest, project.mode]);

  const onChange = (path: string, text: string) => {
    saved.setFile(path, text);
    if (project.mode !== "console")
      void preview.schedule(previewRequest({ ...saved.files, [path]: text }));
  };

  const readOnlyLines = Object.fromEntries(
    Object.keys(saved.files).map((path) => [
      path,
      (step.readOnly ?? [])
        .filter((r) => r.file === path)
        .map((r) => ({ fromLine: r.fromLine, toLine: r.toLine })),
    ]),
  );
  const errorLine = errorLineOf(preview.state.errors, saved.files, entry);

  // ---------------------------------------------------------------------------
  // Checks
  // ---------------------------------------------------------------------------

  const [checks, setChecks] = useState<
    Record<string, { status: CheckStatus; result: TaskResult | null }>
  >({});
  const [attempts, setAttempts] = useState<Record<string, number>>({});
  const [notice, setNotice] = useState<{ text: string; key: number } | null>(null);
  const [resultTab, setResultTab] = useState(project.mode === "console" ? "console" : "preview");
  const nextRef = useRef<HTMLButtonElement>(null);
  const stickyNextRef = useRef<HTMLButtonElement>(null);
  /**
   * Below 900 px, the last check's verdict in the sticky bar (review pass): from the Code or
   * Result tab the Instructions tab, where the feedback lives, is hidden.
   */
  const [lastCheck, setLastCheck] = useState<{ pass: boolean; text: string } | null>(null);

  const say = (text: string) => setNotice({ text, key: Date.now() });

  const doCheck = async () => {
    const task = currentTask;
    if (!task) {
      run();
      return;
    }
    if (checks[task.id]?.status === "checking") return;
    const files = saved.files;
    // A new check replaces the last verdict: an earlier "+10 XP" must not sit under a failure.
    setNotice(null);
    setLastCheck(null);
    setChecks((c) => ({ ...c, [task.id]: { status: "checking", result: null } }));
    void preview.run(previewRequest(files));
    let result: TaskResult;
    try {
      result = await runTask(
        checkSandbox(project.mode),
        projectRequest(project, files),
        task.checks,
      );
    } catch (error) {
      result = checkError(error);
    }
    setChecks((c) => ({ ...c, [task.id]: { status: "done", result } }));
    if (!result.pass) {
      setAttempts((a) => ({ ...a, [task.id]: (a[task.id] ?? 0) + 1 }));
      setLastCheck({ pass: false, text: result.firstFailure?.message ?? "Not yet." });
      return;
    }
    const revealed = !!reveals[taskKey(task.id)];
    const outcome = await complete({
      itemType: "task",
      itemId: `${slug}/${task.id}`,
      xp: taskXp(revealed, XP.task),
    });
    const lastTask = step.tasks.every((t) => t.id === task.id || taskDone(t.id));
    const passText = `${outcome.xpAwarded > 0 ? `+${outcome.xpAwarded} XP. ` : ""}${
      lastTask
        ? stepIndex < steps.length - 1
          ? "Step complete: the next step is unlocked."
          : "Step complete."
        : "Task complete: on to the next task."
    }`;
    say(passText);
    setLastCheck({ pass: true, text: passText });
    // Below 900 px the step's Next (or Finish) button is the sticky bar's.
    if (lastTask) requestAnimationFrame(() => (narrow ? stickyNextRef : nextRef).current?.focus());
  };

  // ---------------------------------------------------------------------------
  // Steps
  // ---------------------------------------------------------------------------

  const [tab, setTab] = useState("instructions");
  // Stack frames in the error card go to their line (on narrow screens, in the Code pane).
  const frameLinks = useEditorFrameLinks(handle, paths, (file) => {
    setActive(file);
    if (narrow) setTab("code");
  });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmReveal, setConfirmReveal] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [finished, setFinished] = useState(false);

  // Back from the finish screen the result pane is mounted afresh (with a new sandbox): show the
  // learner's result again, as on first load, instead of an empty pane.
  const backFromFinish = useRef(false);
  useEffect(() => {
    if (finished) {
      backFromFinish.current = true;
      return;
    }
    if (!backFromFinish.current || project.mode === "console") return;
    backFromFinish.current = false;
    run();
  }, [finished, run, project.mode]);

  const headingRef = useRef<HTMLHeadingElement>(null);
  const jumped = useRef(false);

  const goToStep = (index: number, focus = true) => {
    if (index < 0 || index >= steps.length || index > furthest) return;
    setChosen(index);
    setTab("instructions");
    setLastCheck(null);
    void saved.flush({ stepId: steps[index]!.id });
    if (focus) requestAnimationFrame(() => headingRef.current?.focus());
  };
  const canNext = passed && stepIndex < steps.length - 1;
  const isLast = stepIndex === steps.length - 1;
  const finishLabel = projectDone ? "See your finished project" : "Finish the project";
  const allPassed = steps.every(stepPassed);

  const finish = async () => {
    if (!allPassed) return;
    await saved.flush({ stepId: step.id });
    const outcome = await complete({ itemType: "project", itemId: slug, xp: XP.project });
    if (outcome.xpAwarded > 0) say(`+${outcome.xpAwarded} XP. Project complete.`);
    setFinished(true);
  };

  const startingFiles = stepIndex > 0 ? steps[stepIndex - 1]!.filesAfter : project.initialFiles;
  const resetStep = () => {
    for (const [path, text] of Object.entries(startingFiles)) {
      if (handle.current) handle.current.setDoc(path, text);
      else saved.setFile(path, text);
    }
    const kept = Object.fromEntries(
      Object.entries({ ...saved.files, ...startingFiles }).filter(([p]) => p in startingFiles),
    );
    saved.setFiles(kept);
    // Each setDoc above scheduled a preview from a render-time snapshot (only the last file
    // reset); replace it with the whole starting set.
    if (project.mode !== "console") void preview.schedule(previewRequest(kept));
    say("The step's starting code is back. Undo (Ctrl+Z) in the editor brings yours back.");
  };

  const revealSolution = async () => {
    for (const task of step.tasks)
      if (!taskDone(task.id)) await revealItem("task", `${slug}/${task.id}`);
    setCompareOpen(true);
  };

  const format = async () => {
    const text = saved.files[active] ?? "";
    try {
      const formatted = await formatCode(active, text, settings.tabWidth);
      const locked = readOnlyLines[active] ?? [];
      const before = text.split("\n");
      const after = formatted.split("\n");
      const lockedChanged = locked.some((r) =>
        before
          .slice(r.fromLine - 1, r.toLine)
          .some((line, i) => after[r.fromLine - 1 + i] !== line),
      );
      if (lockedChanged) {
        say("Format would change the locked scaffold lines, so the code was left as it is.");
        return;
      }
      if (formatted !== text) handle.current?.setDoc(active, formatted);
      say(formatted === text ? "Already tidy." : "Formatted. Undo (Ctrl+Z) reverts it.");
    } catch (error) {
      say(error instanceof Error ? error.message : String(error));
    }
  };

  // Keyboard shortcuts (SPEC 8). The editor handles its own Ctrl/Cmd+Enter keys.
  const shortcuts = useRef({ run, doCheck, goToStep, stepIndex, canNext });
  useEffect(() => {
    shortcuts.current = { run, doCheck, goToStep, stepIndex, canNext };
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      const s = shortcuts.current;
      const mod = event.ctrlKey || event.metaKey;
      if (mod && event.key === "Enter") {
        event.preventDefault();
        if (event.shiftKey) void s.doCheck();
        else s.run();
        return;
      }
      if (event.altKey && !mod && (event.key === "ArrowRight" || event.key === "ArrowLeft")) {
        const target = event.target as HTMLElement | null;
        if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
        if (isMac() && target?.closest(".cm-editor")) return;
        if (target?.closest('[role="separator"]')) return;
        event.preventDefault();
        if (event.key === "ArrowRight" && s.canNext) s.goToStep(s.stepIndex + 1);
        if (event.key === "ArrowLeft") s.goToStep(s.stepIndex - 1);
        return;
      }
      if (event.key === "?" && !mod && !event.altKey && !isTypingTarget(event.target)) {
        event.preventDefault();
        setShortcutsOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  if (finished) {
    return (
      <FinishScreen
        title={project.title}
        mode={project.mode}
        helpers={project.helpers}
        files={saved.files}
        request={previewRequest(saved.files)}
        xp={projectXp}
        concepts={project.concepts}
        extensions={project.extensions}
        track={track}
        onBack={() => setFinished(false)}
      />
    );
  }

  const taskState = currentTask ? checks[currentTask.id] : undefined;

  const instructions = (
    <div className="space-y-5 p-4" data-testid="instructions">
      <div>
        <p className="text-sm text-muted">
          Step {stepIndex + 1} of {steps.length} · {KIND_LABEL[step.kind]}
        </p>
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="mt-1 text-2xl font-bold focus:outline-none"
          data-testid="step-title"
        >
          {step.title}
        </h2>
      </div>
      <div className="max-w-prose">{stepBodies[stepIndex]}</div>
      {step.example ? (
        <ExampleRunner
          key={step.id}
          files={step.example.files}
          mode={step.example.mode}
          entry={step.example.entry}
          title="Example for this step"
          fixtures={project.fixtures}
          seed={project.seed}
          fakeClock={project.fakeClock}
          helpers={project.helpers}
          storage={project.storage}
        />
      ) : null}
      {step.tasks.length > 0 ? (
        <section aria-labelledby="tasks-heading" className="space-y-3">
          <h3 id="tasks-heading" className="text-lg font-bold">
            Tasks
          </h3>
          <ol className="space-y-2" data-testid="task-list">
            {step.tasks.map((task, i) => {
              const done = taskDone(task.id);
              const isCurrent = task.id === currentTask?.id && !done;
              return (
                <li
                  key={task.id}
                  className={`flex items-start gap-3 rounded-card border p-3 ${isCurrent ? "border-accent bg-surface" : "border-border"}`}
                  data-task={task.id}
                  data-done={done ? "true" : "false"}
                  aria-current={isCurrent ? "step" : undefined}
                >
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-pill border border-control-border">
                    {done ? (
                      <PassMark className="hoist-pass" />
                    ) : (
                      <span className="text-xs text-muted">{i + 1}</span>
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="sr-only">
                      {done ? "Done: " : isCurrent ? "Current task: " : "To do: "}
                    </span>
                    {renderInline(task.text)}
                  </span>
                </li>
              );
            })}
          </ol>
          {currentTask && !passed ? (
            <div className="space-y-3">
              <Button
                onClick={() => void doCheck()}
                aria-keyshortcuts="Control+Shift+Enter"
                className="max-[899px]:hidden"
                data-testid="check"
              >
                Check
              </Button>
              <CheckFeedback
                status={taskState?.status ?? "idle"}
                result={taskState?.result ?? null}
              />
              <HintPanel
                hints={currentTask.hints}
                failedAttempts={attempts[currentTask.id] ?? 0}
                solutionShown={revealedStep}
                // One action, one name, one dialog with the toolbar's (review pass).
                onShowSolution={() => setConfirmReveal(true)}
                confirmSolution={false}
                solutionLabel="Reveal the solution"
                resetKey={currentTask.id}
                assistantContext={() => ({
                  kind: "task",
                  itemId: `${slug}/${currentTask.id}`,
                  instruction: currentTask.text,
                  files: saved.files,
                  lastFailure: taskState?.result?.firstFailure?.message,
                  hintsShown: [],
                })}
              />
            </div>
          ) : (
            <p
              className="flex items-center gap-2 font-medium text-success-text"
              data-testid="step-passed"
            >
              <PassMark /> Every task in this step passes.
            </p>
          )}
        </section>
      ) : null}
      <Notice message={notice} tone="success" />
      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
        <Button
          variant="secondary"
          disabled={stepIndex === 0}
          onClick={() => goToStep(stepIndex - 1)}
          aria-keyshortcuts="Alt+ArrowLeft"
        >
          Previous step
        </Button>
        {/* Below 900 px Next step and Finish live in the sticky bar only (review pass: two
            identical primary buttons showed at once). */}
        {isLast ? (
          <Button
            ref={nextRef}
            disabled={!allPassed}
            onClick={() => void finish()}
            className="max-[899px]:hidden"
            data-testid="finish"
          >
            {finishLabel}
          </Button>
        ) : (
          <Button
            ref={nextRef}
            variant={canNext ? "primary" : "secondary"}
            disabled={!canNext}
            onClick={() => goToStep(stepIndex + 1)}
            aria-keyshortcuts="Alt+ArrowRight"
            className="max-[899px]:hidden"
            data-testid="next-step"
          >
            Next step
          </Button>
        )}
        {!passed ? (
          <p className="text-sm text-muted">Pass every task to unlock the next step.</p>
        ) : null}
      </div>
    </div>
  );

  const practice = step.kind === "practice";
  const canCompare = passed || revealedStep;
  const editor = (
    <div className="flex h-full min-h-[24rem] flex-col gap-2 p-4" data-testid="editor-pane">
      <div className="flex flex-wrap items-center gap-2">
        {paths.length > 1 ? (
          <div role="group" aria-label="Files" className="flex flex-wrap gap-1">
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
        ) : (
          <p className="font-mono text-sm text-muted">{active}</p>
        )}
        {/* One row at every width (review pass): the less frequent actions sit in a menu. */}
        <div className="ml-auto flex shrink-0 gap-1">
          <Button size="sm" variant="ghost" onClick={() => void format()} disabled={!saved.ready}>
            Format
          </Button>
          {practice ? (
            <DropdownMenu.Root>
              <DropdownMenu.Trigger
                className={buttonClasses("ghost", "sm")}
                aria-label="More actions"
                data-testid="editor-more"
              >
                More
                <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden fill="none">
                  <path
                    d="M6 9l6 6 6-6"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="end"
                  sideOffset={4}
                  className="z-50 min-w-52 rounded-card border border-border bg-surface p-1 text-foreground shadow-lg"
                >
                  <DropdownMenu.Item
                    className={`${MENU_ITEM_CLASSES} ${MENU_ITEM_HIGHLIGHT}`}
                    onSelect={() => setConfirmReset(true)}
                  >
                    Reset step
                  </DropdownMenu.Item>
                  <DropdownMenu.Item
                    className={`${MENU_ITEM_CLASSES} ${MENU_ITEM_HIGHLIGHT}`}
                    disabled={!canCompare}
                    onSelect={() => setCompareOpen(true)}
                  >
                    <span>
                      Compare with solution
                      {canCompare ? null : (
                        <span className="block text-xs text-muted">
                          Pass the step or reveal its solution first
                        </span>
                      )}
                    </span>
                  </DropdownMenu.Item>
                  {!canCompare ? (
                    <DropdownMenu.Item
                      className={`${MENU_ITEM_CLASSES} ${MENU_ITEM_HIGHLIGHT}`}
                      onSelect={() => setConfirmReveal(true)}
                    >
                      Reveal the solution
                    </DropdownMenu.Item>
                  ) : null}
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          ) : null}
        </div>
      </div>
      <div className="min-h-0 flex-1">
        {saved.ready ? (
          <LazyCodeEditor
            files={saved.files}
            activeFile={active}
            label={`Project code, ${active}`}
            onChange={onChange}
            onRun={run}
            onCheck={() => void doCheck()}
            readOnlyLines={readOnlyLines}
            errorLine={errorLine}
            handleRef={handle}
            testHook
          />
        ) : (
          <EditorSkeleton />
        )}
      </div>
    </div>
  );

  const latest = currentTask ? checks[currentTask.id] : undefined;
  const result = (
    <div className="flex h-full min-h-[24rem] flex-col gap-2 p-4" data-testid="result-pane">
      <Tabs value={resultTab} onValueChange={setResultTab} className="flex min-h-0 flex-1 flex-col">
        <div className="flex items-center gap-2">
          <TabsList aria-label="Result" className="min-w-0 flex-1">
            {project.mode !== "console" ? <TabsTrigger value="preview">Preview</TabsTrigger> : null}
            <TabsTrigger value="console">
              Console
              {preview.state.errors.length > 0 ? (
                <span className="text-error">
                  ●<span className="sr-only"> has errors</span>
                </span>
              ) : null}
            </TabsTrigger>
            <TabsTrigger value="tests">Tests</TabsTrigger>
          </TabsList>
          <Button
            size="sm"
            variant="secondary"
            onClick={run}
            aria-keyshortcuts="Control+Enter"
            className="shrink-0"
          >
            Run
          </Button>
        </div>
        {project.mode !== "console" ? (
          <TabsContent
            value="preview"
            forceMount
            className={`mt-3 data-[state=inactive]:hidden ${project.mode === "dom" ? "flex flex-1 flex-col" : ""}`}
          >
            {/* A page fills the pane (review pass: a square cut the page off above empty space);
                the canvas keeps its 400 x 400 stage. Replay sits with the drawing it replays. */}
            <Preview
              runner={preview}
              mode={project.mode}
              emptyText="Your result appears here."
              size={project.mode === "dom" ? "fill" : "square"}
              className={project.mode === "dom" ? "flex-1" : ""}
              actions={
                project.mode === "canvas" ? (
                  preview.state.status === "done" ? (
                    <Button size="sm" variant="ghost" onClick={() => preview.replay()}>
                      Replay
                    </Button>
                  ) : null
                ) : undefined
              }
            />
          </TabsContent>
        ) : null}
        <TabsContent value="console" className="mt-3">
          <FrameLinksContext value={frameLinks}>
            <ConsolePanel
              entries={preview.state.console}
              errors={preview.state.errors}
              files={saved.files}
              status={preview.state.status}
              truncated={preview.state.result?.truncated}
            />
          </FrameLinksContext>
        </TabsContent>
        <TabsContent value="tests" className="mt-3" data-testid="tests-tab">
          {step.tasks.length === 0 ? (
            <p className="text-sm text-muted">This step has no tasks to check.</p>
          ) : (
            <ul className="space-y-4">
              {step.tasks.map((task) => {
                const state = checks[task.id];
                return (
                  <li key={task.id}>
                    <p className="flex items-start gap-2 font-medium">
                      {/* The icon slot is kept for a task not passed yet, so headings line up. */}
                      {taskDone(task.id) ? (
                        <PassMark />
                      ) : (
                        <span aria-hidden className="w-[18px] shrink-0" />
                      )}
                      <span>{renderInline(task.text)}</span>
                    </p>
                    {state?.result ? (
                      <CheckList result={state.result} />
                    ) : (
                      <p className="mt-1 text-sm text-muted">
                        {taskDone(task.id)
                          ? "Passed earlier."
                          : "Not checked yet. Press Check to run its checks."}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {latest?.status === "checking" ? (
            <p className="mt-2 text-sm text-muted">Checking…</p>
          ) : null}
        </TabsContent>
      </Tabs>
    </div>
  );

  const checking = taskState?.status === "checking";
  // Below 900 px (review pass): the check shows it is busy, its verdict shows here while the
  // Instructions tab is hidden, the last step finishes from here, and on a step with its own
  // example the big Run says whose code it runs.
  const stickyAction = (
    <div className="border-t border-border bg-background p-2">
      <div role="status" aria-live="polite" data-testid="sticky-verdict">
        {lastCheck && tab !== "instructions" ? (
          <div className="mb-2 flex items-start gap-2 px-1 text-sm">
            {lastCheck.pass ? <PassMark className="hoist-pass" /> : <FailMark />}
            <p
              className={`line-clamp-2 min-w-0 flex-1 ${lastCheck.pass ? "font-medium text-success-text" : ""}`}
            >
              {lastCheck.pass ? lastCheck.text : <>Not yet: {renderInline(lastCheck.text)}</>}
            </p>
            {lastCheck.pass ? null : (
              <Button
                size="sm"
                variant="ghost"
                className="-my-2 shrink-0"
                onClick={() => setTab("instructions")}
              >
                Details
              </Button>
            )}
          </div>
        ) : null}
      </div>
      <div className="flex items-center gap-2">
        {currentTask && !passed ? (
          <Button
            className={`flex-1 ${checking ? "opacity-60" : ""}`}
            onClick={() => void doCheck()}
            // Not `disabled`: the button keeps keyboard focus; doCheck ignores a second press.
            aria-disabled={checking || undefined}
            aria-busy={checking || undefined}
            data-testid="sticky-check"
          >
            {checking ? "Checking…" : "Check"}
          </Button>
        ) : (
          <Button
            className="flex-1"
            variant={canNext || (isLast && allPassed) ? "secondary" : "primary"}
            onClick={() => {
              run();
              setTab("result");
            }}
            data-testid="sticky-run"
          >
            {step.example ? "Run my code" : "Run"}
          </Button>
        )}
        {isLast ? (
          <Button
            ref={stickyNextRef}
            variant={allPassed ? "primary" : "secondary"}
            disabled={!allPassed}
            onClick={() => void finish()}
            data-testid="sticky-finish"
          >
            {finishLabel}
          </Button>
        ) : (
          <Button
            ref={stickyNextRef}
            variant={canNext && (!currentTask || passed) ? "primary" : "secondary"}
            disabled={!canNext}
            onClick={() => goToStep(stepIndex + 1)}
            aria-keyshortcuts="Alt+ArrowRight"
          >
            Next step
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <div
      className="flex h-[calc(100dvh-4rem)] min-h-[32rem] flex-col"
      data-testid="workspace"
      data-step={step.id}
      data-ready={saved.ready ? "true" : "false"}
    >
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2">
        <Button
          size="sm"
          variant="secondary"
          onClick={() => setDrawerOpen(true)}
          aria-haspopup="dialog"
          data-testid="open-steps"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            aria-hidden
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
          Steps
        </Button>
        <h1 className="min-w-0 flex-1 truncate font-heading text-lg font-bold">
          {project.title}
          {/* A full phrase: the accessible name gets a space before this hidden span. */}
          <span className="sr-only">
            Step {stepIndex + 1} of {steps.length}: {step.title}
          </span>
        </h1>
        <p
          className="font-mono text-sm text-muted"
          aria-label={`${projectXp} XP earned in this project`}
        >
          {projectXp} XP
        </p>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setShortcutsOpen(true)}
          aria-label="Keyboard shortcuts"
          aria-keyshortcuts="?"
        >
          ?
        </Button>
      </div>
      <PaneLayout
        className="min-h-0 flex-1"
        tabsLabel="Workspace"
        activeTab={tab}
        onTabChange={setTab}
        resizable
        storageKey="hoist-pane-sizes:workspace"
        defaultSizes={[32, 38, 30]}
        minSize={18}
        panes={[
          { id: "instructions", label: "Instructions", content: instructions },
          { id: "code", label: "Code", content: editor },
          { id: "result", label: "Result", content: result },
        ]}
        // Always rendered (PaneLayout hides it from 900 px), so it is in the server HTML.
        footer={stickyAction}
      />

      <Dialog
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        title="Steps"
        variant="sheet"
        onCloseAutoFocus={(event) => {
          if (!jumped.current) return;
          jumped.current = false;
          event.preventDefault();
          headingRef.current?.focus();
        }}
      >
        <ol className="space-y-1" data-testid="step-drawer">
          {steps.map((s, i) => {
            const done = s.tasks.length > 0 && stepPassed(s);
            const locked = i > furthest;
            return (
              <li key={s.id}>
                <button
                  type="button"
                  disabled={locked}
                  aria-current={i === stepIndex ? "step" : undefined}
                  aria-label={`${i + 1}. ${s.title}${i === stepIndex ? ", current step" : ""}${done ? ", done" : ""}${locked ? ", locked" : ""}`}
                  onClick={() => {
                    jumped.current = true;
                    setDrawerOpen(false);
                    goToStep(i);
                  }}
                  className={`flex w-full items-center gap-3 rounded-control px-2 py-2 text-left text-sm hover:bg-background disabled:cursor-not-allowed disabled:opacity-50 ${i === stepIndex ? "bg-background font-medium" : ""}`}
                >
                  <span className="w-6 shrink-0 text-right text-muted">{i + 1}.</span>
                  <span className="flex-1">{s.title}</span>
                  {done ? <PassMark /> : null}
                </button>
              </li>
            );
          })}
        </ol>
        <p className="mt-4 text-sm text-muted">Your code saves on this device as you type.</p>
        <Link href={track.href} className={`${buttonClasses("ghost", "sm")} mt-2`}>
          Back to {track.title}
        </Link>
      </Dialog>

      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />

      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title="Reset this step?"
        description="Your files go back to how they were at the start of this step. You can undo it in the editor."
        confirmLabel="Reset step"
        onConfirm={resetStep}
      />
      <ConfirmDialog
        open={confirmReveal}
        onOpenChange={setConfirmReveal}
        title="Reveal the solution?"
        description="You will see this step's solution next to your code. The tasks you have not passed yet will earn half the XP."
        confirmLabel="Reveal the solution"
        onConfirm={() => void revealSolution()}
      />
      <Dialog
        open={compareOpen}
        onOpenChange={setCompareOpen}
        title={`Compare ${active} with the solution`}
        wide
      >
        {compareOpen ? (
          <div className="space-y-3">
            <DiffView
              path={active}
              mine={saved.files[active] ?? ""}
              solution={step.filesAfter[active] ?? ""}
              fontSize={settings.editorFontSize}
            />
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="secondary"
                onClick={() => {
                  handle.current?.setDoc(active, step.filesAfter[active] ?? "");
                  setCompareOpen(false);
                  say("Your file now matches the solution. Undo (Ctrl+Z) brings yours back.");
                }}
              >
                Use the solution code
              </Button>
              <Button onClick={() => setCompareOpen(false)}>Close</Button>
            </div>
          </div>
        ) : null}
      </Dialog>
    </div>
  );
}
