/**
 * The editor's extension set (SPEC 4 "Editor", SPEC 8 shortcuts):
 * JavaScript / HTML / CSS by file extension (packs loaded on demand: lib/editor/languages.ts), the token theme, line numbers, bracket matching,
 * per-file undo history, Ctrl/Cmd+/ comments, Ctrl/Cmd+Enter run, Ctrl/Cmd+Shift+Enter check,
 * Tab indents (Escape then Tab leaves the editor: CodeMirror's tab focus mode), optional Vim keys,
 * font size and tab width from settings. Autocompletion is deliberately left out.
 */
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
  toggleComment,
} from "@codemirror/commands";
import {
  bracketMatching,
  indentOnInput,
  indentUnit,
  syntaxHighlighting,
} from "@codemirror/language";
import { Compartment, EditorState, Prec, type Extension } from "@codemirror/state";
import {
  drawSelection,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from "@codemirror/view";
import { errorLineExtension } from "./error-line";
import { readOnlyRegions, type ReadOnlyLines } from "./read-only";
import { languageExtension } from "./languages";
import { fontSizeTheme, hoistEditorTheme, hoistHighlightStyle } from "./theme";
import { wrappedLineIndent } from "./wrap-indent";

export { languageOf, type EditorLanguage } from "./language-of";

export { languageExtension } from "./languages";

export interface EditorPrefs {
  fontSize: number;
  tabWidth: number;
  vim: boolean;
}

export interface EditorCallbacks {
  run(): void;
  check(): void;
  change(path: string, text: string): void;
}

/** Compartments shared by every state of one editor, so settings can change live. */
export interface EditorCompartments {
  vim: Compartment;
  font: Compartment;
  tab: Compartment;
  editable: Compartment;
  aria: Compartment;
  /** The file's language pack (lib/editor/languages.ts), set once it has loaded. */
  language: Compartment;
}

export const createCompartments = (): EditorCompartments => ({
  vim: new Compartment(),
  font: new Compartment(),
  tab: new Compartment(),
  editable: new Compartment(),
  aria: new Compartment(),
  language: new Compartment(),
});

export function tabExtensions(tabWidth: number): Extension {
  return [EditorState.tabSize.of(tabWidth), indentUnit.of(" ".repeat(tabWidth))];
}

/**
 * A read-only editor (the visualizer's code view, reference examples) keeps its content focusable
 * and says so with `tabindex="0"`: once an explicit height makes it scroll inside its box, axe's
 * scrollable-region-focusable rule does not count the contenteditable as a keyboard way in
 * (CodeMirror gives the scroller itself `tabindex="-1"`). The content was already the one tab
 * stop, so this adds none.
 */
export function editableExtensions(readOnly: boolean): Extension {
  return readOnly
    ? [EditorState.readOnly.of(true), EditorView.contentAttributes.of({ tabindex: "0" })]
    : [EditorState.readOnly.of(false)];
}

/** `describedBy` is the "Escape then Tab" note; a read-only editor has none. */
export function ariaExtensions(label: string, describedBy: string | undefined): Extension {
  return EditorView.contentAttributes.of({
    "aria-label": label,
    ...(describedBy ? { "aria-describedby": describedBy } : {}),
    "aria-multiline": "true",
  });
}

export interface StateOptions {
  path: string;
  doc: string;
  prefs: EditorPrefs;
  /** The vim extension, loaded lazily by the component when the setting is on. */
  vimExtension: Extension;
  readOnly: boolean;
  readOnlyLines: readonly ReadOnlyLines[];
  label: string;
  describedBy: string | undefined;
  compartments: EditorCompartments;
  callbacks: { current: EditorCallbacks };
}

/** Every extension for one file's EditorState. */
export function stateExtensions(o: StateOptions): Extension {
  const shortcuts = Prec.highest(
    keymap.of([
      {
        key: "Mod-Enter",
        run: () => {
          o.callbacks.current.run();
          return true;
        },
      },
      {
        key: "Mod-Shift-Enter",
        run: () => {
          o.callbacks.current.check();
          return true;
        },
      },
      { key: "Mod-/", run: toggleComment },
    ]),
  );
  return [
    o.compartments.vim.of(o.prefs.vim ? o.vimExtension : []),
    shortcuts,
    lineNumbers(),
    errorLineExtension(),
    highlightActiveLineGutter(),
    history(),
    drawSelection(),
    indentOnInput(),
    bracketMatching(),
    highlightActiveLine(),
    syntaxHighlighting(hoistHighlightStyle),
    hoistEditorTheme,
    o.compartments.font.of(fontSizeTheme(o.prefs.fontSize)),
    o.compartments.tab.of(tabExtensions(o.prefs.tabWidth)),
    o.compartments.editable.of(editableExtensions(o.readOnly)),
    o.compartments.aria.of(ariaExtensions(o.label, o.describedBy)),
    keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
    o.compartments.language.of(languageExtension(o.path)),
    readOnlyRegions(o.readOnlyLines),
    EditorView.lineWrapping,
    wrappedLineIndent,
    EditorView.updateListener.of((update) => {
      if (update.docChanged) o.callbacks.current.change(o.path, update.state.doc.toString());
    }),
  ];
}
