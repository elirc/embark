"use client";

import { useExplainer } from "@/lib/checker/explain-client";
import type { Files } from "@/lib/content/schemas";
import { renderInline } from "@/lib/mdx/inline";
import { formatConsoleEntry } from "@/lib/runner/format";
import type { ConsoleEntry, RuntimeError } from "@/lib/runner/types";
import { ErrorCard } from "./ErrorCard";

const LEVEL_CLASS: Record<ConsoleEntry["level"], string> = {
  log: "text-foreground",
  info: "text-foreground",
  table: "text-foreground",
  warn: "text-accent-text",
  error: "text-error",
};

const LEVEL_LABEL: Partial<Record<ConsoleEntry["level"], string>> = {
  warn: "Warning: ",
  error: "Error: ",
};

/**
 * Console output and run errors. The output list is a polite live region (SPEC 5.18), so new
 * lines are announced without moving focus.
 *
 * Milestone 12: entries arrive with stack text already mapped by the sandbox, so
 * `console.log(err.stack)` prints `at fn (file.js:line:col)` frames rather than blob URLs, and
 * `console.trace()` prints its call site's frames below its arguments.
 */
export function ConsolePanel({
  entries,
  errors,
  files,
  status,
  truncated,
  label = "Console output",
  emptyText = "Nothing printed yet. Run your code to see its output here.",
}: {
  entries: readonly ConsoleEntry[];
  errors: readonly RuntimeError[];
  files: Files;
  status?: "idle" | "running" | "done";
  truncated?: boolean;
  label?: string;
  emptyText?: string;
}) {
  // Loaded on demand (milestone 12, performance; see lib/checker/explain-client.ts).
  const explainer = useExplainer(status === "done");
  const hints =
    explainer && status === "done" && errors.length === 0
      ? explainer.explainOutputHints(entries)
      : [];
  // Review pass: a program that threw before printing anything shows the error card at once;
  // an empty output box between the check feedback and the card was only noise.
  const onlyErrors = entries.length === 0 && errors.length > 0 && status !== "running";
  return (
    <div className="flex min-h-0 flex-col gap-2" data-testid="console-panel">
      <div
        role="log"
        aria-live="polite"
        aria-label={label}
        className={
          onlyErrors
            ? "text-sm text-muted"
            : "min-h-16 rounded-card border border-border bg-surface p-3 font-mono text-code"
        }
        data-testid="console-output"
      >
        {status === "running" && entries.length === 0 ? (
          // The same type as the other placeholders, so the box does not change font on Run.
          <p className="flex items-center gap-2 font-sans text-sm text-muted">
            <span
              aria-hidden
              className="inline-block size-3 shrink-0 animate-spin rounded-pill border-2 border-border border-t-muted"
            />
            Running…
          </p>
        ) : onlyErrors ? (
          <p>Nothing was printed before the error.</p>
        ) : entries.length === 0 ? (
          <p className="font-sans text-sm text-muted">
            {status === "done" ? "The program printed nothing." : emptyText}
          </p>
        ) : (
          <ol className="space-y-0.5">
            {entries.map((entry, i) => (
              <li key={i} className={`whitespace-pre-wrap break-words ${LEVEL_CLASS[entry.level]}`}>
                {LEVEL_LABEL[entry.level] ? (
                  <span className="sr-only">{LEVEL_LABEL[entry.level]}</span>
                ) : null}
                {formatConsoleEntry(entry)}
              </li>
            ))}
          </ol>
        )}
        {truncated ? (
          <p className="mt-2 font-sans text-sm text-muted">
            Output stopped after 1,000 lines so the page stays responsive.
          </p>
        ) : null}
      </div>
      {errors.length > 0 ? (
        <div className="space-y-2" aria-live="polite">
          {errors.slice(0, 3).map((error, i) => (
            // Keyed by the trace too, so a different error starts with its trace collapsed.
            <ErrorCard key={`${i}:${error.stack ?? error.message}`} error={error} files={files} />
          ))}
        </div>
      ) : null}
      {hints.length > 0 ? (
        <ul className="space-y-1 text-sm text-muted" aria-label="Possible mistakes">
          {hints.map((hint, i) => (
            <li key={i}>
              {renderInline(hint.hint)}
              {hint.line ? ` (line ${hint.line})` : ""}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
