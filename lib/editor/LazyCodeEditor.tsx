"use client";

/**
 * The editor, loaded on the client only (CodeMirror is not needed to render the page): prose
 * renders on the server and shows at once, and a skeleton shaped like the editor holds the space
 * until CodeMirror arrives (SPEC 8 "Loading states").
 */
import dynamic from "next/dynamic";
import type { CodeEditorProps } from "./CodeEditor";

export function EditorSkeleton({
  height = "100%",
  lines = 6,
}: {
  height?: string;
  lines?: number;
}) {
  return (
    <div className="flex min-h-0 flex-col" aria-hidden data-testid="editor-skeleton">
      <div
        className="min-h-0 flex-1 space-y-2 rounded-control border border-border bg-surface p-3"
        style={{ height }}
      >
        {Array.from({ length: lines }, (_, i) => (
          <div
            key={i}
            className="h-3 animate-pulse rounded-control bg-border"
            style={{ width: `${40 + ((i * 37) % 50)}%` }}
          />
        ))}
      </div>
      <p className="mt-1 text-xs text-muted">Loading the editor…</p>
    </div>
  );
}

const CodeEditor = dynamic(() => import("./CodeEditor"), {
  ssr: false,
  loading: () => <EditorSkeleton />,
});

export function LazyCodeEditor(props: CodeEditorProps) {
  return <CodeEditor {...props} />;
}

export type { CodeEditorHandle, CodeEditorProps } from "./CodeEditor";
