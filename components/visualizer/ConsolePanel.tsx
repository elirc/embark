"use client";

import { useId } from "react";
import { formatConsoleEntry } from "@/lib/runner/format";
import type { ConsoleEntry } from "@/lib/runner/types";
import type { TraceStep } from "@/lib/tracer/types";

/**
 * Console output printed before the current step (SPEC 5.11 "console output so far"). At the
 * error step the error is shown too; it is the only red on the screen, because it is real.
 */
export function TraceConsolePanel({
  entries,
  step,
}: {
  entries: readonly ConsoleEntry[];
  step: TraceStep | undefined;
}) {
  const titleId = useId();
  const shown = step ? entries.slice(0, step.console) : [];
  return (
    <section aria-labelledby={titleId} className="min-w-0" data-testid="trace-console">
      <h3 id={titleId} className="mb-2 font-heading text-base font-bold">
        Console
      </h3>
      <div className="min-h-12 rounded-card border border-border bg-surface p-2 font-mono text-code">
        {shown.length === 0 && !step?.error ? (
          <p className="font-sans text-sm text-muted">Nothing printed yet.</p>
        ) : (
          <ol className="space-y-0.5">
            {shown.map((entry, i) => (
              <li
                key={i}
                className={`break-words whitespace-pre-wrap ${
                  entry.level === "error"
                    ? "text-error"
                    : entry.level === "warn"
                      ? "text-accent-text"
                      : ""
                }`}
                data-testid="trace-console-line"
              >
                {formatConsoleEntry(entry)}
              </li>
            ))}
          </ol>
        )}
        {step?.error ? (
          <p className="mt-1 break-words text-error" data-testid="trace-error">
            {step.error.name}: {step.error.message}
          </p>
        ) : null}
      </div>
    </section>
  );
}
