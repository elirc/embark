/**
 * CodeMirror theme built only from Hoist tokens (SPEC 8). Colours are CSS variables, so one theme
 * serves light and dark: the variables switch with `data-theme` / `prefers-color-scheme`, and the
 * syntax colours are the contrast-tested `--hoist-syntax-*` tokens.
 */
import { HighlightStyle } from "@codemirror/language";
import type { Extension } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { SYNTAX_TAGS, type SyntaxRole } from "./syntax-tags";

const v = (name: string) => `var(--hoist-${name})`;

export const hoistHighlightStyle = HighlightStyle.define(
  (Object.entries(SYNTAX_TAGS) as [SyntaxRole, readonly unknown[]][]).map(([role, tags]) => ({
    tag: tags as never,
    color: v(`syntax-${role}`),
    ...(role === "comment" ? { fontStyle: "italic" } : {}),
  })),
);

export const hoistEditorTheme = EditorView.theme({
  "&": {
    color: v("foreground"),
    backgroundColor: v("surface"),
    height: "100%",
  },
  "&.cm-focused": {
    outline: `2px solid ${v("focus")}`,
    outlineOffset: "-2px",
  },
  ".cm-scroller": {
    fontFamily: v("font-code"),
    lineHeight: "1.6",
  },
  ".cm-content": {
    caretColor: v("foreground"),
    padding: "8px 0",
  },
  ".cm-cursor, .cm-dropCursor": { borderLeftColor: v("foreground"), borderLeftWidth: "2px" },
  "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, ::selection":
    {
      backgroundColor: `color-mix(in srgb, ${v("accent")} 30%, transparent)`,
    },
  ".cm-gutters": {
    backgroundColor: v("surface"),
    color: v("muted"),
    borderRight: `1px solid ${v("border")}`,
  },
  ".cm-activeLine": {
    backgroundColor: `color-mix(in srgb, ${v("foreground")} 4%, transparent)`,
  },
  ".cm-activeLineGutter": {
    backgroundColor: `color-mix(in srgb, ${v("foreground")} 6%, transparent)`,
    color: v("foreground"),
  },
  ".cm-matchingBracket, &.cm-focused .cm-matchingBracket": {
    backgroundColor: `color-mix(in srgb, ${v("accent")} 25%, transparent)`,
    outline: `1px solid ${v("control-border")}`,
  },
  ".cm-nonmatchingBracket, &.cm-focused .cm-nonmatchingBracket": {
    outline: `1px dashed ${v("error")}`,
  },
  // Read-only scaffold lines: tinted, with a small label on the last line.
  ".cm-hoist-readonly": {
    backgroundColor: `color-mix(in srgb, ${v("muted")} 10%, transparent)`,
  },
  ".cm-hoist-readonly-label": {
    marginLeft: "12px",
    padding: "0 6px",
    borderRadius: "4px",
    border: `1px solid ${v("border")}`,
    color: v("muted"),
    fontFamily: v("font-body"),
    fontSize: "12px",
    userSelect: "none",
  },
  // Error line (SPEC 5.8): a real error, so the error colour is right here.
  ".cm-hoist-error-line": {
    backgroundColor: `color-mix(in srgb, ${v("error")} 14%, transparent)`,
    boxShadow: `inset 3px 0 0 ${v("error")}`,
  },
  ".cm-hoist-error-gutter": { width: "16px" },
  ".cm-hoist-error-marker": {
    display: "inline-block",
    width: "14px",
    textAlign: "center",
    color: v("error"),
    fontWeight: "700",
    cursor: "default",
  },
  // Milestone 7 (additive): the visualizer's current line (not an error: accent, never red).
  // A neutral tint keeps every syntax colour at AA contrast; the accent bar marks the line.
  ".cm-hoist-trace-line": {
    backgroundColor: `color-mix(in srgb, ${v("foreground")} 9%, transparent)`,
    boxShadow: `inset 4px 0 0 ${v("accent")}`,
  },
  ".cm-hoist-trace-marker": {
    display: "inline-block",
    width: "14px",
    textAlign: "center",
    color: v("accent-text"),
    fontSize: "10px",
    cursor: "default",
  },
  ".cm-panels": { backgroundColor: v("surface"), color: v("foreground") },
  ".cm-tooltip": {
    backgroundColor: v("surface"),
    color: v("foreground"),
    border: `1px solid ${v("border")}`,
  },
  // Vim mode's fat cursor and command line.
  ".cm-fat-cursor": { background: `${v("accent")} !important`, color: v("on-accent") },
  ".cm-vim-panel": { fontFamily: v("font-code") },
});

const fontSizeThemes = new Map<number, Extension>();

/**
 * Font size as its own theme so settings can swap it in a compartment. Milestone 12 (performance
 * round 2): one theme per size, reused. Every `EditorView.theme` call is a new style module with
 * its own generated class, and every new module mounted is a new style sheet for the whole
 * document to re-match; the editor re-applied the font size on every settings sync and every
 * editor created a fresh one.
 */
export function fontSizeTheme(px: number): Extension {
  let theme = fontSizeThemes.get(px);
  if (!theme) {
    theme = EditorView.theme({
      "&": { fontSize: `${px}px` },
      ".cm-gutters": { fontSize: `${px}px` },
    });
    fontSizeThemes.set(px, theme);
  }
  return theme;
}
