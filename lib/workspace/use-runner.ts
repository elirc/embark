"use client";

/**
 * React glue for the runner (lib/runner):
 *
 * - `usePreviewRunner(mode)`: the visible sandbox of an editor (lesson example or exercise, the
 *   workspace's result pane). `run` runs at once (console mode, the Run button); `schedule` is
 *   the 400 ms debounced live preview for dom and canvas (SPEC 4). Console output streams into
 *   state; the canvas description and errors arrive with the result. Every request goes through
 *   `forPreview` (lib/checker/request.ts): a visible dom or canvas page runs on the real clock even
 *   when the content's checks use the fake one (content tooling pass 3).
 * - `useCheckSandboxes()`: hidden sandboxes for checks. Checks always use a fresh run in a
 *   sandbox that never shows anything (SPEC 5.7), separate from the preview.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import {
  createDebouncedRunner,
  createSandbox,
  RunCancelledError,
  type Sandbox,
} from "@/lib/runner";
import { forPreview } from "@/lib/checker/request";
import type { RunMode } from "@/lib/content/schemas";
import type { ConsoleEntry, RunRequest, RunResult, RuntimeError } from "@/lib/runner/types";

export interface PreviewState {
  status: "idle" | "running" | "done";
  console: ConsoleEntry[];
  errors: RuntimeError[];
  result: RunResult | null;
  /** Increments with every finished run (lets panels react to a new result). */
  runCount: number;
}

const IDLE: PreviewState = { status: "idle", console: [], errors: [], result: null, runCount: 0 };

export interface PreviewRunner {
  state: PreviewState;
  /** Mount point for the dom/canvas frame (attach to an element that stays mounted). */
  attachFrame: (el: HTMLDivElement | null) => void;
  run(request: RunRequest): Promise<RunResult | null>;
  schedule(request: RunRequest): Promise<RunResult | null>;
  replay(): void;
  reset(): void;
}

export interface PreviewOptions {
  /** Persist the localStorage shim (RunRequest.storageKey) after live-preview changes. */
  onStorage?(storage: Record<string, string>): void;
}

export function usePreviewRunner(mode: RunMode, options: PreviewOptions = {}): PreviewRunner {
  const [state, setState] = useState<PreviewState>(IDLE);
  const container = useRef<HTMLDivElement | null>(null);
  const sandbox = useRef<Sandbox | null>(null);
  const debounced = useRef<ReturnType<typeof createDebouncedRunner> | null>(null);
  const optionsRef = useRef(options);
  useEffect(() => {
    optionsRef.current = options;
  });

  const ensure = useCallback(() => {
    if (!sandbox.current) {
      sandbox.current = createSandbox(mode, {
        container: mode === "console" ? undefined : (container.current ?? undefined),
      });
      debounced.current = createDebouncedRunner(sandbox.current, 400);
    }
    return { sandbox: sandbox.current, debounced: debounced.current! };
  }, [mode]);

  useEffect(
    () => () => {
      debounced.current?.cancel();
      sandbox.current?.dispose();
      sandbox.current = null;
      debounced.current = null;
    },
    [mode],
  );

  const handlers = useCallback(
    () => ({
      onConsole(entry: ConsoleEntry) {
        setState((s) => ({ ...s, console: [...s.console, entry] }));
      },
      onStorage(storage: Record<string, string>) {
        optionsRef.current.onStorage?.(storage);
      },
    }),
    [],
  );

  const finish = useCallback((result: RunResult | null) => {
    if (!result) return null;
    setState((s) => ({
      status: "done",
      console: result.console,
      errors: result.errors,
      result,
      runCount: s.runCount + 1,
    }));
    if (result.storage) optionsRef.current.onStorage?.(result.storage);
    return result;
  }, []);

  const run = useCallback(
    async (request: RunRequest) => {
      const { sandbox: box, debounced: d } = ensure();
      d.cancel();
      setState((s) => ({ ...s, status: "running", console: [], errors: [] }));
      try {
        return finish(await box.run(forPreview(request), handlers()));
      } catch (error) {
        if (error instanceof RunCancelledError) return null;
        setState((s) => ({
          ...s,
          status: "done",
          errors: [
            {
              kind: "runtime",
              name: "Error",
              message: error instanceof Error ? error.message : String(error),
            },
          ],
        }));
        return null;
      }
    },
    [ensure, finish, handlers],
  );

  const schedule = useCallback(
    async (request: RunRequest) => {
      const { debounced: d } = ensure();
      const result = await d.schedule(forPreview(request), {
        ...handlers(),
        onConsole: undefined,
      });
      return finish(result);
    },
    [ensure, finish, handlers],
  );

  const attachFrame = useCallback((el: HTMLDivElement | null) => {
    container.current = el;
  }, []);

  return {
    state,
    attachFrame,
    run,
    schedule,
    replay: () => sandbox.current?.replay?.(),
    reset: () => setState(IDLE),
  };
}

/** Hidden sandboxes for checks, one per mode, created on first use and disposed on unmount. */
export function useCheckSandboxes() {
  const boxes = useRef(new Map<RunMode, Sandbox>());
  useEffect(() => {
    const map = boxes.current;
    return () => {
      for (const box of map.values()) box.dispose();
      map.clear();
    };
  }, []);
  return useCallback((mode: RunMode): Sandbox => {
    let box = boxes.current.get(mode);
    if (!box) {
      box = createSandbox(mode);
      boxes.current.set(mode, box);
    }
    return box;
  }, []);
}
