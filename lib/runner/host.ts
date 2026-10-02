/**
 * The host-side Sandbox: prepares a run, drives one transport (sandbox frame) per run, enforces
 * the timeout, assembles the RunResult and answers eval requests.
 *
 * The transport is injected so the orchestration is unit-tested without a browser; `index.ts`
 * wires the real frame transport.
 */
import { DEFAULT_TIMEOUT_MS, PROTOCOL_VERSION, SETTLE_CAP_MS } from "./constants";
import { describeCanvas } from "./describe";
import type { Transport } from "./frame-transport";
import { prepareRun } from "./prepare";
import type {
  ConsoleEntry,
  EvalOperation,
  HelperCall,
  RunRequest,
  RunResult,
  RuntimeError,
  SandboxToHostMessage,
} from "./types";
import type { RunMode } from "@/lib/content/schemas";
import type { EvalReply, RunHandlers, Sandbox } from "./index";
import { appendBatch, emptyRecording } from "@/lib/tracer/recording";
import type { TraceRecording } from "@/lib/tracer/types";

/** A run was replaced by a newer `run()` or the sandbox was disposed before it finished. */
/** Extra time for the sandbox's own `done` (sent before the deadline) to arrive. */
export const HOST_GRACE_MS = 250;

export class RunCancelledError extends Error {
  constructor(
    message = "The run was cancelled because a newer run started or the sandbox was closed.",
  ) {
    super(message);
    this.name = "RunCancelledError";
  }
}

export interface TransportRequest {
  mode: RunMode;
  html?: string;
  request: RunRequest;
}

export interface HostDeps {
  createTransport(input: TransportRequest): Promise<Transport>;
  now?: () => number;
  setTimeout?: (cb: () => void, ms: number) => unknown;
  clearTimeout?: (id: unknown) => void;
  randomId?: () => string;
}

export function timeoutError(ms: number): RuntimeError {
  const seconds = Math.round(ms / 100) / 10;
  return {
    kind: "timeout",
    name: "TimeoutError",
    message: `Your code ran for more than ${seconds} seconds without finishing, so Hoist stopped it. Look for code that never ends, such as a loop whose condition stays true or a function that keeps calling itself.`,
  };
}

interface PendingEval {
  op: EvalOperation["op"];
  resolve(reply: EvalReply): void;
  reject(error: Error): void;
  timer: unknown;
}

interface RunState {
  request: RunRequest;
  handlers: RunHandlers;
  transport: Transport | null;
  done: boolean;
  console: ConsoleEntry[];
  errors: RuntimeError[];
  helperCalls: HelperCall[];
  evals: Map<string, PendingEval>;
  resolve(result: RunResult): void;
  reject(error: Error): void;
  timer: unknown;
  started: number;
  /** Milestone 7 (additive): `trace` batches received so far (runs with `trace: true`). */
  trace?: TraceRecording;
}

let counter = 0;
const defaultId = () =>
  typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `id-${Date.now()}-${++counter}`;

export function createHostSandbox(mode: RunMode, deps: HostDeps): Sandbox & { replay(): void } {
  const now =
    deps.now ?? (() => (typeof performance !== "undefined" ? performance.now() : Date.now()));
  const setT = deps.setTimeout ?? ((cb: () => void, ms: number) => setTimeout(cb, ms));
  const clearT =
    deps.clearTimeout ?? ((id: unknown) => clearTimeout(id as ReturnType<typeof setTimeout>));
  const randomId = deps.randomId ?? defaultId;
  let current: RunState | null = null;
  let disposed = false;

  const finish = (state: RunState, result: RunResult) => {
    if (state.done) return;
    state.done = true;
    clearT(state.timer);
    if (mode === "canvas") result.canvasDescription = describeCanvas(result.helperCalls);
    if (state.request.trace) result.trace = state.trace ?? emptyRecording();
    state.resolve(result);
  };

  const teardown = (state: RunState, reason: Error) => {
    clearT(state.timer);
    state.transport?.dispose();
    state.transport = null;
    for (const pending of state.evals.values()) {
      clearT(pending.timer);
      pending.reject(reason);
    }
    state.evals.clear();
    if (!state.done) {
      state.done = true;
      state.reject(reason);
    }
  };

  const fail = (state: RunState, error: RuntimeError) => {
    state.handlers.onError?.(error);
    const result: RunResult = {
      id: state.request.id,
      ok: false,
      console: state.console,
      errors: [...state.errors, error],
      helperCalls: state.helperCalls,
      exports: {},
      globals: {},
      durationMs: Math.max(0, now() - state.started),
    };
    state.transport?.dispose();
    state.transport = null;
    for (const pending of state.evals.values()) {
      clearT(pending.timer);
      pending.reject(new Error(error.message));
    }
    state.evals.clear();
    finish(state, result);
  };

  const onMessage = (state: RunState, message: SandboxToHostMessage) => {
    if ("runId" in message && message.runId !== state.request.id) return;
    switch (message.type) {
      case "console":
        if (!state.done) state.console.push(message.entry);
        state.handlers.onConsole?.(message.entry);
        return;
      case "error":
        if (!state.done) state.errors.push(message.error);
        state.handlers.onError?.(message.error);
        return;
      case "helperCall":
        if (!state.done) state.helperCalls.push(message.call);
        state.handlers.onHelperCall?.(message.call);
        return;
      case "storage":
        state.handlers.onStorage?.(message.storage);
        return;
      case "trace":
        if (!state.done && state.request.trace)
          state.trace = appendBatch(state.trace ?? emptyRecording(), message.batch);
        return;
      case "done":
        finish(state, message.result);
        return;
      case "domSnapshot":
      case "callResult":
      case "evalResult": {
        if (message.type === "domSnapshot" && !message.callId) {
          state.handlers.onDomSnapshot?.(message.html);
          return;
        }
        const callId = message.callId!;
        const pending = state.evals.get(callId);
        if (!pending) return;
        state.evals.delete(callId);
        clearT(pending.timer);
        if (message.type === "callResult" && pending.op === "call") {
          pending.resolve({
            op: "call",
            outcome: message.outcome,
            console: message.console,
            helperCalls: message.helperCalls,
          });
        } else if (message.type === "evalResult" && pending.op === "read") {
          pending.resolve(
            message.value === undefined
              ? { op: "read", found: message.found }
              : { op: "read", found: message.found, value: message.value },
          );
        } else if (message.type === "domSnapshot" && pending.op === "domEvents") {
          pending.resolve({
            op: "domEvents",
            html: message.html,
            console: message.console,
            errors: message.errors,
            ...(message.styles ? { styles: message.styles } : {}),
            ...(message.props ? { props: message.props } : {}),
            ...(message.storage ? { storage: message.storage } : {}),
          });
        } else {
          pending.reject(new Error(`The sandbox answered "${pending.op}" with "${message.type}".`));
        }
        return;
      }
      default:
        return;
    }
  };

  const sandbox: Sandbox & { replay(): void } = {
    mode,

    run(request, handlers = {}) {
      if (disposed) return Promise.reject(new Error("This sandbox has been disposed."));
      if (request.mode !== mode) {
        return Promise.reject(
          new TypeError(
            `This sandbox runs "${mode}" code, but the request is for "${request.mode}".`,
          ),
        );
      }
      if (current) teardown(current, new RunCancelledError());

      let resolve!: (r: RunResult) => void;
      let reject!: (e: Error) => void;
      const promise = new Promise<RunResult>((res, rej) => {
        resolve = res;
        reject = rej;
      });
      const state: RunState = {
        request,
        handlers,
        transport: null,
        done: false,
        console: [],
        errors: [],
        helperCalls: [],
        evals: new Map(),
        resolve,
        reject,
        timer: undefined,
        started: now(),
      };
      current = state;

      void (async () => {
        let prepared: ReturnType<typeof prepareRun>;
        try {
          prepared = prepareRun(request);
        } catch (error) {
          teardown(state, error instanceof Error ? error : new Error(String(error)));
          return;
        }
        let transport: Transport;
        try {
          transport = await deps.createTransport({ mode, html: prepared.html, request });
        } catch (error) {
          if (current === state)
            teardown(state, error instanceof Error ? error : new Error(String(error)));
          return;
        }
        if (current !== state || state.done) {
          transport.dispose();
          return;
        }
        state.transport = transport;
        transport.onMessage = (message) => onMessage(state, message);
        transport.onFailure = (reason) =>
          fail(state, { kind: "runtime", name: "Error", message: reason });
        try {
          await transport.ready;
        } catch (error) {
          if (current === state)
            teardown(state, error instanceof Error ? error : new Error(String(error)));
          return;
        }
        if (current !== state || state.done) return;
        const timeoutMs = request.timeoutMs ?? DEFAULT_TIMEOUT_MS;
        state.started = now();
        state.timer = setT(() => {
          if (!state.done) fail(state, timeoutError(timeoutMs));
        }, timeoutMs + HOST_GRACE_MS);
        transport.send({ v: PROTOCOL_VERSION, type: "run", request, program: prepared.program });
      })();

      return promise;
    },

    eval(runId, op) {
      const state = current;
      if (!state || state.request.id !== runId || !state.transport || !state.done) {
        return Promise.reject(
          new Error(`There is no finished run "${runId}" in this sandbox to evaluate against.`),
        );
      }
      const transport = state.transport;
      const callId = randomId();
      const timeoutMs = (state.request.timeoutMs ?? DEFAULT_TIMEOUT_MS) + SETTLE_CAP_MS;
      return new Promise<EvalReply>((resolve, reject) => {
        const timer = setT(() => {
          state.evals.delete(callId);
          const error = timeoutError(timeoutMs);
          transport.dispose();
          if (state.transport === transport) state.transport = null;
          if (op.op === "call")
            resolve({ op: "call", outcome: { ok: false, error }, console: [], helperCalls: [] });
          else reject(new Error(error.message));
        }, timeoutMs);
        state.evals.set(callId, { op: op.op, resolve, reject, timer });
        transport.send({ v: PROTOCOL_VERSION, type: "evalRequest", runId, callId, request: op });
      });
    },

    replay() {
      const state = current;
      if (state?.transport)
        state.transport.send({ v: PROTOCOL_VERSION, type: "replay", runId: state.request.id });
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      if (current) teardown(current, new RunCancelledError("The sandbox was closed."));
      current = null;
    },
  };
  return sandbox;
}
