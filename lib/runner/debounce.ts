/**
 * The live-preview debounce, apart from index.ts (milestone 12, performance) so lib/runner/lazy.ts
 * can debounce a lazily created sandbox without loading the host. index.ts re-exports it.
 */
import type { RunRequest, RunResult } from "./types";
import type { RunHandlers, Sandbox } from "./index";

export interface DebouncedRunner {
  /** Schedule a run; resolves with its result, or null when a later schedule replaced it. */
  schedule(request: RunRequest, handlers?: RunHandlers): Promise<RunResult | null>;
  /** Drop the pending run, if any (its promise resolves null). */
  cancel(): void;
}

/**
 * Live preview helper (SPEC 4: "Debounce live preview by 400 ms in dom and canvas modes").
 * Each `schedule` restarts the delay; only the last request in a burst runs.
 */
export function createDebouncedRunner(sandbox: Sandbox, delayMs = 400): DebouncedRunner {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending: ((value: RunResult | null) => void) | undefined;
  let generation = 0;
  const cancel = () => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    pending?.(null);
    pending = undefined;
  };
  return {
    schedule(request, handlers) {
      cancel();
      const mine = ++generation;
      return new Promise<RunResult | null>((resolve) => {
        pending = resolve;
        timer = setTimeout(() => {
          timer = undefined;
          pending = undefined;
          sandbox.run(request, handlers).then(
            (result) => resolve(mine === generation ? result : null),
            () => resolve(null),
          );
        }, delayMs);
      });
    },
    cancel,
  };
}
