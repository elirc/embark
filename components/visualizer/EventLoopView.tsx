"use client";

import { useId, useMemo, type ReactNode } from "react";
import { loopStateAt, type LoopLogEntry, type ReplayIndex } from "@/lib/tracer/replay";
import type { LoopTask, TraceStep } from "@/lib/tracer/types";

function TaskItem({ task, note, testId }: { task: LoopTask; note?: string; testId: string }) {
  return (
    <li
      className="rounded-card border border-border bg-surface px-2 py-1 text-sm"
      data-testid={testId}
      data-kind={task.kind}
    >
      <span className="font-mono text-code">{task.label}</span>
      {task.line ? <span className="ml-1 text-xs text-muted">line {task.line}</span> : null}
      {note ? <span className="block text-xs text-muted">{note}</span> : null}
    </li>
  );
}

function Column({
  title,
  testId,
  empty,
  children,
  count,
}: {
  title: string;
  testId: string;
  empty: string;
  children: ReactNode;
  count: number;
}) {
  return (
    <section
      className="min-w-0 rounded-card border border-border bg-background p-2"
      data-testid={testId}
    >
      <h4 className="mb-1 text-xs font-semibold text-muted">
        {title} <span className="sr-only">({count} items)</span>
      </h4>
      {count === 0 ? (
        <p className="text-sm text-muted">{empty}</p>
      ) : (
        <ol className="space-y-1">{children}</ol>
      )}
    </section>
  );
}

/**
 * Log entries are sentences: "the script (...) is ready to run." starts with a capital. Entries
 * that start with code ("await (line 3) ...", "setTimeout ...") keep the code's own case.
 */
export const sentence = (text: string) => text.replace(/^the /, "The ");

/**
 * The event loop at the current step (SPEC 5.11): the call stack, the microtask queue (with the
 * callbacks still waiting for their promises), the task queue (timers, in the order they are
 * due), and a log that explains each move.
 */
export function EventLoopView({
  index,
  step,
  hideHeading = false,
}: {
  index: ReplayIndex;
  step: TraceStep | undefined;
  /** The heading is still read by screen readers (a tab already shows the name). */
  hideHeading?: boolean;
}) {
  const titleId = useId();
  const current = step?.step ?? 0;
  const state = useMemo(() => loopStateAt(index, current), [index, current]);
  const frames = step ? [...step.callStack].reverse() : [];
  const recent: LoopLogEntry[] = state.log.slice(-8);
  return (
    <section aria-labelledby={titleId} className="min-w-0" data-testid="event-loop-view">
      <h3
        id={titleId}
        className={hideHeading ? "sr-only" : "mb-2 font-heading text-base font-bold"}
      >
        Event loop
      </h3>
      <p className="mb-2 text-sm text-muted" data-testid="loop-running">
        {state.running ? (
          <>
            Running: <span className="font-mono text-foreground">{state.running.label}</span>
          </>
        ) : (
          "The call stack is empty."
        )}
      </p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <Column title="Call stack" testId="loop-callstack" empty="Empty" count={frames.length}>
          {frames.map((f) => (
            <li
              key={f.id}
              className="rounded-card border border-border bg-surface px-2 py-1 font-mono text-code"
              data-testid="loop-frame"
            >
              {f.kind === "module" ? `${f.fn} (top level)` : `${f.fn}()`}
            </li>
          ))}
        </Column>
        <Column
          title="Microtask queue"
          testId="loop-microtasks"
          empty="Empty"
          count={state.microtasks.length + state.waiting.length}
        >
          {state.microtasks.map((t) => (
            <TaskItem key={t.id} task={t} testId="loop-microtask" />
          ))}
          {state.waiting.map((t) => (
            <TaskItem key={t.id} task={t} note="waiting for its promise" testId="loop-waiting" />
          ))}
        </Column>
        <Column title="Task queue" testId="loop-tasks" empty="Empty" count={state.tasks.length}>
          {state.tasks.map(({ task, ready }) => (
            <TaskItem
              key={task.id}
              task={task}
              note={ready ? "ready" : `timer: ${task.delay ?? 0} ms`}
              testId="loop-task"
            />
          ))}
        </Column>
      </div>
      <h4 className="mt-3 mb-1 text-xs font-semibold text-muted">What happened</h4>
      {recent.length === 0 ? (
        <p className="text-sm text-muted">Nothing yet.</p>
      ) : (
        <ol
          className="space-y-1 text-sm"
          data-testid="loop-log"
          start={state.log.length - recent.length + 1}
        >
          {recent.map((entry, i) => (
            <li
              key={entry.seq}
              className={i === recent.length - 1 ? "font-medium text-foreground" : "text-muted"}
              data-testid="loop-log-entry"
              data-kind={entry.kind}
            >
              {sentence(entry.text)}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
