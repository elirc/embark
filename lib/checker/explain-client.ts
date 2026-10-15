"use client";

/**
 * Error explanations for client components, loaded on demand (milestone 12, performance).
 *
 * lib/checker/explain-error.ts is large (the whole catalogue of plain-language explanations) and
 * parses learner code with acorn, yet it is only needed once a run has produced an error or
 * output. ErrorCard and ConsolePanel read it through `useExplainer()`; the runner hook warms it
 * together with the runner (`preloadExplainer`), so by the time a run reports an error the
 * explanation is normally there already. If not, the card shows the error itself at once and the
 * explanation a moment later.
 */
import { useEffect, useSyncExternalStore } from "react";
import type * as Explain from "./explain-error";

type ExplainModule = typeof Explain;

let loaded: ExplainModule | null = null;
let loading: Promise<ExplainModule> | null = null;
const listeners = new Set<() => void>();

/** Load the explainer (idempotent). A failed load is retried on the next call. */
export function preloadExplainer(): Promise<ExplainModule> {
  loading ??= import("./explain-error").then(
    (mod) => {
      loaded = mod;
      for (const listener of listeners) listener();
      return mod;
    },
    (error: unknown) => {
      loading = null;
      throw error;
    },
  );
  return loading;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * The explainer once loaded, else null. Starts loading it on mount, or once `needed` turns true
 * (the console panel needs it only after a run has finished).
 */
export function useExplainer(needed = true): ExplainModule | null {
  const mod = useSyncExternalStore(
    subscribe,
    () => loaded,
    () => null,
  );
  useEffect(() => {
    if (needed && !loaded) preloadExplainer().catch(() => {});
  }, [needed]);
  return mod;
}
