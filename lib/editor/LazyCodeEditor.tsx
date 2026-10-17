"use client";

/**
 * The editor, loaded on the client only (CodeMirror is not needed to render the page): prose
 * renders on the server and shows at once, and a skeleton shaped like the editor holds the space
 * until CodeMirror arrives (SPEC 8 "Loading states").
 */
import {
  useEffect,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
  type ComponentType,
} from "react";
import { useSettings } from "@/lib/settings/use-settings";
import type { CodeEditorProps } from "./CodeEditor";
import { EditorSkeleton } from "./EditorSkeleton";
import { languagesReadyFor, loadLanguage, loadLanguagesFor, subscribeLanguages } from "./languages";

export { EditorSkeleton };

type Editor = ComponentType<CodeEditorProps>;

const nextTask = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

let loadedEditor: Editor | null = null;
let editorLoad: Promise<Editor> | null = null;

/**
 * CodeMirror and the JavaScript language, in two steps (milestone 12, performance round 2): the
 * view (with the state package), then the rest of the editor and the JavaScript language side by
 * side. `import()` evaluates everything it brings in one task; split, each step is a shorter task,
 * with a fresh task in between where input and paint can run (Total Blocking Time). Two steps
 * rather than one per package, because each step waits for its own download (measured: one more
 * step cost the editor about 150 ms at 4x CPU). Idempotent; a failed load is retried on the next
 * call.
 */
function loadEditor(): Promise<Editor> {
  editorLoad ??= (async () => {
    await import("@codemirror/view");
    await nextTask();
    const [mod] = await Promise.all([
      import("./CodeEditor"),
      // A language that cannot load leaves the editor plain, never away (LazyCodeEditor retries).
      loadLanguage("javascript").catch(() => {}),
    ]);
    loadedEditor = mod.default;
    return mod.default;
  })().catch((error: unknown) => {
    editorLoad = null;
    throw error;
  });
  return editorLoad;
}

// Milestone 12 (performance): start loading CodeMirror as soon as a page that can show an editor
// runs its scripts, in parallel with hydration, instead of when the editor first renders (after
// hydration). The module is still never rendered on the server. JavaScript, the language of most
// editors, is part of the same load.
if (typeof window !== "undefined") {
  void loadEditor().catch(() => {});
}

/**
 * The editor once CodeMirror and the languages of its files have loaded (language packs load per
 * language: lib/editor/languages.ts), the skeleton until then. Once shown it stays mounted, even
 * if a later file needs a language that is still loading (CodeEditor applies it on arrival).
 *
 * Round 2: the loaded component is kept in state rather than rendered through `next/dynamic`.
 * A lazy component suspends, and React holds back revealing a suspended boundary for up to
 * 300 ms after its fallback appeared; measured on the lesson page, that hold was most of the
 * time between CodeMirror being ready and the editor being on screen.
 */
export function LazyCodeEditor(props: CodeEditorProps) {
  const settings = useSettings();
  const pathsKey = Object.keys(props.files).join("|"); // file paths never contain "|"
  const languagesReady = useSyncExternalStore(
    subscribeLanguages,
    () => languagesReadyFor(pathsKey.split("|")),
    () => false,
  );
  // Null on the server and in the hydrating render (the HTML has the skeleton).
  const [Editor, setEditor] = useState<Editor | null>(null);
  const [shown, setShown] = useState(false);
  const [failed, setFailed] = useState(false);
  // Already loaded (a later page of the visit): show it before the first paint.
  useLayoutEffect(() => {
    // Synchronising with the module-level load is the point of this effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (loadedEditor) setEditor(() => loadedEditor);
  }, []);
  useEffect(() => {
    let cancelled = false;
    // A language that cannot load (offline, say) must not keep the editor away: show it plain.
    // Other languages wait for the stepped CodeMirror load, so they do not evaluate inside it.
    loadEditor()
      .then((editor) => {
        if (!cancelled) setEditor(() => editor);
      })
      .catch(() => {})
      .then(() => loadLanguagesFor(pathsKey.split("|")))
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [pathsKey]);
  if ((languagesReady || failed) && !shown) setShown(true);
  if (!Editor || (!shown && !languagesReady && !failed)) {
    // Shaped like the code the editor opens with, so nothing below moves when it arrives.
    return (
      <EditorSkeleton
        code={props.files[props.activeFile] ?? ""}
        height={props.height ?? "100%"}
        fontSize={settings.editorFontSize}
        tabWidth={settings.tabWidth}
        caption={!props.readOnly}
      />
    );
  }
  return <Editor {...props} />;
}

export type { CodeEditorHandle, CodeEditorProps } from "./CodeEditor";
