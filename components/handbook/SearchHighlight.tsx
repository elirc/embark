import { highlightRuns } from "@/lib/handbook/search";

/** `text` with the words of `terms` wrapped in <mark> (handbook search results). */
export function SearchHighlight({ text, terms }: { text: string; terms: readonly string[] }) {
  return (
    <>
      {highlightRuns(text, terms).map((run, i) =>
        run.hit ? (
          <mark key={i} className="rounded-sm bg-accent/30 px-0.5 text-foreground">
            {run.text}
          </mark>
        ) : (
          <span key={i}>{run.text}</span>
        ),
      )}
    </>
  );
}

/** The search icon used by the handbook search fields. */
export function SearchIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden
      className={`shrink-0 text-muted ${className}`}
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}
