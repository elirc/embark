"use client";

import { useState } from "react";
import { useExplainer } from "@/lib/checker/explain-client";
import type { Files } from "@/lib/content/schemas";
import { renderInline } from "@/lib/mdx/inline";
import { traceFrames, type TraceFrame } from "@/lib/runner/format";
import type { RuntimeError } from "@/lib/runner/types";

/**
 * A runtime or syntax error: the original message, then the plain-language explanation, the
 * likely cause and what to try (SPEC 5.8). Red marks it as a real error; nothing else is red.
 *
 * Milestone 12: below the top frame's place, a collapsed "Show full trace" disclosure lists
 * every frame of the mapped `RuntimeError.stack` (learner files only), newest call first.
 * Frames are plain text: the editor's error line is derived by each host from the error list
 * (`errorLineOf`), so selecting a frame would need every host to own that state.
 *
 * Milestone 12 (performance): the explainer is loaded on demand (lib/checker/explain-client.ts,
 * warmed with the runner); the error itself shows at once, the explanation once it has loaded.
 */
export function ErrorCard({ error, files }: { error: RuntimeError; files: Files }) {
  const help = useExplainer()?.explainError(error, files);
  const frames = traceFrames(error.stack);
  const where = error.line
    ? `${error.file ? `${error.file}, ` : ""}line ${error.line}${error.column ? `, column ${error.column}` : ""}`
    : null;
  return (
    <div
      className="rounded-card border border-error/60 bg-surface p-3 text-sm"
      data-testid="error-card"
      data-error-id={help?.id}
    >
      <p className="font-mono text-error">
        {error.name}: {error.message}
      </p>
      {where ? <p className="mt-1 text-muted">At {where}</p> : null}
      {frames.length > 0 ? <FullTrace frames={frames} /> : null}
      {help ? (
        <>
          <p className="mt-2 font-medium">{renderInline(help.title)}</p>
          <p className="mt-1">{renderInline(help.explanation)}</p>
          <p className="mt-1">
            <span className="font-medium">Likely cause: </span>
            {renderInline(help.likelyCause)}
          </p>
          <p className="mt-1">
            <span className="font-medium">Try this: </span>
            {renderInline(help.fixHint)}
          </p>
          {help.code ? (
            <pre className="mt-2 rounded-control border border-border bg-background px-2 py-1 text-code whitespace-pre-wrap">
              <code>{help.code}</code>
            </pre>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

/** The whole mapped trace in a disclosure, closed until the learner opens it. */
export function FullTrace({ frames }: { frames: readonly TraceFrame[] }) {
  const [open, setOpen] = useState(false);
  const count = `${frames.length} ${frames.length === 1 ? "frame" : "frames"}`;
  return (
    <details
      className="mt-1"
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
      data-testid="error-trace"
    >
      <summary
        className="min-h-6 w-fit cursor-pointer py-0.5 text-muted underline-offset-2 hover:underline"
        aria-expanded={open}
      >
        {open ? "Hide full trace" : "Show full trace"} ({count})
      </summary>
      <ol
        className="mt-1 space-y-0.5 rounded-control border border-border bg-background px-2 py-1 font-mono text-code"
        aria-label="Stack trace, newest call first"
        data-testid="error-trace-frames"
      >
        {frames.map((frame, i) => (
          <li key={i} className="break-words" data-file={frame.file} data-line={frame.line}>
            {frame.text}
          </li>
        ))}
      </ol>
    </details>
  );
}

/** The first error that points at a line in one of the files, for the editor highlight. */
export function errorLineOf(errors: readonly RuntimeError[], files: Files, fallbackFile: string) {
  for (const error of errors) {
    if (!error.line) continue;
    const file = error.file && error.file in files ? error.file : fallbackFile;
    return { file, line: error.line, message: `${error.name}: ${error.message}` };
  }
  return null;
}
