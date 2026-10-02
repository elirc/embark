"use client";

/**
 * Active minutes for the daily goal and the activity grid (SPEC 5.15): while a lesson or the
 * workspace is open and visible, every minute with keyboard or pointer input counts as one
 * active minute of the local day.
 */
import { useEffect } from "react";
import { recordActivity } from "./local";

export const ACTIVE_MINUTE_MS = 60_000;

export function useActivityMinutes(): void {
  useEffect(() => {
    let lastInput = 0;
    const mark = () => {
      lastInput = Date.now();
    };
    window.addEventListener("keydown", mark, true);
    window.addEventListener("pointerdown", mark, true);
    const timer = setInterval(() => {
      if (document.visibilityState === "visible" && Date.now() - lastInput < ACTIVE_MINUTE_MS) {
        void recordActivity({ minutes: 1 });
      }
    }, ACTIVE_MINUTE_MS);
    return () => {
      window.removeEventListener("keydown", mark, true);
      window.removeEventListener("pointerdown", mark, true);
      clearInterval(timer);
    };
  }, []);
}
