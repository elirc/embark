/**
 * The editor's loading placeholder: a box shaped like the editor with pulsing lines (SPEC 8
 * "Loading states"). Its own module (milestone 12, performance round 2) so a page can show it
 * without importing lib/editor/LazyCodeEditor.tsx, which starts downloading CodeMirror as soon as
 * it is evaluated.
 */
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
