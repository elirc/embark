/**
 * Replaying a recording (host side, pure): the heap as it was at a step, the objects reachable
 * from the variables shown, the event-loop queues and an explained log, value formatting and
 * the sentences the visualizer announces.
 */
import type {
  HeapObject,
  HeapVersion,
  LoopEvent,
  LoopTask,
  TraceRecording,
  TraceStep,
  TraceValue,
} from "./types";

export interface ReplayIndex {
  recording: TraceRecording;
  /** Versions of each heap object, oldest first. */
  versions: Map<number, HeapVersion[]>;
  tasks: Map<number, LoopTask>;
}

export function indexRecording(recording: TraceRecording): ReplayIndex {
  const versions = new Map<number, HeapVersion[]>();
  for (const version of recording.heap) {
    const list = versions.get(version.id);
    if (list) list.push(version);
    else versions.set(version.id, [version]);
  }
  for (const list of versions.values()) list.sort((a, b) => a.step - b.step);
  const tasks = new Map(recording.tasks.map((t) => [t.id, t]));
  return { recording, versions, tasks };
}

/** Heap object `id` as it was at `step` (undefined before it was first seen). */
export function heapObjectAt(index: ReplayIndex, id: number, step: number): HeapObject | undefined {
  const list = index.versions.get(id);
  if (!list || list.length === 0 || list[0]!.step > step) return undefined;
  let lo = 0;
  let hi = list.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (list[mid]!.step <= step) lo = mid;
    else hi = mid - 1;
  }
  const { step: mutatedAtStep, ...content } = list[lo]!;
  return { ...content, mutatedAtStep, createdAtStep: list[0]!.step };
}

/** The whole heap at `step`: `Record<id, HeapObject>` (SPEC 5.11 memory view data). */
export function heapAt(index: ReplayIndex, step: number): Record<number, HeapObject> {
  const out: Record<number, HeapObject> = {};
  for (const id of index.versions.keys()) {
    const object = heapObjectAt(index, id, step);
    if (object) out[id] = object;
  }
  return out;
}

/** Values held inside a heap object (items, entry values and map keys). */
export function childValues(object: HeapObject): TraceValue[] {
  const out: TraceValue[] = [];
  for (const item of object.items ?? []) out.push(item);
  for (const entry of object.entries ?? []) {
    if (entry.keyValue) out.push(entry.keyValue);
    out.push(entry.value);
  }
  return out;
}

/** Objects reachable from `roots` at `step`, breadth first (functions and classes excluded). */
export function reachableHeap(
  index: ReplayIndex,
  step: number,
  roots: readonly TraceValue[],
  limit = 40,
): HeapObject[] {
  const out: HeapObject[] = [];
  const seen = new Set<number>();
  const queue = roots.filter((v): v is { type: "ref"; id: number } => v.type === "ref");
  for (let i = 0; i < queue.length && out.length < limit; i++) {
    const { id } = queue[i]!;
    if (seen.has(id)) continue;
    seen.add(id);
    const object = heapObjectAt(index, id, step);
    if (!object || object.type === "function" || object.type === "class") continue;
    out.push(object);
    for (const child of childValues(object)) if (child.type === "ref") queue.push(child);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Values in words
// ---------------------------------------------------------------------------

export type HeapLookup = (id: number) => HeapObject | undefined;

const MAX_PREVIEW_ITEMS = 6;

/** A value as a short line of text: `6`, `"hi"`, `[10, 20, 30]`, `Point { x: 1 }`, `ƒ add()`. */
export function formatValue(value: TraceValue, lookup: HeapLookup, depth = 1): string {
  switch (value.type) {
    case "undefined":
    case "null":
      return value.type;
    case "boolean":
      return String(value.value);
    case "number":
      return String(value.value);
    case "string":
      return `${JSON.stringify(value.value)}${value.truncated ? "…" : ""}`;
    case "bigint":
      return `${value.value}n`;
    case "symbol":
    case "special":
      return value.description;
    case "ref": {
      const object = lookup(value.id);
      if (!object) return "(object)";
      return formatObject(object, lookup, depth);
    }
  }
}

function formatObject(object: HeapObject, lookup: HeapLookup, depth: number): string {
  const nested = (v: TraceValue) => {
    if (v.type !== "ref") return formatValue(v, lookup, depth - 1);
    if (depth <= 0) {
      const inner = lookup(v.id);
      if (!inner) return "…";
      if (inner.type === "array") return "[…]";
      if (inner.type === "function") return `ƒ ${inner.name ?? "anonymous"}()`;
      if (inner.type === "class") return `class ${inner.name ?? ""}`.trim();
      return inner.className ? `${inner.className} {…}` : "{…}";
    }
    return formatValue(v, lookup, depth - 1);
  };
  const more = (shown: number, total: number) => (total > shown ? (shown > 0 ? ", …" : "…") : "");
  switch (object.type) {
    case "function":
      return `ƒ ${object.name ?? "anonymous"}()`;
    case "class":
      return `class ${object.name ?? ""}`.trim();
    case "array": {
      const items = (object.items ?? []).slice(0, MAX_PREVIEW_ITEMS).map(nested);
      return `[${items.join(", ")}${more(items.length, object.size ?? items.length)}]`;
    }
    case "set": {
      const items = (object.items ?? []).slice(0, MAX_PREVIEW_ITEMS).map(nested);
      return `Set(${object.size ?? items.length}) {${items.length ? ` ${items.join(", ")}${more(items.length, object.size ?? 0)} ` : ""}}`;
    }
    case "map": {
      const entries = (object.entries ?? [])
        .slice(0, MAX_PREVIEW_ITEMS)
        .map((e) => `${e.keyValue ? nested(e.keyValue) : e.key} => ${nested(e.value)}`);
      return `Map(${object.size ?? entries.length}) {${entries.length ? ` ${entries.join(", ")}${more(entries.length, object.size ?? 0)} ` : ""}}`;
    }
    case "object": {
      const all = object.entries ?? [];
      const entries = all
        .slice(0, MAX_PREVIEW_ITEMS)
        .map(
          (e) =>
            `${/^[A-Za-z_$][\w$]*$/.test(e.key) ? e.key : JSON.stringify(e.key)}: ${nested(e.value)}`,
        );
      const body = entries.length
        ? `{ ${entries.join(", ")}${more(entries.length, all.length + (object.truncated ? 1 : 0))} }`
        : "{}";
      return object.className ? `${object.className} ${body}` : body;
    }
  }
}

/** What kind of thing a value is, in words ("an array", "a number"). */
export function describeKind(value: TraceValue, lookup: HeapLookup): string {
  if (value.type !== "ref") {
    switch (value.type) {
      case "undefined":
      case "null":
        return value.type;
      case "special":
        return "a value";
      default:
        return `a ${value.type}`;
    }
  }
  const object = lookup(value.id);
  if (!object) return "an object";
  switch (object.type) {
    case "array":
      return "an array";
    case "map":
      return "a Map";
    case "set":
      return "a Set";
    case "function":
      return "a function";
    case "class":
      return "a class";
    default:
      return object.className ? `a ${object.className} object` : "an object";
  }
}

// ---------------------------------------------------------------------------
// Steps in words
// ---------------------------------------------------------------------------

export function changedVars(step: TraceStep): { name: string; value: TraceValue }[] {
  const out: { name: string; value: TraceValue }[] = [];
  for (const scope of step.scopes) {
    for (const v of scope.vars) if (v.changed) out.push({ name: v.name, value: v.value });
  }
  return out;
}

/** Short heading for a step: "Line 5", "Calling factorial", "Call stack empty". */
export function describeStep(step: TraceStep, lookup: HeapLookup): string {
  switch (step.event) {
    case "call":
      return `Calling ${step.fn ?? "a function"} (line ${step.line})`;
    case "return":
      return `${step.fn ?? "The function"} returns ${step.returnValue ? formatValue(step.returnValue, lookup, 0) : "undefined"} (line ${step.line})`;
    case "throw":
      return `Error on line ${step.line}: ${step.error?.name ?? "Error"}: ${step.error?.message ?? ""}`;
    case "idle":
      return "The call stack is empty";
    default:
      return `Line ${step.line}`;
  }
}

/** The polite live-region sentence for a step. */
export function announceStep(step: TraceStep, total: number, lookup: HeapLookup): string {
  const parts = [`Step ${step.step + 1} of ${total}.`, `${describeStep(step, lookup)}.`];
  const changed = changedVars(step).slice(0, 3);
  if (changed.length > 0 && step.event !== "throw") {
    parts.push(
      changed.map((c) => `${c.name} is ${formatValue(c.value, lookup, 0)}`).join(", ") + ".",
    );
  }
  return parts.join(" ");
}

// ---------------------------------------------------------------------------
// Event loop
// ---------------------------------------------------------------------------

export interface LoopLogEntry {
  seq: number;
  step: number;
  kind: LoopEvent["kind"];
  task?: LoopTask;
  text: string;
}

export interface LoopState {
  /** The task or microtask running now (null while the stack is empty). */
  running: LoopTask | null;
  /** Microtasks in the queue, first to run first. */
  microtasks: LoopTask[];
  /** Promise reactions and await continuations waiting for their promise to settle. */
  waiting: LoopTask[];
  /** Timers in due order: `ready` once due (in the task queue), otherwise still counting down. */
  tasks: { task: LoopTask; ready: boolean }[];
  /** Everything that happened up to this step, oldest first. */
  log: LoopLogEntry[];
}

/** True when the recording has anything for the event-loop view beyond the script itself. */
export function hasEventLoop(recording: TraceRecording): boolean {
  return recording.tasks.some((t) => t.kind !== "script");
}

function what(task: LoopTask): string {
  return task.kind === "script" ? `the script (${task.label})` : `the ${task.label}`;
}

const queueName = (task: LoopTask) =>
  task.queue === "microtask" ? "microtask queue" : task.queue === "task" ? "task queue" : "script";

/** One event-loop event as a sentence. `after` describes the queues right after it. */
export function explainLoopEvent(
  event: LoopEvent,
  task: LoopTask | undefined,
  after?: { microtasks: number; tasks: number; waiting: number },
): string {
  if (event.kind === "idle") {
    if (!after) return "The call stack is empty.";
    if (after.microtasks > 0)
      return "The call stack is empty, so the event loop runs the next microtask. Every microtask runs before any other task.";
    if (after.tasks > 0)
      return "The call stack and the microtask queue are both empty, so the event loop moves on to the task queue: the next timer callback runs as soon as it is due.";
    if (after.waiting > 0)
      return "The call stack is empty. Nothing is ready yet: callbacks are still waiting for their promises or timers.";
    return "The call stack is empty and both queues are empty: the program has nothing left to run.";
  }
  if (!task) return "";
  const where = task.line ? ` (line ${task.line})` : "";
  switch (event.kind) {
    case "schedule":
      switch (task.kind) {
        case "script":
          return `The browser loads the program and queues ${what(task)}.`;
        case "timeout":
          return `setTimeout${where} hands its callback to a timer. After ${task.delay ?? 0} ms it joins the task queue.`;
        case "interval":
          return `setInterval${where} sets a repeating timer: every ${task.delay ?? 0} ms its callback joins the task queue.`;
        case "microtask":
          return `queueMicrotask${where} puts its callback straight into the microtask queue.`;
        case "await":
          return `await${where} pauses the function. The ${task.label} waits for the awaited value.`;
        default:
          return `.${task.kind}()${where} registers a callback. It waits until its promise settles.`;
      }
    case "enqueue":
      switch (task.kind) {
        case "timeout":
        case "interval":
          return `The timer is due, so the ${task.label} moves into the task queue.`;
        case "microtask":
          return `The ${task.label} is now in the microtask queue.`;
        case "await":
          return `The awaited value is ready, so the ${task.label} moves into the microtask queue.`;
        case "script":
          return `${what(task)} is ready to run.`;
        default:
          return `Its promise has settled, so the ${task.label} moves into the microtask queue.`;
      }
    case "start":
      return task.kind === "script"
        ? `The event loop runs ${what(task)}.`
        : `The event loop takes the ${task.label} from the ${queueName(task)} and runs it.`;
    case "end":
      return `The ${task.kind === "script" ? "script" : task.label} has finished.`;
    case "cancel":
      return `The ${task.label} was cancelled before it ran.`;
    default:
      return "";
  }
}

/** The event loop as it was at `step`. */
export function loopStateAt(index: ReplayIndex, step: number): LoopState {
  const state = new Map<number, "waiting" | "queued" | "running" | "done" | "cancelled">();
  const queuedAt = new Map<number, number>();
  const log: LoopLogEntry[] = [];
  for (const event of index.recording.loop) {
    if (event.step > step) break;
    const task = event.task !== undefined ? index.tasks.get(event.task) : undefined;
    if (task) {
      switch (event.kind) {
        case "schedule":
          state.set(task.id, "waiting");
          break;
        case "enqueue":
          state.set(task.id, "queued");
          queuedAt.set(task.id, event.seq);
          break;
        case "start":
          state.set(task.id, "running");
          break;
        case "end":
          state.set(task.id, "done");
          break;
        case "cancel":
          state.set(task.id, "cancelled");
          break;
        default:
          break;
      }
    }
    let counts: { microtasks: number; tasks: number; waiting: number } | undefined;
    if (event.kind === "idle") {
      counts = { microtasks: 0, tasks: 0, waiting: 0 };
      for (const [id, s] of state) {
        const t = index.tasks.get(id)!;
        if (t.queue === "microtask") {
          if (s === "queued") counts.microtasks++;
          else if (s === "waiting") counts.waiting++;
        } else if (t.queue === "task" && (s === "queued" || s === "waiting")) {
          counts.tasks++;
        }
      }
    }
    const entry: LoopLogEntry = {
      seq: event.seq,
      step: event.step,
      kind: event.kind,
      text: explainLoopEvent(event, task, counts),
    };
    if (task) entry.task = task;
    log.push(entry);
  }

  let running: LoopTask | null = null;
  const microtasks: LoopTask[] = [];
  const waiting: LoopTask[] = [];
  const tasks: { task: LoopTask; ready: boolean }[] = [];
  for (const [id, s] of state) {
    const task = index.tasks.get(id)!;
    if (s === "running") running = task;
    else if (task.queue === "microtask") {
      if (s === "queued") microtasks.push(task);
      else if (s === "waiting") waiting.push(task);
    } else if (task.queue === "task" && (s === "queued" || s === "waiting")) {
      // A 0 ms timer is in the task queue straight away; longer ones count down first.
      tasks.push({ task, ready: s === "queued" || (task.delay ?? 0) === 0 });
    }
  }
  microtasks.sort((a, b) => (queuedAt.get(a.id) ?? 0) - (queuedAt.get(b.id) ?? 0));
  tasks.sort(
    (a, b) =>
      Number(b.ready) - Number(a.ready) ||
      (a.task.due ?? 0) - (b.task.due ?? 0) ||
      a.task.id - b.task.id,
  );
  return { running, microtasks, waiting, tasks, log };
}
