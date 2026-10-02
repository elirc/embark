"use client";

/**
 * The learner's local date (`YYYY-MM-DD`) for the daily challenge and the review deck. It is
 * null during server rendering and hydration (the server cannot know the learner's time zone),
 * then the real local date.
 *
 * Development override (review e2e tests, DECISIONS.md "Milestone 8"): pages that pass
 * `allowOverride` accept `?today=YYYY-MM-DD` in the URL. Callers only pass it outside production
 * builds (or with HOIST_DEV_HARNESS=1), like the other dev-only features.
 */
import { useSyncExternalStore } from "react";
import { localDay } from "@/lib/progress/local";

const subscribeNothing = () => () => {};
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function readToday(allowOverride: boolean): string {
  if (allowOverride) {
    try {
      const override = new URLSearchParams(window.location.search).get("today");
      if (override && DAY.test(override)) return override;
    } catch {
      // fall through to the real date
    }
  }
  return localDay();
}

export function useLocalToday(allowOverride = false): string | null {
  return useSyncExternalStore(
    subscribeNothing,
    () => readToday(allowOverride),
    () => null,
  );
}
