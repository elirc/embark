"use client";

/**
 * Files that autosave to the guest store (SPEC 5.6: "Code saves automatically on every change,
 * per project and per file"). Loads once, then saves 300 ms after the last change; pending saves
 * flush on unmount and when the page is hidden.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { Files } from "@/lib/content/schemas";
import { loadCode, saveCode } from "@/lib/progress/local";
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

export function useSavedFiles(
  scope: SavedCodeScope,
  scopeId: string,
  initial: Files,
  options: { stepId?: string } = {},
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

  useEffect(() => {
    stepRef.current = options.stepId;
  }, [options.stepId]);

  useEffect(() => {
    let cancelled = false;
    void loadCode(scope, scopeId).then((saved) => {
      if (cancelled) return;
      const files = saved ? { ...initial, ...saved.files } : initial;
      filesRef.current = files;
      setState({ ready: true, files, restored: saved });
    });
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
      dirty.current = false;
      await saveCode({ scope, scopeId, files: filesRef.current, stepId: stepRef.current });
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
