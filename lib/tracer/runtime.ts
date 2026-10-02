/**
 * The step-through recorder (SPEC 5.11). Runs inside the sandbox next to the learner's code,
 * which `instrument.ts` rewrote to call it through the global `__hoist$tr`.
 *
 * It keeps
 * - scope frames: one object per module, function call and block instance, linked to their
 *   lexical parent and holding getters for the scope's bindings (read at every step);
 * - activations: the call stack, pushed by `fn`, popped by `x` (or by `aw` / `yd` when a function
 *   suspends), repaired at the next step when an exception skipped a pop;
 * - the event-loop log: tasks and microtasks with schedule / enqueue / start / end events
 *   (`event-loop.ts` patches timers and promises and reports here);
 * - the steps and heap versions not yet sent, posted to the host in batches.
 *
 * Recording stops at `maxSteps` (capped), at the first uncaught error (`error`), or when the run
 * finishes (`finish`). After that every call only passes its value through, so the program runs
 * on with the same behaviour and almost no overhead.
 *
 * Dependency-free: bundled into the sandbox runtime.
 */
import { GLOBALS } from "@/lib/runner/constants";
import {
  MAX_TRACE_STEPS,
  TRACE_BATCH_STEPS,
  TRACE_MAX_FRAMES,
  TRACE_MAX_LOOP_EVENTS,
  TRACE_MAX_VARS,
  type HeapVersion,
  type LoopEvent,
  type LoopEventKind,
  type LoopTask,
  type TraceBatch,
  type TraceErrorInfo,
  type TraceEvent,
  type TraceFrame,
  type TraceScope,
  type TraceStep,
  type TraceVar,
} from "./types";
import { captureBuiltins, HeapTracker, valueKey } from "./values";
import { installEventLoop } from "./event-loop";

/** `T.fn` flags (kept equal to the constants in `instrument.ts`). */
const FN_ASYNC = 1;
const FN_GENERATOR = 2;
const FN_NO_FINALLY = 4;

export interface CallerLocation {
  file?: string;
  line?: number;
}

export interface RecorderEnv {
  /** Send a batch to the host (the executor wraps it in a `trace` message). */
  post(batch: TraceBatch): void;
  /** Console entries printed so far. */
  consoleCount(): number;
  /** Run-clock milliseconds (fake time under the fake clock), for timer due times. */
  now?(): number;
  /**
   * Where the learner's code called a patched API (then, setTimeout, ...), or null when the
   * caller is not learner code (the runtime's or a helper's own plumbing).
   */
  learnerCaller?(): CallerLocation | null;
  maxSteps?: number;
  batchSteps?: number;
  /** Patch timers and promises for the event-loop log (default true). */
  eventLoop?: boolean;
}

interface Activation {
  id: number;
  kind: "module" | "function";
  name: string;
  file: string;
  /** Line it is executing. */
  line: number;
  endLine: number;
  callSite?: number;
  async: boolean;
  gen: boolean;
  noFinally: boolean;
  returned: boolean;
  ended: boolean;
  suspended: boolean;
  /** Await continuation scheduled, waiting to resume. */
  pendingCont?: number;
  /** Await continuation running now. */
  contTask?: number;
  /** Module: its top-level "script" task. */
  scriptTask?: number;
}

export interface Frame {
  kind: "module" | "function" | "block";
  name: string;
  parent: Frame | null;
  act: Activation;
  file: string;
  names: readonly string[];
  getters: readonly (() => unknown)[];
  /** valueKey of each binding when this scope was last recorded. */
  last: (string | undefined)[];
}

type TaskState = "waiting" | "queued" | "running" | "done" | "cancelled";

const DUMMY_ACT: Activation = {
  id: 0,
  kind: "function",
  name: "",
  file: "",
  line: 0,
  endLine: 0,
  async: false,
  gen: false,
  noFinally: false,
  returned: false,
  ended: false,
  suspended: false,
};
const DUMMY: Frame = {
  kind: "block",
  name: "",
  parent: null,
  act: DUMMY_ACT,
  file: "",
  names: [],
  getters: [],
  last: [],
};

export type TaskMeta = Omit<LoopTask, "id">;

export class Recorder {
  readonly heap: HeapTracker;
  private readonly maxSteps: number;
  private readonly batchSteps: number;
  private stack: Activation[] = [];
  private stepCount = 0;
  private actIds = 0;
  private taskIds = 0;
  private loopSeq = 0;
  private loopCount = 0;
  private steps: TraceStep[] = [];
  private heapVersions: HeapVersion[] = [];
  private tasks: LoopTask[] = [];
  private loop: LoopEvent[] = [];
  private readonly taskState = new Map<number, TaskState>();
  private readonly running: number[] = [];
  private lastStep: TraceStep | null = null;
  private globalFrame: Frame | null = null;
  private capped = false;
  private stopped = false;
  private closed = false;
  private errorInfo?: TraceErrorInfo;
  /** Set by the event-loop patches: learn when an awaited native promise settles. */
  watchPromise?: (value: unknown, task: number) => boolean;
  /** Set by the event-loop patches: is `value` a native promise of this realm? */
  isPromise?: (value: unknown) => boolean;

  constructor(
    private readonly env: RecorderEnv,
    g: typeof globalThis,
  ) {
    this.heap = new HeapTracker(captureBuiltins(g));
    this.maxSteps = env.maxSteps ?? MAX_TRACE_STEPS;
    this.batchSteps = env.batchSteps ?? TRACE_BATCH_STEPS;
  }

  /** Recording has ended (cap, error or finish): calls only pass values through. */
  get off(): boolean {
    return this.capped || this.stopped || this.closed;
  }

  /** Steps recorded so far. */
  get recorded(): number {
    return this.stepCount;
  }

  now(): number {
    try {
      return this.env.now?.() ?? 0;
    } catch {
      return 0;
    }
  }

  /** The learner call site of a patched API, or null when the runtime itself called it. */
  learnerCaller(): CallerLocation | null {
    try {
      return this.env.learnerCaller ? this.env.learnerCaller() : {};
    } catch {
      return null;
    }
  }

  // -------------------------------------------------------------------------
  // Scopes and the call stack (called by instrumented code)
  // -------------------------------------------------------------------------

  private activation(
    kind: Activation["kind"],
    name: string,
    file: string,
    line: number,
    endLine: number,
    flags: number,
  ): Activation {
    return {
      id: ++this.actIds,
      kind,
      name,
      file,
      line,
      endLine,
      async: (flags & FN_ASYNC) !== 0,
      gen: (flags & FN_GENERATOR) !== 0,
      noFinally: (flags & FN_NO_FINALLY) !== 0,
      returned: false,
      ended: false,
      suspended: false,
    };
  }

  /** Module start. */
  m(file: string, names: readonly string[], getters: readonly (() => unknown)[]): Frame {
    if (this.off) return DUMMY;
    const act = this.activation("module", file, file, 1, 1, FN_ASYNC);
    if (this.stack.length === 0 && this.running.length === 0) {
      const id = this.schedule({
        queue: "script",
        kind: "script",
        label: `${file} top-level code`,
        file,
        line: 1,
      });
      this.start(id);
      act.scriptTask = id;
    }
    this.stack.push(act);
    const frame: Frame = {
      kind: "module",
      name: file,
      parent: null,
      act,
      file,
      names,
      getters,
      last: [],
    };
    this.globalFrame = frame;
    return frame;
  }

  /** Module end (after its last statement). */
  me(frame: Frame): void {
    if (this.off || frame === DUMMY) return;
    const act = frame.act;
    this.ensure(act);
    this.pop(act);
    const task = act.contTask ?? act.scriptTask;
    act.contTask = undefined;
    if (task !== undefined && this.taskState.get(task) === "running") this.end(task);
    else if (this.stack.length === 0) this.idle();
  }

  /** Block scope. */
  b(
    parent: Frame,
    name: string,
    names: readonly string[],
    getters: readonly (() => unknown)[],
  ): Frame {
    if (this.off || parent === DUMMY) return DUMMY;
    return {
      kind: "block",
      name,
      parent,
      act: parent.act,
      file: parent.file,
      names,
      getters,
      last: [],
    };
  }

  /** Function entry: push a call-stack frame. */
  fn(parent: Frame, name: string, line: number, endLine: number, flags: number): Frame {
    if (this.off || parent === DUMMY) return DUMMY;
    const act = this.activation("function", name, parent.file, line, endLine, flags);
    const caller = this.stack[this.stack.length - 1];
    if (caller) act.callSite = caller.line;
    this.stack.push(act);
    return {
      kind: "function",
      name,
      parent,
      act,
      file: parent.file,
      names: [],
      getters: [],
      last: [],
    };
  }

  /** Function scope ready (parameters bound): record the "call" step. */
  c(frame: Frame, names: readonly string[], getters: readonly (() => unknown)[]): void {
    if (this.off || frame === DUMMY) return;
    frame.names = names;
    frame.getters = getters;
    this.ensure(frame.act);
    this.snapshot("call", frame, frame.act.line, undefined, { fn: frame.act.name });
  }

  /** Statement step. */
  s(frame: Frame, line: number, column: number): void {
    if (this.off || frame === DUMMY) return;
    this.ensure(frame.act);
    frame.act.line = line;
    this.snapshot("statement", frame, line, column);
  }

  /** `return value`. */
  r<V>(frame: Frame, line: number, value: V): V {
    if (this.off || frame === DUMMY) return value;
    const act = frame.act;
    this.ensure(act);
    act.line = line;
    act.returned = true;
    this.snapshot("return", frame, line, undefined, { fn: act.name, returnValue: value });
    if (act.noFinally) this.exit(act);
    return value;
  }

  /** The body ran to its end without `return`. */
  e(frame: Frame): void {
    if (this.off || frame === DUMMY) return;
    this.ensure(frame.act);
    frame.act.ended = true;
  }

  /** Function exit (finally): implicit return step, pop the frame. */
  x(frame: Frame): void {
    if (this.off || frame === DUMMY) return;
    const act = frame.act;
    if (act.noFinally && act.returned) return;
    this.ensure(act);
    if (act.ended && !act.returned) {
      act.line = act.endLine;
      this.snapshot("return", frame, act.endLine, undefined, {
        fn: act.name,
        returnValue: undefined,
      });
    }
    this.exit(act);
  }

  /** Before `await`: the function suspends; its continuation waits for `value`. */
  aw<V>(frame: Frame, line: number, value: V): V {
    if (this.off || frame === DUMMY) return value;
    const act = frame.act;
    this.ensure(act);
    act.line = line;
    const label =
      act.kind === "module"
        ? `rest of ${act.name} after await`
        : `rest of ${act.name}() after await`;
    const id = this.schedule({ queue: "microtask", kind: "await", label, line, file: act.file });
    const isObject = (typeof value === "object" && value !== null) || typeof value === "function";
    if (!isObject) this.enqueue(id);
    else this.watchPromise?.(value, id);
    const runningTask = act.contTask ?? act.scriptTask;
    act.contTask = undefined;
    act.scriptTask = undefined;
    this.pop(act);
    act.suspended = true;
    act.pendingCont = id;
    if (runningTask !== undefined && this.taskState.get(runningTask) === "running")
      this.end(runningTask);
    return value;
  }

  /** After `await`: the function resumes as a microtask, on an empty stack. */
  ar<V>(frame: Frame, value: V): V {
    if (this.off || frame === DUMMY) return value;
    this.resume(frame.act);
    return value;
  }

  /** Before `yield`. */
  yd<V>(frame: Frame, line: number, value: V): V {
    if (this.off || frame === DUMMY) return value;
    const act = frame.act;
    this.ensure(act);
    act.line = line;
    this.pop(act);
    act.suspended = true;
    return value;
  }

  /** After `yield`: resumed by whoever called `next()`. */
  yr<V>(frame: Frame, value: V): V {
    if (this.off || frame === DUMMY) return value;
    const act = frame.act;
    if (!this.stack.includes(act)) this.stack.push(act);
    act.suspended = false;
    return value;
  }

  private resume(act: Activation): void {
    const id = act.pendingCont;
    act.pendingCont = undefined;
    if (id !== undefined) {
      this.start(id);
      act.contTask = id;
    } else {
      this.stack.length = 0;
    }
    this.stack.push(act);
    act.suspended = false;
  }

  /** Make `act` the running frame, repairing the stack after exceptions or resumptions. */
  private ensure(act: Activation): void {
    const top = this.stack[this.stack.length - 1];
    if (top === act) return;
    const index = this.stack.lastIndexOf(act);
    if (index >= 0) {
      // Frames above were left by an exception that skipped their exit.
      this.stack.length = index + 1;
      return;
    }
    if (act.suspended && act.async) {
      this.resume(act);
      return;
    }
    act.suspended = false;
    this.stack.push(act);
  }

  private pop(act: Activation): void {
    const index = this.stack.lastIndexOf(act);
    if (index >= 0) this.stack.length = index;
  }

  private exit(act: Activation): void {
    this.pop(act);
    const cont = act.contTask;
    act.contTask = undefined;
    if (cont !== undefined && this.taskState.get(cont) === "running") this.end(cont);
  }

  // -------------------------------------------------------------------------
  // Snapshots
  // -------------------------------------------------------------------------

  private readScope(frame: Frame, roots: object[]): TraceScope {
    const vars: TraceVar[] = [];
    const { names, getters } = frame;
    for (let i = 0; i < names.length; i++) {
      if (vars.length >= TRACE_MAX_VARS) break;
      let raw: unknown;
      try {
        raw = getters[i]!();
      } catch {
        // Temporal dead zone: declared further down, not created yet.
        frame.last[i] = undefined;
        continue;
      }
      const value = this.heap.value(raw, roots);
      const key = valueKey(value);
      vars.push({ name: names[i]!, value, changed: frame.last[i] !== key });
      frame.last[i] = key;
    }
    const scope: TraceScope = {
      kind: frame.kind === "module" ? "global" : frame.kind,
      name: frame.name,
      vars,
    };
    if (names.length > TRACE_MAX_VARS) scope.truncated = true;
    return scope;
  }

  private frames(): { frames: TraceFrame[]; omitted: number } {
    const all = this.stack;
    const from = Math.max(0, all.length - TRACE_MAX_FRAMES);
    const frames: TraceFrame[] = [];
    for (let i = from; i < all.length; i++) {
      const a = all[i]!;
      const f: TraceFrame = { id: a.id, fn: a.name, kind: a.kind, file: a.file, line: a.line };
      if (a.callSite !== undefined) f.callSite = a.callSite;
      frames.push(f);
    }
    return { frames, omitted: from };
  }

  private snapshot(
    event: TraceEvent,
    frame: Frame,
    line: number,
    column: number | undefined,
    extra?: { fn?: string; returnValue?: unknown },
    at?: { line: number; file: string },
  ): void {
    if (this.stepCount >= this.maxSteps) {
      this.capped = true;
      return;
    }
    const index = this.stepCount;
    const roots: object[] = [];
    const scopes: TraceScope[] = [];
    for (let f: Frame | null = frame; f; f = f.parent) scopes.push(this.readScope(f, roots));
    const { frames, omitted } = this.frames();
    const step: TraceStep = {
      step: index,
      line: at?.line ?? line,
      file: at?.file ?? frame.file,
      event,
      scopes,
      callStack: frames,
      console: this.consoleCount(),
    };
    if (omitted > 0) step.omittedFrames = omitted;
    if (column !== undefined) step.column = column + 1;
    if (extra?.fn !== undefined) step.fn = extra.fn;
    if (extra && "returnValue" in extra)
      step.returnValue = this.heap.value(extra.returnValue, roots);
    this.heap.walk(roots, index, this.heapVersions);
    this.steps.push(step);
    this.stepCount++;
    this.lastStep = step;
    if (this.steps.length >= this.batchSteps) this.flush();
  }

  private consoleCount(): number {
    try {
      return this.env.consoleCount();
    } catch {
      return 0;
    }
  }

  /** The call stack is empty: record an "idle" step showing the global scope. */
  private idle(): void {
    if (this.off) return;
    this.event("idle");
    const last = this.lastStep;
    if (!this.globalFrame || !last || last.event === "idle") return;
    this.snapshot("idle", this.globalFrame, last.line, undefined, undefined, {
      line: last.line,
      file: last.file,
    });
  }

  // -------------------------------------------------------------------------
  // Event loop (called by event-loop.ts and the await hooks)
  // -------------------------------------------------------------------------

  private event(kind: LoopEventKind, task?: number): void {
    if (this.off || this.loopCount >= TRACE_MAX_LOOP_EVENTS) return;
    this.loopCount++;
    const event: LoopEvent = { seq: ++this.loopSeq, step: this.stepCount, kind };
    if (task !== undefined) event.task = task;
    this.loop.push(event);
  }

  /** A callback was handed to the platform. Returns its task id. */
  schedule(meta: TaskMeta): number {
    const id = ++this.taskIds;
    if (this.off) return id;
    const task: LoopTask = { id, ...meta };
    if (task.line === undefined && this.lastStep) {
      task.line = this.lastStep.line;
      task.file = this.lastStep.file;
    }
    this.tasks.push(task);
    this.taskState.set(id, "waiting");
    this.event("schedule", id);
    return id;
  }

  /** It moved into its queue. */
  enqueue(id: number): void {
    if (this.taskState.get(id) !== "waiting") return;
    this.taskState.set(id, "queued");
    this.event("enqueue", id);
  }

  /** The event loop runs it now; the call stack starts empty. */
  start(id: number): void {
    const state = this.taskState.get(id);
    if (state === "waiting") this.enqueue(id);
    if (state === undefined) return;
    this.taskState.set(id, "running");
    this.running.push(id);
    this.stack.length = 0;
    this.event("start", id);
  }

  /** It finished. */
  end(id: number): void {
    if (this.taskState.get(id) !== "running") return;
    this.taskState.set(id, "done");
    const index = this.running.lastIndexOf(id);
    if (index >= 0) this.running.splice(index, 1);
    this.event("end", id);
    if (this.stack.length === 0) this.idle();
  }

  /** clearTimeout / clearInterval. */
  cancel(id: number): void {
    const state = this.taskState.get(id);
    if (state !== "waiting" && state !== "queued") return;
    this.taskState.set(id, "cancelled");
    this.event("cancel", id);
  }

  /** An interval fired and waits for its next turn. */
  reschedule(id: number): void {
    if (this.taskState.get(id) !== "done") return;
    this.taskState.set(id, "waiting");
    this.event("schedule", id);
  }

  // -------------------------------------------------------------------------
  // Executor hooks
  // -------------------------------------------------------------------------

  /** An uncaught error: record the error step and stop recording. */
  error(error: { name: string; message: string; line?: number; file?: string }): void {
    if (this.closed || this.stopped) return;
    const info: TraceErrorInfo = { name: error.name, message: error.message };
    if (error.line !== undefined) info.line = error.line;
    if (error.file !== undefined) info.file = error.file;
    const last = this.lastStep;
    if (!this.capped && last && this.stepCount < this.maxSteps) {
      const step: TraceStep = {
        step: this.stepCount,
        line: error.line ?? last.line,
        file: error.file ?? last.file,
        event: "throw",
        scopes: last.scopes.map((s) => ({
          ...s,
          vars: s.vars.map((v) => ({ ...v, changed: false })),
        })),
        callStack: last.callStack,
        console: this.consoleCount(),
        error: { name: error.name, message: error.message },
      };
      if (last.omittedFrames) step.omittedFrames = last.omittedFrames;
      this.steps.push(step);
      info.step = this.stepCount;
      this.stepCount++;
      this.lastStep = step;
    }
    this.errorInfo = info;
    this.stopped = true;
  }

  /** Send whatever is pending. `final` closes the recording. */
  flush(final = false): void {
    if (
      !final &&
      this.steps.length === 0 &&
      this.heapVersions.length === 0 &&
      this.loop.length === 0
    )
      return;
    const batch: TraceBatch = {
      steps: this.steps,
      heap: this.heapVersions,
      tasks: this.tasks,
      loop: this.loop,
    };
    if (final) {
      batch.final = { capped: this.capped, maxSteps: this.maxSteps };
      if (this.errorInfo) batch.final.error = this.errorInfo;
      if (this.heap.truncated) batch.final.heapTruncated = true;
    }
    this.steps = [];
    this.heapVersions = [];
    this.tasks = [];
    this.loop = [];
    this.env.post(batch);
  }

  /** The run is over: send the last batch; later calls pass through. */
  finish(): void {
    if (this.closed) return;
    this.flush(true);
    this.closed = true;
  }
}

export interface TracerHandle {
  recorder: Recorder;
  error(error: { name: string; message: string; line?: number; file?: string }): void;
  finish(): void;
}

/** Create the recorder, expose it as `__hoist$tr` and patch the event loop (sandbox side). */
export function installTracer(g: typeof globalThis, env: RecorderEnv): TracerHandle {
  const recorder = new Recorder(env, g);
  Object.defineProperty(g, GLOBALS.trace, {
    value: recorder,
    writable: false,
    configurable: true,
    enumerable: false,
  });
  if (env.eventLoop !== false) installEventLoop(g, recorder);
  return {
    recorder,
    error: (error) => recorder.error(error),
    finish: () => recorder.finish(),
  };
}
