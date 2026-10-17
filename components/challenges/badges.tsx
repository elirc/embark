import { PassMark } from "@/components/workspace/CheckFeedback";
import {
  DIFFICULTY_LABELS,
  STATUS_LABELS,
  type ChallengeStatus,
  type Difficulty,
} from "@/lib/challenges/filters";

const DOTS: Record<Difficulty, number> = { easy: 1, medium: 2, hard: 3 };

/**
 * Difficulty as words plus 1-3 dots (never colour alone, never red). The empty dots use the
 * control border colour, which keeps 3:1 against the surface in both themes; the plain border
 * colour all but vanished on the dark surface (audit catalogue-9).
 */
export function DifficultyBadge({ difficulty }: { difficulty: Difficulty }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-pill border border-border px-2 py-0.5 text-xs font-medium text-foreground"
      data-difficulty={difficulty}
    >
      <span aria-hidden className="flex gap-0.5">
        {[1, 2, 3].map((n) => (
          <span
            key={n}
            className={`h-1.5 w-1.5 rounded-pill ${n <= DOTS[difficulty] ? "bg-accent-text" : "bg-control-border"}`}
          />
        ))}
      </span>
      {DIFFICULTY_LABELS[difficulty]}
    </span>
  );
}

export function StatusBadge({ status }: { status: ChallengeStatus }) {
  if (status === "solved") {
    return (
      <span
        className="inline-flex items-center gap-1 text-xs font-medium text-success-text"
        data-status="solved"
      >
        <PassMark className="h-4 w-4" />
        {STATUS_LABELS.solved}
      </span>
    );
  }
  return (
    <span className="text-xs text-muted" data-status={status}>
      {STATUS_LABELS[status]}
    </span>
  );
}
