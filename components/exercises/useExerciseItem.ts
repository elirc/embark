"use client";

import { useCallback, useState } from "react";
import { itemKey, useProgress } from "@/lib/progress/store";
import { taskXp, XP } from "@/lib/progress/xp";

/**
 * Progress for one lesson exercise: completion, solution reveal (halves XP, recorded), failed
 * attempts (the hint control grows more prominent after three, SPEC 5.7), and the XP notice.
 */
export function useExerciseItem(itemId: string) {
  const key = itemKey("exercise", itemId);
  const completion = useProgress((s) => s.completions[key]);
  const revealed = useProgress((s) => !!s.reveals[key]);
  const completeItem = useProgress((s) => s.complete);
  const revealItem = useProgress((s) => s.reveal);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [xpNotice, setXpNotice] = useState<{ text: string; key: number } | null>(null);

  const pass = useCallback(
    async (options: { xp?: number; solutionRevealed?: boolean } = {}) => {
      const result = await completeItem({
        itemType: "exercise",
        itemId,
        xp: options.xp ?? taskXp(revealed || !!options.solutionRevealed, XP.exercise),
        solutionRevealed: options.solutionRevealed,
      });
      if (result.xpAwarded > 0) {
        setXpNotice({ text: `+${result.xpAwarded} XP`, key: Date.now() });
      }
      return result;
    },
    [completeItem, itemId, revealed],
  );

  const fail = useCallback(() => setFailedAttempts((n) => n + 1), []);
  const reveal = useCallback(() => revealItem("exercise", itemId), [revealItem, itemId]);

  return {
    completed: !!completion,
    completion,
    revealed,
    failedAttempts,
    xpNotice,
    pass,
    fail,
    reveal,
  };
}
