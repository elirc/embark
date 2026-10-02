"use client";

import { useCallback, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { buildRequest } from "@/lib/checker/request";
import type { Files, RunMode } from "@/lib/content/schemas";
import { LazyCodeEditor, type CodeEditorHandle } from "@/lib/editor/LazyCodeEditor";
import { DEFAULT_ENTRY } from "@/lib/content/schemas";
import { useReducedMotion } from "@/lib/settings/use-settings";
import { usePreviewRunner } from "@/lib/workspace/use-runner";
import { ConsolePanel } from "./ConsolePanel";
import { errorLineOf } from "./ErrorCard";
import { Preview } from "./Preview";

/**
 * A runnable, editable example (SPEC 5.4 explain sections, 5.6 concept steps). It never touches
 * the learner's project files. Reset restores the authored code.
 */
export function ExampleRunner({
  files: initialFiles,
  mode,
  entry,
  title = "Example",
  extraActions,
  editorHeight = "12rem",
}: {
  files: Files;
  mode: RunMode;
  entry?: string;
  title?: string;
  /** Rendered next to Run and Reset (the Visualize button). */
  extraActions?: (files: Files) => ReactNode;
  editorHeight?: string;
}) {
  const reduced = useReducedMotion();
  const runner = usePreviewRunner(mode);
  const [files, setFiles] = useState(initialFiles);
  const handle = useRef<CodeEditorHandle | null>(null);
  const paths = Object.keys(initialFiles);
  const mainFile = entry ?? (paths.includes(DEFAULT_ENTRY[mode]) ? DEFAULT_ENTRY[mode] : paths[0]!);
  const [active, setActive] = useState(mainFile);

  const run = useCallback(() => {
    void runner.run(
      buildRequest(
        files,
        { mode, entry: entry ?? DEFAULT_ENTRY[mode], animate: !reduced },
        "example",
      ),
    );
  }, [runner, files, mode, entry, reduced]);

  const errorLine = errorLineOf(runner.state.errors, files, mainFile);

  return (
    <section className="space-y-3" aria-label={title} data-testid="example-runner">
      {paths.length > 1 ? (
        <div className="flex flex-wrap gap-1" role="group" aria-label="Example files">
          {paths.map((p) => (
            <Button
              key={p}
              size="sm"
              variant={p === active ? "secondary" : "ghost"}
              aria-pressed={p === active}
              onClick={() => setActive(p)}
            >
              {p}
            </Button>
          ))}
        </div>
      ) : null}
      <LazyCodeEditor
        files={initialFiles}
        activeFile={active}
        label={`${title} code, ${active}`}
        onChange={(path, text) => setFiles((f) => ({ ...f, [path]: text }))}
        onRun={run}
        onCheck={run}
        errorLine={errorLine}
        handleRef={handle}
        height={editorHeight}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={run} aria-keyshortcuts="Control+Enter">
          Run
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            for (const [path, text] of Object.entries(initialFiles))
              handle.current?.setDoc(path, text);
            setFiles(initialFiles);
            runner.reset();
          }}
        >
          Reset
        </Button>
        {mode === "canvas" && runner.state.status === "done" ? (
          <Button size="sm" variant="ghost" onClick={() => runner.replay()}>
            Replay
          </Button>
        ) : null}
        {extraActions?.(files)}
      </div>
      {mode !== "console" ? (
        <Preview
          runner={runner}
          mode={mode}
          emptyText="Press Run to see the result."
          className="max-w-sm"
        />
      ) : null}
      {mode === "console" || runner.state.console.length > 0 || runner.state.errors.length > 0 ? (
        <ConsolePanel
          entries={runner.state.console}
          errors={runner.state.errors}
          files={files}
          status={runner.state.status}
          truncated={runner.state.result?.truncated}
          label={`${title} console output`}
        />
      ) : null}
    </section>
  );
}
