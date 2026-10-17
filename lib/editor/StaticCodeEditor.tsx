/**
 * The code editor's first paint without CodeMirror (milestone 12, performance round 2).
 *
 * Server-rendered markup that looks like lib/editor/CodeEditor.tsx with its default settings
 * before anyone has touched it: the same box, line-number and error gutters, 14 px code font at
 * line height 1.6, the first line highlighted as the active line, the same syntax colours (the
 * Lezer parser and tags of lib/mdx/highlight.tsx), soft-wrapped lines and the "Escape then Tab"
 * note. The measurements copy CodeMirror's base theme (`.cm-line` padding 0 2px 0 6px, line
 * numbers padding 0 3px 0 5px with a 20 px minimum, `.cm-content` padding 8px 0) and Hoist's
 * theme (lib/editor/theme.ts, the 16 px error gutter).
 *
 * It is a focusable `textbox` with the editor's accessible name: the page that shows it swaps in
 * the real editor when the visitor reaches for it (components/landing/TryIt.tsx) and moves focus
 * there. Isomorphic, no hooks, so a server component can render it and pass it down.
 */
import type { ReactNode } from "react";
import { highlightLines } from "@/lib/mdx/highlight";
import type { CodeLanguage } from "@/lib/mdx/code-language";
import { EDITOR_NOTE_CLASSES } from "./EditorSkeleton";
import { leadingColumns } from "./indent";

/** Line numbers gutter (20 px) + error gutter (16 px); the gutters' 1 px border comes after. */
const GUTTER_PX = 36;

export function StaticCodeEditor({
  code,
  language = "javascript",
  label,
  height,
  noteId,
  fontSize = 14,
  readOnly = false,
}: {
  code: string;
  language?: CodeLanguage;
  /** The editor's accessible name, e.g. "Code editor, main.js". */
  label: string;
  /** CSS height of the editing area (CodeEditor's `height`). */
  height: string;
  /** Id for the "Escape then Tab" note (the editor's `aria-describedby`). */
  noteId: string;
  fontSize?: number;
  /** A read-only editor has nothing to leave: no "Escape then Tab" note (as in CodeEditor). */
  readOnly?: boolean;
}) {
  const lines = highlightLines(code, language);
  const texts = code.split("\n");
  // CodeEditor's rule: only the default height fills the parent; an explicit one is the box's.
  const fill = height === "100%";
  return (
    <div className="flex min-h-0 flex-col" data-testid="static-editor">
      <div
        className={`${fill ? "min-h-0 flex-1" : "shrink-0"} overflow-hidden rounded-control border border-border`}
        style={{ height }}
      >
        <div
          role="textbox"
          aria-multiline="true"
          aria-label={label}
          aria-describedby={readOnly ? undefined : noteId}
          aria-readonly={readOnly || undefined}
          tabIndex={0}
          className="relative h-full cursor-text overflow-hidden bg-surface font-mono text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
          style={{ fontSize: `${fontSize}px`, lineHeight: 1.6 }}
        >
          <div
            aria-hidden
            className="absolute inset-y-0 left-0 border-r border-border bg-surface"
            style={{ width: GUTTER_PX + 1 }}
          />
          <div className="relative py-2">
            {lines.map((spans, i) => (
              <Line
                key={i}
                number={i + 1}
                active={i === 0}
                indent={leadingColumns(texts[i] ?? "", 2)}
              >
                {spans}
              </Line>
            ))}
          </div>
        </div>
      </div>
      {readOnly ? null : (
        <p id={noteId} className={EDITOR_NOTE_CLASSES}>
          Press Escape then Tab to leave the editor.
        </p>
      )}
    </div>
  );
}

function Line({
  number,
  active,
  indent,
  children,
}: {
  number: number;
  active: boolean;
  /** Leading columns: wrapped rows hang under the first character (lib/editor/wrap-indent.ts). */
  indent: number;
  children: ReactNode[];
}) {
  return (
    <div className="flex">
      <span
        aria-hidden
        className={`shrink-0 text-right whitespace-nowrap select-none ${active ? "bg-[color-mix(in_srgb,var(--hoist-foreground)_6%,transparent)] text-foreground" : "text-muted"}`}
        style={{ width: GUTTER_PX, paddingRight: 3 + 16 }}
      >
        {number}
      </span>
      <span
        className={`min-w-0 flex-1 [overflow-wrap:anywhere] break-words whitespace-break-spaces ${active ? "bg-[color-mix(in_srgb,var(--hoist-foreground)_4%,transparent)]" : ""}`}
        style={{
          marginLeft: 1,
          paddingLeft: indent > 0 ? `calc(${indent}ch + 6px)` : 6,
          textIndent: indent > 0 ? `-${indent}ch` : undefined,
          paddingRight: 2,
        }}
      >
        {children.length > 0 ? children : "​"}
      </span>
    </div>
  );
}
