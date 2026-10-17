"use client";

/**
 * The step-through visualizer (SPEC 5.11): runs the files once with tracing, then replays the
 * recording with the current line highlighted, variables by scope, the call stack, console
 * output so far, the memory view and (for async code) the event loop.
 *
 *   <Visualizer files={{ "main.js": code }} mode="console" />
 *
 * Keyboard (anywhere in the visualizer except inside the code): Left / Right step, Space plays
 * or pauses, Home / End jump to the first or last step. The current step is announced in a
 * polite live region (at most every few seconds while playing).
 */
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useReducer,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { ErrorCard } from "@/components/workspace/ErrorCard";
import { DEFAULT_ENTRY } from "@/lib/content/constants";
import type { Files, RunMode } from "@/lib/content/schemas";
import { LazyCodeEditor } from "@/lib/editor/LazyCodeEditor";
import type { RunResult } from "@/lib/runner/types";
import { useReducedMotion } from "@/lib/settings/use-settings";
import {
  announceStep,
  describeStep,
  hasEventLoop,
  heapObjectAt,
  indexRecording,
  type HeapLookup,
} from "@/lib/tracer/replay";
import { MAX_TRACE_STEPS, type TraceRecording } from "@/lib/tracer/types";
import { CallStackPanel } from "./CallStackPanel";
import { TraceConsolePanel } from "./ConsolePanel";
import { Controls } from "./Controls";
import { EventLoopView } from "./EventLoopView";
import { MemoryView } from "./MemoryView";
import { initialPlayer, playerReducer, stepInterval } from "./player";
import { useTraceRun } from "./useTraceRun";
import { VariablesPanel } from "./VariablesPanel";

export interface VisualizerProps {
  files: Files;
  mode: RunMode;
  /** File executed first; defaults to the mode's entry (main.js / index.html). */
  entry?: string;
  /** 0-based step to open at. */
  initialStep?: number;
  /** Start playing once recorded (never under reduced motion). */
  autoPlay?: boolean;
  /** Code, variables and controls only (landing page demo). */
  compact?: boolean;
  /** Height of the code view. */
  codeHeight?: string;
  /**
   * Keep the playback controls pinned to the top of the scrolling container (the dialog), so
   * the learner can step while watching panes further down.
   */
  stickyControls?: boolean;
}

/** The code view's height unless the caller sets one. */
const CODE_HEIGHT = "18rem";

const STYLES = `
@keyframes hoist-trace-flash {
  from { background-color: color-mix(in srgb, var(--hoist-accent) 55%, transparent); }
}
.hoist-trace-flash { animation: hoist-trace-flash var(--hoist-duration-base) ease-out; }
@keyframes hoist-trace-pulse { 0% { opacity: 0.45; } 100% { opacity: 1; } }
.hoist-trace-pulse { animation: hoist-trace-pulse var(--hoist-duration-base) ease-out; }
@media (prefers-reduced-motion: reduce) {
  .hoist-trace-flash, .hoist-trace-pulse { animation: none; }
}
:root[data-reduced-motion="on"] .hoist-trace-flash,
:root[data-reduced-motion="on"] .hoist-trace-pulse { animation: none; }
.hoist-scrubber { appearance: none; -webkit-appearance: none; background: transparent; height: 1.5rem; cursor: pointer; }
.hoist-scrubber:disabled { cursor: default; opacity: 0.6; }
.hoist-scrubber::-webkit-slider-runnable-track {
  height: 6px; border-radius: var(--hoist-radius-pill);
  background: linear-gradient(to right, var(--hoist-accent) var(--fill, 0%), var(--hoist-border) var(--fill, 0%));
}
.hoist-scrubber::-moz-range-track { height: 6px; border-radius: var(--hoist-radius-pill); background: var(--hoist-border); }
.hoist-scrubber::-moz-range-progress { height: 6px; border-radius: var(--hoist-radius-pill); background: var(--hoist-accent); }
.hoist-scrubber::-webkit-slider-thumb {
  -webkit-appearance: none; appearance: none; width: 18px; height: 18px; margin-top: -6px;
  border-radius: 50%; background: var(--hoist-accent); border: 2px solid var(--hoist-surface);
  box-shadow: 0 0 0 1px var(--hoist-control-border);
}
.hoist-scrubber::-moz-range-thumb {
  width: 14px; height: 14px; border-radius: 50%; background: var(--hoist-accent);
  border: 2px solid var(--hoist-surface); box-shadow: 0 0 0 1px var(--hoist-control-border);
}
`;

/** Grey stand-in for a control that is not there yet (SPEC 8 "Loading states"). */
const SHAPE = "animate-pulse rounded-control bg-border";

/**
 * The visualizer's shape while it records (follow-up pass): the controls and slider, the step
 * line (which says what is happening), the code view at its height and the Variables panel, as
 * in the replay and the landing demo's placeholder. It used to be a bar and a 12rem block, so
 * the replay that followed was taller and its code view sat lower than the placeholder's.
 */
function Recording({
  compact,
  codeHeight,
  stickyControls,
}: {
  compact: boolean;
  codeHeight: string;
  stickyControls: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-3" aria-busy="true" data-testid="visualizer-loading">
      <div
        aria-hidden
        className={`flex flex-col gap-2 ${stickyControls ? "border-b border-border pt-1 pb-3" : ""}`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <div className={`${SHAPE} h-10 w-10`} />
          <div className={`${SHAPE} h-9 w-24`} />
          <div className={`${SHAPE} h-10 w-10`} />
          <div className={`${SHAPE} ml-auto h-9 w-28`} />
        </div>
        <div className="flex h-6 items-center">
          <div className={`${SHAPE} h-1.5 flex-1`} />
        </div>
      </div>
      <p role="status" className="min-h-6 text-sm text-muted">
        Recording your program step by step…
      </p>
      <div
        aria-hidden
        className={
          compact
            ? "grid min-w-0 gap-3 md:grid-cols-2"
            : "grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]"
        }
      >
        <div
          className="rounded-control border border-border bg-surface"
          style={{ height: codeHeight }}
        />
        <div className="space-y-2">
          <div className={`${SHAPE} h-6 w-24`} />
          <div className="h-[4.5rem] rounded-card border border-border bg-surface p-2">
            <div className={`${SHAPE} h-3 w-28`} />
          </div>
        </div>
      </div>
    </div>
  );
}

export function Visualizer(props: VisualizerProps) {
  const { files, mode, entry } = props;
  const run = useTraceRun(files, mode, entry);
  return (
    <div className="min-w-0 outline-none" data-testid="visualizer-root" tabIndex={-1}>
      <style href="hoist-visualizer" precedence="medium">
        {STYLES}
      </style>
      {run.status === "running" ? (
        <Recording
          compact={props.compact ?? false}
          codeHeight={props.codeHeight ?? CODE_HEIGHT}
          stickyControls={props.stickyControls ?? false}
        />
      ) : run.status === "failed" ? (
        <p role="status" className="text-sm" data-testid="visualizer-failed">
          The visualizer could not run this code: {run.message}
        </p>
      ) : (
        <Loaded {...props} result={run.result} />
      )}
    </div>
  );
}

function Loaded(props: VisualizerProps & { result: RunResult }) {
  const { result, files } = props;
  const recording = result.trace;
  if (!recording || recording.steps.length === 0) {
    const error = result.errors[0];
    return (
      <div className="space-y-2" data-testid="visualizer-empty">
        <p className="text-sm">
          {error
            ? "Your code stopped before its first step, so there is nothing to replay. Fix the error and try again."
            : "This code has no statements to step through."}
        </p>
        {error ? <ErrorCard error={error} files={files} /> : null}
      </div>
    );
  }
  return <Replay {...props} recording={recording} />;
}

function Replay({
  files,
  mode,
  entry,
  initialStep = 0,
  autoPlay = false,
  compact = false,
  codeHeight = CODE_HEIGHT,
  stickyControls = false,
  result,
  recording,
}: VisualizerProps & { result: RunResult; recording: TraceRecording }) {
  const reduced = useReducedMotion();
  const keysId = useId();
  const total = recording.steps.length;
  const [state, dispatch] = useReducer(playerReducer, undefined, () => ({
    ...initialPlayer(total, initialStep),
    playing: autoPlay && !reduced && total > 1,
  }));
  const index = useMemo(() => indexRecording(recording), [recording]);
  const step = recording.steps[state.step]!;
  const lookup = useCallback<HeapLookup>((id) => heapObjectAt(index, id, step.step), [index, step]);
  const async = useMemo(() => hasEventLoop(recording), [recording]);
  const mainFile = entry ?? DEFAULT_ENTRY[mode];
  const file = files[step.file] !== undefined ? step.file : mainFile;

  // Focus moved to the visualizer while it was recording: hand it to the loaded player.
  const group = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = group.current;
    const root = el?.closest("[data-testid=visualizer-root]");
    if (el && root && document.activeElement === root) el.focus();
  }, []);

  // Playback.
  useEffect(() => {
    if (!state.playing) return;
    const timer = setTimeout(() => dispatch({ type: "tick" }), stepInterval(state.speed));
    return () => clearTimeout(timer);
  }, [state.playing, state.step, state.speed]);

  // Announce the step politely: soon after a manual move, at most every few seconds in play.
  const [announcement, setAnnouncement] = useState("");
  const lastAnnounced = useRef(0);
  useEffect(() => {
    const text = announceStep(step, total, lookup);
    const wait = state.playing ? Math.max(0, 3000 - (Date.now() - lastAnnounced.current)) : 300;
    const timer = setTimeout(() => {
      lastAnnounced.current = Date.now();
      setAnnouncement(text);
    }, wait);
    return () => clearTimeout(timer);
  }, [step, total, lookup, state.playing]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.target as HTMLElement;
    if (target.closest(".cm-editor")) return;
    const tag = target.tagName;
    const isRange = tag === "INPUT" && (target as HTMLInputElement).type === "range";
    if (tag === "SELECT" || tag === "TEXTAREA" || (tag === "INPUT" && !isRange)) return;
    // Tabs and the scrubber use the arrow keys themselves.
    const ownsArrows = isRange || target.getAttribute("role") === "tab";
    const isButton = tag === "BUTTON" || tag === "A";
    let action: Parameters<typeof dispatch>[0] | null = null;
    if (event.key === "ArrowRight" && !ownsArrows) action = { type: "next" };
    else if (event.key === "ArrowLeft" && !ownsArrows) action = { type: "prev" };
    else if (event.key === "Home" && !ownsArrows) action = { type: "first" };
    else if (event.key === "End" && !ownsArrows) action = { type: "last" };
    else if (event.key === " " && !isButton) action = { type: "toggle" };
    if (!action) return;
    event.preventDefault();
    dispatch(action);
  };

  const lineOf = (i: number) => {
    const s = recording.steps[i];
    if (!s) return "";
    return s.event === "idle" ? "call stack empty" : `line ${s.line}`;
  };
  const highlight =
    step.event === "idle"
      ? null
      : {
          file,
          line: step.line,
          message: step.event === "throw" ? (step.error?.message ?? "Error") : "Current line",
          kind: step.event === "throw" ? ("error" as const) : ("trace" as const),
        };

  return (
    <div
      ref={group}
      className="flex min-w-0 flex-col gap-3 outline-none"
      role="group"
      aria-label="Step-through visualizer"
      aria-describedby={keysId}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      data-testid="visualizer"
      data-step={state.step}
      data-total={total}
    >
      <p id={keysId} className="sr-only">
        Left and Right arrow keys step back and forward, Space plays or pauses, Home and End go to
        the first and last step.
      </p>
      <div
        className={
          stickyControls ? "sticky top-0 z-10 border-b border-border bg-surface pt-1 pb-3" : ""
        }
        data-sticky={stickyControls ? "true" : undefined}
      >
        <Controls state={state} dispatch={dispatch} lineOf={lineOf} compact={compact} />
      </div>
      <p className="min-h-6 text-sm font-medium" data-testid="trace-step-description">
        {describeStep(step, lookup)}
      </p>
      {recording.capped ? (
        <p
          className="rounded-card border border-border bg-surface p-2 text-sm"
          data-testid="trace-capped"
        >
          Recording stopped after {MAX_TRACE_STEPS.toLocaleString("en-US")} steps, so only the
          beginning can be replayed. The program itself ran to the end. Try a smaller input to see
          every step.
        </p>
      ) : null}
      <div
        className={
          compact
            ? "grid min-w-0 gap-3 md:grid-cols-2"
            : "grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]"
        }
      >
        <div className="flex min-w-0 flex-col gap-3">
          {Object.keys(files).length > 1 ? (
            <p className="text-xs text-muted" data-testid="trace-file">
              {file}
            </p>
          ) : null}
          <LazyCodeEditor
            files={files}
            activeFile={file}
            label={`Code being stepped through, ${file}`}
            readOnly
            errorLine={highlight}
            height={codeHeight}
          />
          {compact ? null : <TraceConsolePanel entries={result.console} step={step} />}
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <div className={compact ? "" : "grid min-w-0 gap-4 sm:grid-cols-2"}>
            <VariablesPanel
              step={step}
              lookup={lookup}
              reducedMotion={reduced}
              finished={state.step === total - 1}
            />
            {compact ? null : <CallStackPanel step={step} />}
          </div>
          {compact ? null : !async ? (
            // One view only: a plain heading (like Variables and Call stack), not a one-tab bar.
            <MemoryView step={step} lookup={lookup} reducedMotion={reduced} />
          ) : (
            <Tabs defaultValue="loop" className="min-w-0">
              <TabsList aria-label="More views">
                <TabsTrigger value="memory">Memory</TabsTrigger>
                <TabsTrigger value="loop">Event loop</TabsTrigger>
              </TabsList>
              <TabsContent value="memory" className="pt-3">
                <MemoryView step={step} lookup={lookup} reducedMotion={reduced} hideHeading />
              </TabsContent>
              <TabsContent value="loop" className="pt-3">
                <EventLoopView index={index} step={step} hideHeading />
              </TabsContent>
            </Tabs>
          )}
        </div>
      </div>
      <p className="sr-only" aria-live="polite" data-testid="trace-live">
        {announcement}
      </p>
    </div>
  );
}
