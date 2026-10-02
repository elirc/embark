"use client";

import { Notice } from "@/components/ui/Notice";
import type { Sandbox } from "@/lib/runner";
import type { Exercise, RunMode } from "@/lib/content/schemas";

/** What the lesson player gives every exercise component. */
export interface ExerciseComponentProps<E extends Exercise = Exercise> {
  exercise: E;
  /** `<track>/<lesson>/<exercise id>` (progress, saved code, review cards). */
  itemId: string;
  /** Hidden sandbox for checks, one per mode (SPEC 5.7: never the preview). */
  checkSandbox(mode: RunMode): Sandbox;
  /** Called once the exercise is passed (or a predict answer was revealed). */
  onCompleted(): void;
}

/** "Completed" line with the quiet XP notice. */
export function CompletedLine({
  completed,
  xpNotice,
  revealed,
}: {
  completed: boolean;
  xpNotice: { text: string; key: number } | null;
  revealed: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      {completed ? (
        <p className="font-medium text-success-text" data-testid="exercise-complete">
          Exercise complete{revealed ? " (solution shown, half XP)" : ""}.
        </p>
      ) : null}
      <Notice message={xpNotice} tone="success" className="font-mono" />
    </div>
  );
}
