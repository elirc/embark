"use client";

/**
 * Files that autosave to the guest store (SPEC 5.6: "Code saves automatically on every change,
 * per project and per file"). Loads once, then saves 300 ms after the last change; pending saves
 * flush on unmount and when the page is hidden.
 *
 * Milestone 12 sync regression fix: for a signed-in learner the load is `loadLatestCode`
 * (lib/progress/latest-code.ts): the device copy, waited on until the account's first pull
 * (the read gate), merged per file with `GET /api/code/<scope>/<id>` so the newer file wins.
 * Nothing is saved until that load has finished: a save before it (a step change, a stray
 * edit) would store the content's starting files with a fresh timestamp and beat the account's
 * newer code in every later merge.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { Files } from "@/lib/content/schemas";
import { loadLatestCode } from "@/lib/progress/latest-code";
import { saveCode, type SaveCodeInput } from "@/lib/progress/local";
import type { SavedCode, SavedCodeScope } from "@/lib/progress/types";

export const AUTOSAVE_DELAY_MS = 300;

export interface SavedFiles {
  /** False until the stored copy (if any) has been read. */
  ready: boolean;
  files: Files;
  /** What was stored when the page opened (undefined for a first visit). */
  restored: SavedCode | undefined;
  setFile(path: string, text: string): void;
  setFiles(files: Files): void;
  /** Save now (also used to store a new step id). */
  flush(extra?: { stepId?: string }): Promise<void>;
}

/** Where files load from and save to (tests swap them). */
export interface SavedFilesDeps {
  load(scope: SavedCodeScope, scopeId: string): Promise<SavedCode | undefined>;
  save(input: SaveCodeInput): Promise<unknown>;
}

const DEFAULT_DEPS: SavedFilesDeps = {
  load: (scope, scopeId) => loadLatestCode(scope, scopeId),
  save: saveCode,
};

export function useSavedFiles(
  scope: SavedCodeScope,
  scopeId: string,
  initial: Files,
  options: { stepId?: string; deps?: SavedFilesDeps } = {},
): SavedFiles {
  const [state, setState] = useState<{
    ready: boolean;
    files: Files;
    restored: SavedCode | undefined;
  }>({ ready: false, files: initial, restored: undefined });
  const filesRef = useRef(initial);
  const stepRef = useRef(options.stepId);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const dirty = useRef(false);
  /** True once the stored copy has loaded: saves before that are dropped (see above). */
  const loaded = useRef(false);
  const depsRef = useRef(options.deps ?? DEFAULT_DEPS);
  /**
   * Review pass (performance): the stored copy's read starts in the first client render (the
   * hydrating one on a page load) instead of in the effect, which runs only after hydration has
   * committed and painted. The guest store's reads are a few IndexedDB requests in a row; they
   * now overlap the rest of hydration. Never on the server; the effect below takes it over.
   */
  const [early] = useState(() => {
    if (typeof window === "undefined") return null;
    const promise = (options.deps ?? DEFAULT_DEPS).load(scope, scopeId);
    promise.catch(() => {}); // handled by the effect; this keeps an unused one quiet
    return { key: `${scope}\u0000${scopeId}`, promise };
  });
  const earlyTaken = useRef(false);

  useEffect(() => {
    stepRef.current = options.stepId;
  }, [options.stepId]);
  useEffect(() => {
    depsRef.current = options.deps ?? DEFAULT_DEPS;
  });

  useEffect(() => {
    let cancelled = false;
    loaded.current = false;
    const done = (saved: SavedCode | undefined) => {
      if (cancelled) return;
      const files = saved ? { ...initial, ...saved.files } : initial;
      filesRef.current = files;
      dirty.current = false;
      loaded.current = true;
      setState({ ready: true, files, restored: saved });
    };
    // The read started during render, once, for the scope it was started for; any other run
    // (another scope, strict mode's second mount) reads afresh.
    const key = `${scope}\u0000${scopeId}`;
    const read =
      early && early.key === key && !earlyTaken.current
        ? early.promise
        : depsRef.current.load(scope, scopeId);
    earlyTaken.current = true;
    read.then(done, () => done(undefined));
    return () => {
      cancelled = true;
    };
    // `initial` is the content's starting point; it only matters for the first load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope, scopeId]);

  const flush = useCallback(
    async (extra: { stepId?: string } = {}) => {
      if (timer.current !== undefined) clearTimeout(timer.current);
      timer.current = undefined;
      if (extra.stepId !== undefined) stepRef.current = extra.stepId;
      // The read gate also gates the first autosave: nothing is written before the load.
      if (!loaded.current) return;
      dirty.current = false;
      await depsRef.current.save({
        scope,
        scopeId,
        files: filesRef.current,
        stepId: stepRef.current,
      });
    },
    [scope, scopeId],
  );

  const schedule = useCallback(() => {
    dirty.current = true;
    if (timer.current !== undefined) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), AUTOSAVE_DELAY_MS);
  }, [flush]);

  const setFile = useCallback(
    (path: string, text: string) => {
      if (filesRef.current[path] === text) return;
      filesRef.current = { ...filesRef.current, [path]: text };
      setState((s) => ({ ...s, files: filesRef.current }));
      schedule();
    },
    [schedule],
  );

  const setFiles = useCallback(
    (files: Files) => {
      filesRef.current = { ...files };
      setState((s) => ({ ...s, files: filesRef.current }));
      schedule();
    },
    [schedule],
  );

  // Never lose the last keystrokes: flush when the tab is hidden or the component unmounts.
  useEffect(() => {
    const onHide = () => {
      if (dirty.current) void flush();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onHide);
      if (dirty.current) void flush();
    };
  }, [flush]);

  return { ...state, setFile, setFiles, flush };
}
