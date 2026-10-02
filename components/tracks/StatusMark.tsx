import type { ItemStatus } from "@/lib/content/queries";

const LABELS: Record<ItemStatus, string> = {
  done: "Done",
  started: "In progress",
  new: "Not started",
};

/**
 * A completion mark: a quiet tick when done (SPEC 8: success is a tick and a colour shift), a
 * half-filled circle when started, an empty circle otherwise. The state is also spoken.
 */
export function StatusMark({
  status,
  className = "",
  showLabel = false,
}: {
  status: ItemStatus;
  className?: string;
  /** Show "In progress" / "Done" as visible text too. */
  showLabel?: boolean;
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 ${className}`}
      data-status={status}
      data-testid="status-mark"
    >
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden className="shrink-0">
        {status === "done" ? (
          <>
            <circle cx="10" cy="10" r="9" className="fill-success" />
            <path
              d="M5.5 10.5l3 3 6-6.5"
              fill="none"
              stroke="var(--hoist-background)"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        ) : status === "started" ? (
          <>
            <circle
              cx="10"
              cy="10"
              r="8"
              fill="none"
              stroke="var(--hoist-control-border)"
              strokeWidth="2"
            />
            <path d="M10 2a8 8 0 0 1 0 16z" className="fill-control-border" />
          </>
        ) : (
          <circle
            cx="10"
            cy="10"
            r="8"
            fill="none"
            stroke="var(--hoist-control-border)"
            strokeWidth="2"
          />
        )}
      </svg>
      {showLabel && status !== "new" ? (
        <span className={`text-xs ${status === "done" ? "text-success-text" : "text-muted"}`}>
          {LABELS[status]}
        </span>
      ) : (
        <span className="sr-only">{LABELS[status]}</span>
      )}
    </span>
  );
}
