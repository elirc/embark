/**
 * Host-side runner API (SPEC section 4, "Code runner").
 *
 * This is the boundary between the app (and the checker) and the sandboxes. Milestone 2
 * implements it; milestone 3 and the workspace UI consume it. Keep this surface stable.
 * How it works: lib/runner/README.md.
 */
import type {
  CallOutcome,
  ConsoleEntry,
  EvalOperation,
  HelperCall,
  RunRequest,
  RunResult,
  RuntimeError,
  SerializedValue,
} from "./types";
import type { RunMode } from "@/lib/content/schemas";
import { createFrameTransport, DEFAULT_RUNTIME_URL, loadRuntimeSource } from "./frame-transport";
import { createHostSandbox } from "./host";

/** Live events streamed while a run is in progress (for the console panel and preview). */
export interface RunHandlers {
  onConsole?(entry: ConsoleEntry): void;
  onError?(error: RuntimeError): void;
  onHelperCall?(call: HelperCall): void;
  /**
   * Milestone 2 (additive): the localStorage shim changed after the run finished (for example
   * a click in the live preview). Full contents; persist them under `request.storageKey`.
   */
  onStorage?(storage: Record<string, string>): void;
  /** Milestone 2 (additive): dom mode page snapshot sent just before `done`. */
  onDomSnapshot?(html: string): void;
}

/** Reply to `Sandbox.eval`, keyed by the operation that was sent. */
export type EvalReply =
  | { op: "call"; outcome: CallOutcome; console: ConsoleEntry[]; helperCalls: HelperCall[] }
  | { op: "read"; found: boolean; value?: SerializedValue }
  | {
      op: "domEvents";
      html: string;
      console: ConsoleEntry[];
      errors: RuntimeError[];
      /** Milestone 2 (additive): computed styles requested with `domEvents.styles`. */
      styles?: Record<string, Record<string, string>>;
      /** Content tooling pass 3 (additive): live properties requested with `domEvents.props`. */
      props?: Record<string, Record<string, SerializedValue>>;
      /** Content tooling pass 3 (additive): `localStorage` contents after the events. */
      storage?: Record<string, string>;
    };

/**
 * One sandbox instance. A sandbox runs one `run` at a time; a new `run` call discards the
 * previous execution (its worker is terminated / its iframe is replaced). `eval` operates on
 * the most recent completed run and rejects if that run is gone.
 *
 * Milestone 2 notes: a replaced or disposed run's promise rejects with `RunCancelledError`.
 * After a timeout the frame is gone, so `eval` on that run rejects.
 */
export interface Sandbox {
  readonly mode: RunMode;
  /** Execute a request and resolve with the authoritative `RunResult` (never rejects for learner errors). */
  run(request: RunRequest, handlers?: RunHandlers): Promise<RunResult>;
  /** Call a learner function, read a binding, or replay DOM events against the last run. */
  eval(runId: string, op: EvalOperation): Promise<EvalReply>;
  /** Tear down the worker or iframe. The instance is unusable afterwards. */
  dispose(): void;
  /** Milestone 2 (additive): replay the canvas drawing animation of the current run. */
  replay?(): void;
}

export interface CreateSandboxOptions {
  /**
   * dom/canvas modes: where to mount the visible iframe. When omitted the frame is mounted
   * hidden (used by the checker and the validator, which never show a preview).
   */
  container?: HTMLElement;
  /** Override the sandbox iframe/worker source URL (tests). Default `/sandbox/runtime.js`. */
  sandboxUrl?: string;
}

/**
 * Create a sandbox for a run mode. In `console` mode the executing Web Worker is created from
 * INSIDE an opaque-origin `<iframe sandbox="allow-scripts">`, never by the host page, so
 * learner code can never share the app's origin (no access to cookies, IndexedDB or
 * same-origin requests). `dom` and `canvas` modes use a sandboxed iframe directly.
 */
export function createSandbox(mode: RunMode, options: CreateSandboxOptions = {}): Sandbox {
  const runtimeUrl = options.sandboxUrl ?? DEFAULT_RUNTIME_URL;
  return createHostSandbox(mode, {
    async createTransport({ html }) {
      const runtimeSource = await loadRuntimeSource(runtimeUrl);
      // A console run's frame shows nothing, so it is always hidden.
      const container = mode === "console" ? undefined : options.container;
      return createFrameTransport({ mode, runtimeSource, html, container });
    },
  });
}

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

export { RunCancelledError } from "./host";
export { SANDBOX_CSP, SANDBOX_ATTRIBUTE } from "./srcdoc";
export { describeCanvas } from "./describe";
