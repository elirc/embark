"use client";

/**
 * The learner's progress for skill-map rings, track ticks and catalogue/overview status.
 * Reads the progress store (`useProgress`, the guest store today; milestone 6 makes the same
 * hook account-aware) and loads it on first use. Until it has loaded, `progress` is empty and
 * `loaded` is false, so server HTML and the first client render match.
 */
import { useEffect, useMemo } from "react";
import { EMPTY_PROGRESS, progressLookup, type ProgressLookup } from "@/lib/content/queries";
import { useProgress } from "@/lib/progress/store";

export function useProgressLookup(): { loaded: boolean; progress: ProgressLookup } {
  const loaded = useProgress((s) => s.loaded);
  const completions = useProgress((s) => s.completions);
  useEffect(() => {
    void useProgress.getState().load();
  }, []);
  const progress = useMemo(
    () => (loaded ? progressLookup(Object.values(completions)) : EMPTY_PROGRESS),
    [loaded, completions],
  );
  return { loaded, progress };
}
