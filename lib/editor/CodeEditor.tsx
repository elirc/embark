"use client";

/**
 * The code editor (CodeMirror 6). One EditorState per file, swapped when the active file
 * changes, so every file keeps its own undo history (SPEC 5.6).
 *
 * Uncontrolled: `files` is read when a file is first shown. Replace text from outside with the
 * handle's `setDoc` (reset, load solution, format); it is undoable and passes read-only regions.
 *
 * Keyboard: Tab indents. Escape then Tab leaves the editor (CodeMirror's tab focus mode), and a
 * visible note says so (SPEC 5.18). Ctrl/Cmd+Enter runs, Ctrl/Cmd+Shift+Enter checks,
 * Ctrl/Cmd+/ toggles a comment.
 *
 * Development builds expose `window.__hoistEditor` for end-to-end tests (see `testHook`); so do
 * production builds made with `NEXT_PUBLIC_HOIST_DEV_HARNESS=1` (lib/editor/test-hook.ts).
 */
import { EditorState, type Extension, type StateEffect } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
} from "react";
import type { Files } from "@/lib/content/schemas";
import { useSettings } from "@/lib/settings/use-settings";
import { EDITOR_NOTE_CLASSES } from "./EditorSkeleton";
import { highlightErrorLine } from "./error-line";
import { languageExtension, loadLanguagesFor, subscribeLanguages } from "./languages";
import { bypassReadOnly, setReadOnlyLines, type ReadOnlyLines } from "./read-only";
import {
  ariaExtensions,
  createCompartments,
  editableExtensions,
  stateExtensions,
  tabExtensions,
  type EditorCallbacks,
  type EditorPrefs,
} from "./setup";
import { editorTestHookEnabled } from "./test-hook";
import { fontSizeTheme } from "./theme";

export interface CodeEditorHandle {
  /** Replace a file's text (undoable; bypasses read-only regions). */
  setDoc(file: string, text: string): void;
  /** Current text of a file this editor has opened, else undefined. */
  getDoc(file: string): string | undefined;
  focus(): void;
  view(): EditorView | null;
  /**
   * Show `file` (the host must make it its active file too), put the cursor on `line` (at
   * `column`, else the first non-space character), scroll it into view and focus the editor.
   */
  revealLine(file: string, line: number, column?: number): void;
}

export interface EditorTestHook {
  setDoc(file: string, text: string): void;
  getDoc(file: string): string | undefined;
  activeFile(): string;
}

declare global {
  interface Window {
    __hoistEditor?: EditorTestHook;
  }
}

export interface CodeEditorProps {
  /** File texts, read when a file is first opened. */
  files: Files;
  activeFile: string;
  /** Accessible name of the editing area, e.g. "Code editor, main.js". */
  label: string;
  onChange?(file: string, text: string): void;
  onRun?(): void;
  onCheck?(): void;
  /** Read-only line ranges per file. */
  readOnlyLines?: Record<string, ReadOnlyLines[]>;
  /** Make the whole editor read-only. */
  readOnly?: boolean;
  /**
   * Highlight a line with an error (cleared by the next edit). Milestone 7 (additive):
   * `kind: "trace"` marks the visualizer's current line instead (accent colour, scrolls only
   * inside the editor).
   */
  errorLine?: { file: string; line: number; message: string; kind?: "error" | "trace" } | null;
  handleRef?: MutableRefObject<CodeEditorHandle | null>;
  /** Register `window.__hoistEditor` (development and dev-harness builds only). */
  testHook?: boolean;
  className?: string;
  /** CSS height of the editing area; defaults to filling the parent. */
  height?: string;
  /**
   * Called once, right after the view exists (milestone 12, performance round 2: the landing
   * tutorial moves focus and the caret from its static first paint into the real editor).
   */
  onReady?(handle: CodeEditorHandle): void;
}

const noop = () => {};

export default function CodeEditor({
  files,
  activeFile,
  label,
  onChange,
  onRun,
  onCheck,
  readOnlyLines,
  readOnly = false,
  errorLine,
  handleRef,
  testHook = false,
  className = "",
  height = "100%",
  onReady,
}: CodeEditorProps) {
  const settings = useSettings();
  const noteId = `${useId()}-escape-note`;
  const host = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const states = useRef(new Map<string, EditorState>());
  const activeRef = useRef(activeFile);
  const compartments = useMemo(() => createCompartments(), []);
  const [vimExtension, setVimExtension] = useState<Extension | null>(null);

  const prefs: EditorPrefs = {
    fontSize: settings.editorFontSize,
    tabWidth: settings.tabWidth,
    vim: settings.keymap === "vim" && vimExtension !== null,
  };
  const prefsRef = useRef(prefs);
  const latest = useRef({ files, readOnlyLines, readOnly, label, vimExtension, onChange });
  const readyRef = useRef(onReady);
  const callbacks = useRef<EditorCallbacks>({ run: noop, check: noop, change: noop });
  // Keep the latest props where CodeMirror's callbacks can read them (before any effect runs).
  useLayoutEffect(() => {
    prefsRef.current = prefs;
    latest.current = { files, readOnlyLines, readOnly, label, vimExtension, onChange };
    callbacks.current = {
      run: onRun ?? noop,
      check: onCheck ?? noop,
      change: (path, text) => latest.current.onChange?.(path, text),
    };
  });

  const createState = (path: string, doc: string) =>
    EditorState.create({
      doc,
      extensions: stateExtensions({
        path,
        doc,
        prefs: prefsRef.current,
        vimExtension: latest.current.vimExtension ?? [],
        readOnly: latest.current.readOnly,
        readOnlyLines: latest.current.readOnlyLines?.[path] ?? [],
        label: latest.current.label,
        describedBy: latest.current.readOnly ? undefined : noteId,
        compartments,
        callbacks,
      }),
    });

  const stateFor = (path: string) => {
    let state = states.current.get(path);
    if (!state) {
      state = createState(path, latest.current.files[path] ?? "");
      states.current.set(path, state);
    }
    return state;
  };

  /** Effects that bring a (possibly stored) state up to date with the current props and settings. */
  const syncEffects = (path: string): StateEffect<unknown>[] => [
    compartments.vim.reconfigure(prefsRef.current.vim ? (latest.current.vimExtension ?? []) : []),
    compartments.font.reconfigure(fontSizeTheme(prefsRef.current.fontSize)),
    compartments.tab.reconfigure(tabExtensions(prefsRef.current.tabWidth)),
    compartments.editable.reconfigure(editableExtensions(latest.current.readOnly)),
    compartments.aria.reconfigure(
      ariaExtensions(latest.current.label, latest.current.readOnly ? undefined : noteId),
    ),
    compartments.language.reconfigure(languageExtension(path)),
    setReadOnlyLines.of(latest.current.readOnlyLines?.[path] ?? []),
  ];

  // Create the view once; React strict mode re-runs this, and the stored states survive.
  useEffect(() => {
    if (!host.current) return;
    const stored = states.current;
    const view = new EditorView({ state: stateFor(activeRef.current), parent: host.current });
    viewRef.current = view;
    view.dispatch({ effects: syncEffects(activeRef.current) });
    return () => {
      stored.set(activeRef.current, view.state);
      view.destroy();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Swap states when the active file changes (each file keeps its own history).
  useEffect(() => {
    const view = viewRef.current;
    if (!view || activeRef.current === activeFile) return;
    states.current.set(activeRef.current, view.state);
    activeRef.current = activeFile;
    view.setState(stateFor(activeFile));
    view.dispatch({ effects: syncEffects(activeFile) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFile]);

  // Language packs load on demand (lib/editor/languages.ts). LazyCodeEditor waits for the first
  // files' languages; a file added later gets its language here, applied once it arrives.
  const pathsKey = Object.keys(files).join("|"); // file paths never contain "|"
  useEffect(() => {
    void loadLanguagesFor(pathsKey.split("|")).catch(() => {});
  }, [pathsKey]);
  useEffect(
    () =>
      subscribeLanguages(() => {
        const view = viewRef.current;
        if (!view) return;
        view.dispatch({
          effects: compartments.language.reconfigure(languageExtension(activeRef.current)),
        });
        for (const [path, state] of states.current) {
          if (path === activeRef.current) continue;
          states.current.set(
            path,
            state.update({ effects: compartments.language.reconfigure(languageExtension(path)) })
              .state,
          );
        }
      }),
    [compartments],
  );

  // Load the Vim keymap only when the setting asks for it.
  useEffect(() => {
    if (settings.keymap !== "vim" || vimExtension) return;
    let cancelled = false;
    void import("@replit/codemirror-vim").then((mod) => {
      if (!cancelled) setVimExtension(mod.vim());
    });
    return () => {
      cancelled = true;
    };
  }, [settings.keymap, vimExtension]);

  // Settings, read-only flags and labels apply live.
  const readOnlyKey = JSON.stringify(readOnlyLines ?? {});
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({ effects: syncEffects(activeRef.current) });
    for (const [path, state] of states.current) {
      if (path === activeRef.current) continue;
      states.current.set(path, state.update({ effects: syncEffects(path) }).state);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefs.fontSize, prefs.tabWidth, prefs.vim, readOnly, label, readOnlyKey]);

  // Error line.
  const errorKey = errorLine
    ? `${errorLine.file}:${errorLine.line}:${errorLine.message}:${errorLine.kind ?? "error"}`
    : "";
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    if (errorLine && errorLine.file === activeRef.current) {
      const kind = errorLine.kind ?? "error";
      highlightErrorLine(
        view,
        { line: errorLine.line, message: errorLine.message, kind },
        { scroll: kind === "trace" ? "editor" : "view" },
      );
    } else {
      highlightErrorLine(view, null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [errorKey, activeFile]);

  const handle = useMemo<CodeEditorHandle>(
    () => ({
      setDoc(file, text) {
        const view = viewRef.current;
        if (view && file === activeRef.current) {
          view.dispatch({
            changes: { from: 0, to: view.state.doc.length, insert: text },
            annotations: bypassReadOnly.of(true),
          });
          return;
        }
        const state = stateFor(file);
        states.current.set(
          file,
          state.update({
            changes: { from: 0, to: state.doc.length, insert: text },
            annotations: bypassReadOnly.of(true),
          }).state,
        );
        latest.current.onChange?.(file, text);
      },
      getDoc(file) {
        const view = viewRef.current;
        if (view && file === activeRef.current) return view.state.doc.toString();
        return states.current.get(file)?.doc.toString() ?? latest.current.files[file];
      },
      focus() {
        viewRef.current?.focus();
      },
      view: () => viewRef.current,
      revealLine(file, line, column) {
        const view = viewRef.current;
        if (!view || !(file in latest.current.files || states.current.has(file))) return;
        if (file !== activeRef.current) {
          // The same swap as the active-file effect, which then finds nothing to do.
          states.current.set(activeRef.current, view.state);
          activeRef.current = file;
          view.setState(stateFor(file));
          view.dispatch({ effects: syncEffects(file) });
        }
        const target = view.state.doc.line(Math.min(Math.max(1, line), view.state.doc.lines));
        const indent = target.text.length - target.text.trimStart().length;
        const anchor = target.from + Math.min(column ? column - 1 : indent, target.length);
        view.dispatch({
          selection: { anchor },
          effects: EditorView.scrollIntoView(anchor, { y: "center" }),
        });
        view.focus();
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // `onReady`, once, for the view that stays (strict mode destroys and re-creates the view in the
  // same commit, so the call waits a task).
  useEffect(() => {
    const ready = readyRef.current;
    if (!ready) return;
    const timer = setTimeout(() => {
      readyRef.current = undefined;
      ready(handle);
    }, 0);
    return () => clearTimeout(timer);
  }, [handle]);

  useEffect(() => {
    if (handleRef) handleRef.current = handle;
    return () => {
      if (handleRef && handleRef.current === handle) handleRef.current = null;
    };
  }, [handle, handleRef]);

  useEffect(() => {
    if (!testHook || !editorTestHookEnabled()) return;
    const hook: EditorTestHook = {
      setDoc: handle.setDoc,
      getDoc: handle.getDoc,
      activeFile: () => activeRef.current,
    };
    window.__hoistEditor = hook;
    return () => {
      if (window.__hoistEditor === hook) delete window.__hoistEditor;
    };
  }, [testHook, handle]);

  // Only the default height fills the parent. An explicit one is the editing area's height
  // (follow-up pass): with `flex-1` its flex-basis of 0 resolved to the content's height in an
  // auto-height column and overrode `height`, so "10rem" came out as tall as the code.
  const fill = height === "100%";
  return (
    <div
      className={`flex min-h-0 flex-col ${className}`}
      data-testid="code-editor"
      style={{ height: fill ? "100%" : undefined }}
    >
      <div
        ref={host}
        className={`${fill ? "min-h-0 flex-1" : "shrink-0"} overflow-hidden rounded-control border border-border`}
        style={{ height }}
        data-file={activeFile}
      />
      {/* A read-only editor (the visualizer's) has nothing to leave; touch screens have no Tab. */}
      {readOnly ? null : (
        <p id={noteId} className={EDITOR_NOTE_CLASSES}>
          Press Escape then Tab to leave the editor.
        </p>
      )}
    </div>
  );
}
