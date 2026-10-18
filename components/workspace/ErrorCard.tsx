"use client";

import { createContext, useContext, useState, type RefObject } from "react";
import { useExplainer } from "@/lib/checker/explain-client";
import type { Files } from "@/lib/content/schemas";
import type { CodeEditorHandle } from "@/lib/editor/CodeEditor";
import { renderInline } from "@/lib/mdx/inline";
import { traceFrames, type TraceFrame } from "@/lib/runner/format";
import type { RuntimeError } from "@/lib/runner/types";

/**
 * A runtime or syntax error: the original message, then the plain-language explanation, the
 * likely cause and what to try (SPEC 5.8). Red marks it as a real error; nothing else is red.
 *
 * Milestone 12: below the top frame's place, a collapsed "Show full trace" disclosure lists
 * every frame of the mapped `RuntimeError.stack` (learner files only), newest call first.
 * Follow-up: inside a host that provides `FrameLinksContext` (`useEditorFrameLinks`: the code
 * exercise, the project workspace, the playground, the challenge solver, the landing demo once
 * its real editor is there), each frame in a file the editor can show is a button ("Go to
 * main.js line 4") that opens that file, moves the cursor to the line and focuses the editor.
 * Elsewhere (the visualizer) frames stay plain text.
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
      {frames.length > 0 ? <FullTrace frames={frames} files={files} /> : null}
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

/** What an error card needs to turn a stack frame into a link to its line in the editor. */
export interface FrameLinks {
  /** True when the editor can show `file` (one of its tabs). */
  has(file: string): boolean;
  /** Open `file`, place the cursor at `line` (and `column`), scroll to it and focus the editor. */
  reveal(file: string, line: number, column?: number): void;
}

/** Provided by hosts with an editor; without it, frames are plain text. */
export const FrameLinksContext = createContext<FrameLinks | null>(null);

/**
 * Frame links for a host's editor: `select` makes `file` the host's active tab (and shows the
 * editor's pane on narrow screens); the next frame, after React has committed that, the editor
 * moves to the line through `CodeEditorHandle.revealLine`. A hook only so the editor's ref may be
 * handed to it during render; it reads the ref in the click handler.
 */
export function useEditorFrameLinks(
  handle: RefObject<CodeEditorHandle | null>,
  paths: readonly string[],
  select: (file: string) => void,
): FrameLinks {
  return {
    has: (file) => paths.includes(file),
    reveal(file, line, column) {
      if (!paths.includes(file)) return;
      select(file);
      requestAnimationFrame(() => handle.current?.revealLine(file, line, column));
    },
  };
}

/**
 * The accessible name of a frame's button. Learner-UI test pass: two frames on one line (a
 * callback and the function around it, `rows.map((r) => r.x.y)`) read as two identical buttons;
 * with `sameLine` (another linked frame has the same file and line) the name adds the column.
 */
export function frameLinkLabel(
  frame: Pick<TraceFrame, "file" | "line"> & { column?: number },
  sameLine = false,
): string {
  const base = `Go to ${frame.file} line ${frame.line}`;
  return sameLine && frame.column ? `${base}, column ${frame.column}` : base;
}

/** The whole mapped trace in a disclosure, closed until the learner opens it. */
export function FullTrace({
  frames,
  files,
}: {
  frames: readonly TraceFrame[];
  /** The run's files; frames in other files are never links. */
  files?: Files;
}) {
  const [open, setOpen] = useState(false);
  const links = useContext(FrameLinksContext);
  const linkable = (frame: TraceFrame) =>
    links !== null && (!files || frame.file in files) && links.has(frame.file);
  const count = `${frames.length} ${frames.length === 1 ? "frame" : "frames"}`;
  const label = (frame: TraceFrame) =>
    frameLinkLabel(
      frame,
      frames.some(
        (f) => f !== frame && f.file === frame.file && f.line === frame.line && linkable(f),
      ),
    );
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
            {linkable(frame) ? (
              <button
                type="button"
                className="min-h-6 cursor-pointer text-left break-words text-foreground underline underline-offset-2 hover:no-underline"
                aria-label={label(frame)}
                title={label(frame)}
                data-testid="error-trace-link"
                onClick={() => links!.reveal(frame.file, frame.line, frame.column)}
              >
                {frame.text}
              </button>
            ) : (
              frame.text
            )}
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
