/**
 * The editor's loading placeholder: a box shaped like the editor with pulsing lines (SPEC 8
 * "Loading states"). Its own module (milestone 12, performance round 2) so a page can show it
 * without importing lib/editor/LazyCodeEditor.tsx, which starts downloading CodeMirror as soon as
 * it is evaluated.
 *
 * Given the `code` it stands in for, the skeleton is shaped like that code (review pass: the
 * loaded editor sizes to its content, so a fixed six-line box made the controls below jump when
 * CodeMirror arrived). Each line is a pulsing bar the width of the line's text, in the editor's
 * code font at its line height, with the editor's padding, gutter and hanging indent
 * (lib/editor/wrap-indent.ts), so the box is the editor's height, soft-wrapped lines included.
 * The caption takes the place of the "Escape then Tab" note and shows where the note shows
 * (EDITOR_NOTE_CLASSES), so nothing under the editor moves either.
 */
import { leadingColumns } from "./indent";

/** Line numbers gutter (20 px) + error gutter (16 px), as in lib/editor/StaticCodeEditor.tsx. */
const GUTTER_PX = 36;

/**
 * The editor's keyboard note. Phones and tablets without a mouse or trackpad do not show it
 * (review pass: "Escape then Tab" means nothing on a touch screen); a device with any fine
 * pointer, a laptop with a touch screen or a tablet with a trackpad, still does.
 */
export const EDITOR_NOTE_CLASSES = "mt-1 text-xs text-muted not-any-pointer-fine:hidden";

export function EditorSkeleton({
  height,
  lines = 6,
  code,
  fontSize = 14,
  tabWidth = 2,
  caption = true,
}: {
  /**
   * CSS height of the editing area, as the editor's `height` prop: "100%" (the default) fills
   * the parent like the editor does; any other height is the box's height, as it is the loaded
   * editor's (follow-up pass: the editor used to ignore it and size to its code, and so did this
   * box; once the editor honoured it, a content-shaped box moved everything below on load).
   */
  height?: string;
  /** Number of placeholder lines when the code is not known. */
  lines?: number;
  /** The code the editor will show: the skeleton takes its shape. */
  code?: string;
  /** The editor's font size and tab width (settings), for a content-shaped skeleton. */
  fontSize?: number;
  tabWidth?: number;
  /** False for a read-only editor, which has no "Escape then Tab" note. */
  caption?: boolean;
}) {
  const fill = (height ?? "100%") === "100%";
  // The editor's own rule (CodeEditor): only a filling box grows with flex-1; a fixed one keeps
  // its height, as `flex-1` in an auto-height column would size it to its content instead.
  const boxHeight = fill ? undefined : height;
  const note = caption ? <p className={EDITOR_NOTE_CLASSES}>Loading the editor…</p> : null;
  if (code !== undefined) {
    return (
      <div
        className="flex min-h-0 flex-col"
        style={{ height: fill ? "100%" : undefined }}
        aria-hidden
        data-testid="editor-skeleton"
      >
        <div
          className={`relative min-h-0 overflow-hidden rounded-control border border-border bg-surface py-2 font-mono select-none ${fill ? "flex-1" : "shrink-0"}`}
          style={{ fontSize: `${fontSize}px`, lineHeight: 1.6, height: boxHeight }}
        >
          <div
            className="absolute inset-y-0 left-0 border-r border-border"
            style={{ width: GUTTER_PX + 1 }}
          />
          {code.split("\n").map((line, i) => {
            const indent = leadingColumns(line, tabWidth);
            const text = line.trimStart();
            return (
              <div
                key={i}
                className="[overflow-wrap:anywhere] break-words whitespace-break-spaces text-transparent"
                style={{
                  paddingLeft: `calc(${GUTTER_PX + 1 + 6}px + ${indent}ch)`,
                  paddingRight: 2,
                }}
              >
                {text ? (
                  <span className="animate-pulse rounded-control bg-border [box-decoration-break:clone]">
                    {/* Invisible, not just transparent: the bar keeps the text's shape, and axe
                        no longer reads transparent text on the bar as a contrast failure. */}
                    <span className="invisible">{text}</span>
                  </span>
                ) : (
                  "​"
                )}
              </div>
            );
          })}
        </div>
        {note}
      </div>
    );
  }
  return (
    <div
      className="flex min-h-0 flex-col"
      style={{ height: fill ? "100%" : undefined }}
      aria-hidden
      data-testid="editor-skeleton"
    >
      <div
        className={`${fill ? "min-h-0 flex-1" : "shrink-0"} space-y-2 overflow-hidden rounded-control border border-border bg-surface p-3`}
        style={{ height: boxHeight }}
      >
        {Array.from({ length: lines }, (_, i) => (
          <div
            key={i}
            className="h-3 animate-pulse rounded-control bg-border"
            style={{ width: `${40 + ((i * 37) % 50)}%` }}
          />
        ))}
      </div>
      {note}
    </div>
  );
}
