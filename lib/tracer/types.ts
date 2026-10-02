/**
 * Shapes of a step-through recording (SPEC 5.11, milestone 7).
 *
 * A traced run produces a `TraceRecording`: one `TraceStep` per executed statement (plus function
 * calls, returns, the final error and "call stack empty" ticks), the heap as a list of object
 * versions (an object gets a new version only when its contents change, so shared references and
 * mutation are visible without copying the whole heap every step), and an event-loop log.
 *
 * Dependency-free: the sandbox runtime imports these types and constants (no Zod in the bundle).
 * The Zod schemas for the host side live in `schema.ts`.
 */

/** Recording stops after this many steps (SPEC 5.11). */
export const MAX_TRACE_STEPS = 2_000;
/** Steps per `trace` message from the sandbox. */
export const TRACE_BATCH_STEPS = 200;
/** Longest string kept in a recorded value; longer ones are cut and marked `truncated`. */
export const TRACE_MAX_STRING = 120;
/** Items, entries or keys kept per array, object, map or set. */
export const TRACE_MAX_ITEMS = 40;
/** Variables kept per scope. */
export const TRACE_MAX_VARS = 60;
/** Heap objects examined per step. */
export const TRACE_MAX_HEAP_PER_STEP = 120;
/** Heap versions kept in total; after this the heap stops updating (rare: huge mutating data). */
export const TRACE_MAX_HEAP_VERSIONS = 40_000;
/** Call stack frames kept per step (the innermost ones). */
export const TRACE_MAX_FRAMES = 40;
/** Event-loop events kept in total. */
export const TRACE_MAX_LOOP_EVENTS = 6_000;

// ---------------------------------------------------------------------------
// Values
// ---------------------------------------------------------------------------

export type TracePrimitive =
  | { type: "undefined" }
  | { type: "null" }
  | { type: "boolean"; value: boolean }
  | { type: "number"; value: number | "NaN" | "Infinity" | "-Infinity" | "-0" }
  | { type: "string"; value: string; truncated?: true }
  | { type: "bigint"; value: string }
  | { type: "symbol"; description: string }
  /** Dates, regular expressions, errors, promises, elements, getters ... described in words. */
  | { type: "special"; description: string };

/** A pointer to a heap object, stable across steps (same object = same id). */
export interface HeapRef {
  type: "ref";
  id: number;
}

export type TraceValue = TracePrimitive | HeapRef;

// ---------------------------------------------------------------------------
// Steps
// ---------------------------------------------------------------------------

export interface TraceVar {
  name: string;
  value: TraceValue;
  /** The value differs from the last time this scope was recorded (or the variable is new). */
  changed: boolean;
}

export type TraceScopeKind = "global" | "function" | "block";

export interface TraceScope {
  kind: TraceScopeKind;
  /** File name (global), function name, or a block label such as "for loop" or "catch". */
  name?: string;
  vars: TraceVar[];
  truncated?: true;
}

export interface TraceFrame {
  /** Activation id: the same call keeps its id while it is on the stack. */
  id: number;
  /** Function name, or the file name for a module's top-level code. */
  fn: string;
  kind: "module" | "function";
  file: string;
  /** Line this frame is executing (for callers: the line of the call they are waiting on). */
  line: number;
  /** Line in the caller where this call happened (absent for callbacks the event loop ran). */
  callSite?: number;
}

/**
 * - statement: about to run the statement at `line`.
 * - call:      a function was entered (`line` is its declaration); parameters are set.
 * - return:    a function is returning `returnValue`.
 * - throw:     an uncaught error stopped the program here; the recording ends.
 * - idle:      the call stack is empty (the module finished or a callback ended).
 */
export type TraceEvent = "statement" | "call" | "return" | "throw" | "idle";

export interface TraceStep {
  step: number;
  /** 1-based line in `file`. */
  line: number;
  /** 1-based column of the statement. */
  column?: number;
  file: string;
  event: TraceEvent;
  /** Innermost scope first, ending with the module (global) scope. */
  scopes: TraceScope[];
  /** Bottom (outermost) frame first; the last frame is the one running. */
  callStack: TraceFrame[];
  /** Frames left out at the bottom of a very deep stack. */
  omittedFrames?: number;
  /** Number of console entries printed before this step (index into `RunResult.console`). */
  console: number;
  /** call / return: the function's name. */
  fn?: string;
  returnValue?: TraceValue;
  error?: { name: string; message: string };
}

// ---------------------------------------------------------------------------
// Heap
// ---------------------------------------------------------------------------

export type HeapKind = "object" | "array" | "map" | "set" | "function" | "class";

export interface HeapContent {
  type: HeapKind;
  /** Class name of an instance (`Book`), absent for plain objects. */
  className?: string;
  /** Function or class name. */
  name?: string;
  /** Objects: own enumerable properties. Maps: `key` is the key in words, `keyValue` the key. */
  entries?: { key: string; value: TraceValue; keyValue?: TraceValue }[];
  /** Arrays and sets. */
  items?: TraceValue[];
  /** Array length, map or set size. */
  size?: number;
  truncated?: true;
}

/** The contents of heap object `id` from step `step` onwards (until its next version). */
export interface HeapVersion extends HeapContent {
  id: number;
  step: number;
}

/** A heap object as the memory view sees it at one step. */
export interface HeapObject extends HeapContent {
  id: number;
  /** Step of the version shown: the object last changed (or was first seen) here. */
  mutatedAtStep: number;
  createdAtStep: number;
}

// ---------------------------------------------------------------------------
// Event loop
// ---------------------------------------------------------------------------

export type LoopQueue = "script" | "task" | "microtask";

export type LoopTaskKind =
  "script" | "timeout" | "interval" | "microtask" | "then" | "catch" | "finally" | "await";

export interface LoopTask {
  id: number;
  queue: LoopQueue;
  kind: LoopTaskKind;
  /** What runs, in words: "setTimeout callback", ".then callback", "main.js top-level code". */
  label: string;
  /** Where it was scheduled. */
  line?: number;
  file?: string;
  /** Timers: the delay asked for, in ms. */
  delay?: number;
  /** Timers: run-clock time (ms) when it becomes due. */
  due?: number;
}

/**
 * - schedule: a callback was handed to the browser (a timer started, a reaction registered).
 * - enqueue:  it moved into its queue (the timer is due, the promise settled).
 * - start:    the event loop took it from the queue and runs it.
 * - end:      it finished.
 * - cancel:   clearTimeout / clearInterval.
 * - idle:     the call stack is empty.
 */
export type LoopEventKind = "schedule" | "enqueue" | "start" | "end" | "cancel" | "idle";

export interface LoopEvent {
  seq: number;
  /** Index of the first step recorded after this event (the event shows from that step on). */
  step: number;
  kind: LoopEventKind;
  task?: number;
}

// ---------------------------------------------------------------------------
// Recording and transport
// ---------------------------------------------------------------------------

export interface TraceErrorInfo {
  name: string;
  message: string;
  line?: number;
  file?: string;
  /** Step that shows the error. Absent when the recording was already capped. */
  step?: number;
}

export interface TraceFinal {
  capped: boolean;
  maxSteps: number;
  error?: TraceErrorInfo;
  /** The heap stopped updating at TRACE_MAX_HEAP_VERSIONS. */
  heapTruncated?: boolean;
}

/** What the sandbox posts in each `trace` message. */
export interface TraceBatch {
  steps: TraceStep[];
  heap: HeapVersion[];
  tasks: LoopTask[];
  loop: LoopEvent[];
  /** Present on the last batch of a run. */
  final?: TraceFinal;
}

/** `RunResult.trace` for a run with `trace: true`. */
export interface TraceRecording {
  version: 1;
  steps: TraceStep[];
  heap: HeapVersion[];
  tasks: LoopTask[];
  loop: LoopEvent[];
  /** More than `maxSteps` steps ran; recording stopped at the cap. */
  capped: boolean;
  maxSteps: number;
  /** The sandbox sent its last batch (false when the run timed out or was torn down). */
  complete: boolean;
  error?: TraceErrorInfo;
  heapTruncated?: boolean;
}
