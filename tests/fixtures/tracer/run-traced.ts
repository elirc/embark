/**
 * Runs learner code in a fresh Node `vm` realm, either as written or instrumented with the
 * tracer and recorded by the real recorder (`lib/tracer/runtime.ts`), so unit tests can compare
 * the two and assert key frames without a browser.
 *
 * The module body runs inside `(async function () { "use strict"; ... })` on line 1, so line
 * numbers match and top-level `await` works. Timers are the host's, wrapped so a throwing
 * callback is recorded instead of crashing the test process.
 */
import vm from "node:vm";
import { inspect } from "node:util";
import { instrumentSource } from "@/lib/tracer/instrument";
import { appendBatch, emptyRecording } from "@/lib/tracer/recording";
import { installTracer } from "@/lib/tracer/runtime";
import type { TraceBatch, TraceRecording } from "@/lib/tracer/types";

export interface Outcome {
  console: string[];
  error?: { name: string; message: string; line?: number };
  /** Errors thrown by timer callbacks (the run continues, as in the sandbox). */
  callbackErrors: string[];
  recording?: TraceRecording;
  batches: TraceBatch[];
  code: string;
}

export interface RunOptions {
  trace?: boolean;
  maxSteps?: number;
  batchSteps?: number;
  file?: string;
}

const format = (args: unknown[]) =>
  args
    .map((a) => (typeof a === "string" ? a : inspect(a, { depth: 4, breakLength: Infinity })))
    .join(" ");

function lineOf(error: unknown, file: string): number | undefined {
  const stack = (error as { stack?: unknown })?.stack;
  if (typeof stack !== "string") return undefined;
  const m = new RegExp(`${file.replace(/\./g, "\\.")}:(\\d+):(\\d+)`).exec(stack);
  return m ? Number(m[1]) : undefined;
}

export async function runCode(source: string, options: RunOptions = {}): Promise<Outcome> {
  const file = options.file ?? "main.js";
  const logs: string[] = [];
  const callbackErrors: string[] = [];
  let pending = 0;
  const describe = (e: unknown) =>
    e && typeof e === "object" && "name" in e && "message" in e
      ? `${String((e as Error).name)}: ${String((e as Error).message)}`
      : `Uncaught ${String(e)}`;
  const guard = (fn: (...a: unknown[]) => unknown, args: unknown[], once: boolean) => () => {
    if (once) pending--;
    try {
      fn(...args);
    } catch (error) {
      callbackErrors.push(describe(error));
    }
  };
  const timers = new Map<unknown, boolean>();
  const consoleObject = {
    log: (...a: unknown[]) => logs.push(format(a)),
    info: (...a: unknown[]) => logs.push(format(a)),
    warn: (...a: unknown[]) => logs.push(`warn: ${format(a)}`),
    error: (...a: unknown[]) => logs.push(`error: ${format(a)}`),
  };
  const sandbox = {
    console: consoleObject,
    setTimeout: (fn: (...a: unknown[]) => unknown, ms?: number, ...args: unknown[]) => {
      pending++;
      const id = setTimeout(guard(fn, args, true), Math.min(Number(ms) || 0, 50));
      timers.set(id, true);
      return id;
    },
    clearTimeout: (id: ReturnType<typeof setTimeout>) => {
      if (timers.get(id)) {
        timers.delete(id);
        pending--;
      }
      clearTimeout(id);
    },
    setInterval: (fn: (...a: unknown[]) => unknown, ms?: number, ...args: unknown[]) =>
      setInterval(guard(fn, args, false), Math.max(1, Math.min(Number(ms) || 0, 20))),
    clearInterval: (id: ReturnType<typeof setInterval>) => clearInterval(id),
    queueMicrotask: (fn: () => void) => queueMicrotask(fn),
  };
  const context = vm.createContext(sandbox);
  const g = vm.runInContext("globalThis", context) as typeof globalThis;

  const batches: TraceBatch[] = [];
  let recording: TraceRecording | undefined;
  let handle: ReturnType<typeof installTracer> | undefined;
  let code = source;
  if (options.trace) {
    code = instrumentSource(source, file).code;
    recording = emptyRecording();
    const started = Date.now();
    handle = installTracer(g, {
      post: (batch) => {
        batches.push(batch);
        appendBatch(recording!, structuredClone(batch));
      },
      consoleCount: () => logs.length,
      now: () => Date.now() - started,
      maxSteps: options.maxSteps,
      batchSteps: options.batchSteps,
    });
  }

  const outcome: Outcome = { console: logs, callbackErrors, batches, code };
  try {
    const body = vm.runInContext(`(async function () { "use strict";${code}\n})`, context, {
      filename: file,
    }) as () => Promise<void>;
    await body();
  } catch (error) {
    const e = error as { name?: unknown; message?: unknown };
    outcome.error = {
      name: typeof e?.name === "string" ? e.name : "Error",
      message: typeof e?.message === "string" ? e.message : String(error),
    };
    const line = lineOf(error, file);
    if (line !== undefined) outcome.error.line = line;
    handle?.error({ ...outcome.error, file });
  }
  // Let timers and microtasks finish (timers are capped at 50 ms above).
  for (let i = 0; i < 200 && (pending > 0 || i < 3); i++) {
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  handle?.finish();
  if (recording) outcome.recording = recording;
  return outcome;
}
