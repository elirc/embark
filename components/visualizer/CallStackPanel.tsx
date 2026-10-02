"use client";

import { useId } from "react";
import type { TraceStep } from "@/lib/tracer/types";

/**
 * The call stack as stacked frames, the running one on top (SPEC 5.11). Each frame says which
 * line it is on; callers are waiting on the line of their call.
 */
export function CallStackPanel({ step }: { step: TraceStep | undefined }) {
  const titleId = useId();
  const frames = step ? [...step.callStack].reverse() : [];
  return (
    <section aria-labelledby={titleId} className="min-w-0" data-testid="call-stack">
      <h3 id={titleId} className="mb-2 font-heading text-base font-bold">
        Call stack
      </h3>
      {frames.length === 0 ? (
        <p className="rounded-card border border-dashed border-border p-2 text-sm text-muted">
          Empty: nothing is running right now.
        </p>
      ) : (
        <ol className="space-y-1" aria-label={`${frames.length} frames, the running one first`}>
          {frames.map((frame, i) => (
            <li
              key={frame.id}
              className={`rounded-card border px-2 py-1.5 font-mono text-code ${
                i === 0
                  ? "border-accent bg-accent/15 shadow-[inset_3px_0_0_var(--hoist-accent)]"
                  : "border-border bg-surface"
              }`}
              data-testid="call-frame"
              data-fn={frame.fn}
            >
              <span className="font-semibold">
                {frame.kind === "module" ? `${frame.fn} (top level)` : `${frame.fn}()`}
              </span>
              <span className="ml-2 font-sans text-xs text-muted">
                {i === 0 ? "running" : "waiting"} on line {frame.line}
                {frame.callSite !== undefined ? `, called from line ${frame.callSite}` : ""}
              </span>
            </li>
          ))}
          {step?.omittedFrames ? (
            <li className="px-2 text-xs text-muted">
              … and {step.omittedFrames} more frames below
            </li>
          ) : null}
        </ol>
      )}
    </section>
  );
}
