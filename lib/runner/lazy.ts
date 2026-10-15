/**
 * Lazily loaded sandboxes for UI code (milestone 12, performance).
 *
 * `lib/runner/index.ts` brings the host, the program preparation pipeline (acorn, astring, the
 * linker, the loop guard, the tracer instrumentation) and the sandbox message schemas (zod): about
 * 90 KiB gzipped that a page does not need to render or hydrate. `createLazySandbox` returns a
 * `Sandbox` at once and loads the runner with `import()` on its first `run` or `eval` (or when
 * `preloadRunnerOnInteraction()` warms it), so pages hydrate without it and the first Run still
 * finds it loaded in practice.
 *
 * Behaviour is the real sandbox's: the same options reach `createSandbox` (a dom or canvas
 * preview's `container` is read when the sandbox is created, as before), and `dispose` before the
 * runner arrived means no frame is ever created (a pending `run` rejects with RunCancelledError).
 */
import type * as Runner from "./index";
import type { CreateSandboxOptions, EvalReply, RunHandlers, Sandbox } from "./index";
import type { RunMode } from "@/lib/content/constants";
import { RunCancelledError } from "./errors";
import type { EvalOperation, RunRequest, RunResult } from "./types";

export { createDebouncedRunner, type DebouncedRunner } from "./debounce";
export { RunCancelledError } from "./errors";

type RunnerModule = typeof Runner;

let loading: Promise<RunnerModule> | null = null;

/** Load the runner (idempotent). A failed load is retried on the next call. */
export function preloadRunner(): Promise<RunnerModule> {
  loading ??= import("./index").catch((error: unknown) => {
    loading = null;
    throw error;
  });
  return loading;
}

const WARM_EVENTS = ["pointerdown", "keydown", "focusin", "touchstart"] as const;
let warming = false;

/**
 * Warm the runner on the learner's first interaction with the page (a pointer press, a key, focus
 * moving into the editor), so a first Run or Check does not wait for the download, while a page
 * that is only being read never loads it. `onWarm` runs once, at the same moment (e.g. to warm
 * other run-time modules). Idempotent.
 */
export function preloadRunnerOnInteraction(onWarm?: () => void): void {
  if (warming || loading || typeof window === "undefined") return;
  warming = true;
  const warm = () => {
    for (const type of WARM_EVENTS) window.removeEventListener(type, warm, true);
    preloadRunner().catch(() => {}); // retried by the first run
    onWarm?.();
  };
  for (const type of WARM_EVENTS) {
    window.addEventListener(type, warm, { capture: true, passive: true });
  }
}

/** `createSandbox` from lib/runner, with the runner loaded on first use. */
export function createLazySandbox(mode: RunMode, options: CreateSandboxOptions = {}): Sandbox {
  let real: Sandbox | null = null;
  let creating: Promise<Sandbox> | null = null;
  let disposed = false;

  const sandbox = (): Promise<Sandbox> => {
    creating ??= preloadRunner().then((runner) => {
      if (disposed) throw new RunCancelledError();
      real = runner.createSandbox(mode, options);
      return real;
    });
    // A failed import may be retried by a later call.
    creating.catch(() => {
      if (!real) creating = null;
    });
    return creating;
  };

  return {
    mode,
    async run(request: RunRequest, handlers?: RunHandlers): Promise<RunResult> {
      return (await sandbox()).run(request, handlers);
    },
    async eval(runId: string, op: EvalOperation): Promise<EvalReply> {
      return (await sandbox()).eval(runId, op);
    },
    dispose() {
      disposed = true;
      real?.dispose();
    },
    replay() {
      real?.replay?.();
    },
  };
}
