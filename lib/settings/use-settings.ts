"use client";

import { useEffect, useSyncExternalStore } from "react";
import {
  getServerSettingsSnapshot,
  getSettingsSnapshot,
  resolveReducedMotion,
  subscribeSettings,
  type Settings,
} from "./schema";

/** The learner's settings; defaults during server rendering and the first client render. */
export function useSettings(): Settings {
  return useSyncExternalStore(subscribeSettings, getSettingsSnapshot, getServerSettingsSnapshot);
}

const QUERY = "(prefers-reduced-motion: reduce)";

function subscribeMotion(listener: () => void) {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}

const systemPrefersReduced = () =>
  typeof window !== "undefined" && !!window.matchMedia && window.matchMedia(QUERY).matches;

/** True when animations should be skipped: the setting, or the OS preference under "system". */
export function useReducedMotion(): boolean {
  const settings = useSettings();
  const system = useSyncExternalStore(subscribeMotion, systemPrefersReduced, () => false);
  return resolveReducedMotion(settings.reducedMotion, system);
}

/**
 * Mirror the reduced-motion setting onto `<html data-reduced-motion>` so the CSS rule in
 * `app/globals.css` switches transitions off even when the OS does not ask for it.
 */
export function useReducedMotionAttribute(): void {
  const settings = useSettings();
  useEffect(() => {
    const root = document.documentElement;
    if (settings.reducedMotion === "system") root.removeAttribute("data-reduced-motion");
    else root.setAttribute("data-reduced-motion", settings.reducedMotion);
  }, [settings.reducedMotion]);
}
