/**
 * Replay helpers (lib/tracer/replay.ts): heap at a step, reachable objects, values in words,
 * step sentences and the event-loop state with its explanations.
 */
import { describe, expect, it } from "vitest";
import { runCode } from "../fixtures/tracer/run-traced";
import { traceExample } from "@/lib/tracer/examples";
import { appendBatch, emptyRecording } from "@/lib/tracer/recording";
import {
  announceStep,
  changedVars,
  describeKind,
  describeStep,
  explainLoopEvent,
  formatValue,
  hasEventLoop,
  heapAt,
  heapObjectAt,
  indexRecording,
  loopStateAt,
  reachableHeap,
  type HeapLookup,
} from "@/lib/tracer/replay";
import type { HeapObject, LoopTask, TraceRecording, TraceValue } from "@/lib/tracer/types";

async function record(id: Parameters<typeof traceExample>[0]): Promise<TraceRecording> {
  const out = await runCode(traceExample(id).files["main.js"]!, { trace: true });
  return out.recording!;
}

const lookupFrom =
  (objects: Record<number, Partial<HeapObject>>): HeapLookup =>
  (id) =>
    objects[id]
      ? ({ id, mutatedAtStep: 0, createdAtStep: 0, ...objects[id] } as HeapObject)
      : undefined;

describe("heap replay", () => {
  it("returns each object as it was at a step", async () => {
    const rec = await record("shared-reference");
    const index = indexRecording(rec);
    const scoresId = 1;
    expect(heapObjectAt(index, scoresId, 0)).toBeUndefined();
    const first = heapObjectAt(index, scoresId, 1)!;
    expect(first).toMatchObject({ type: "array", size: 3, createdAtStep: 1, mutatedAtStep: 1 });
    const pushed = rec.steps.find((s) => s.line === 7)!.step;
    expect(heapObjectAt(index, scoresId, pushed)).toMatchObject({ size: 4, mutatedAtStep: pushed });
    expect(heapObjectAt(index, scoresId, 999)).toMatchObject({ size: 4 });
    const whole = heapAt(index, pushed);
    expect(Object.keys(whole).map(Number).sort()).toEqual([1, 2]);
    expect(whole[2]!.size).toBe(3);
  });

  it("lists objects reachable from the variables, without functions", async () => {
    const out = await runCode(
      `const inner = [1];\nconst outer = { list: inner, again: inner, fn() {} };\nconsole.log(outer);`,
      { trace: true },
    );
    const index = indexRecording(out.recording!);
    const last = out.recording!.steps.at(-1)!;
    const roots = last.scopes.flatMap((s) => s.vars.map((v) => v.value));
    const reachable = reachableHeap(index, last.step, roots);
    expect(reachable.map((o) => o.type)).toEqual(["array", "object"]);
    expect(reachableHeap(index, last.step, roots, 1)).toHaveLength(1);
  });
});

describe("values in words", () => {
  const lookup = lookupFrom({
    1: {
      type: "array",
      items: [
        { type: "number", value: 1 },
        { type: "ref", id: 2 },
      ],
      size: 2,
    },
    2: { type: "object", entries: [{ key: "a", value: { type: "string", value: "x" } }] },
    3: {
      type: "object",
      className: "Point",
      entries: [
        { key: "x", value: { type: "number", value: 1 } },
        { key: "my key", value: { type: "ref", id: 1 } },
      ],
    },
    4: {
      type: "map",
      size: 1,
      entries: [
        { key: '"k"', keyValue: { type: "string", value: "k" }, value: { type: "ref", id: 5 } },
      ],
    },
    5: { type: "function", name: "go" },
    6: {
      type: "set",
      size: 8,
      items: Array.from({ length: 8 }, (_, i) => ({ type: "number", value: i }) as TraceValue),
    },
    7: { type: "class", name: "Shape" },
    8: { type: "map", size: 0, entries: [] },
    9: { type: "set", size: 0, items: [] },
    10: { type: "object", entries: [] },
    11: { type: "array", size: 10, items: [], truncated: true },
  });
  const ref = (id: number): TraceValue => ({ type: "ref", id });

  it("formats primitives", () => {
    expect(formatValue({ type: "undefined" }, lookup)).toBe("undefined");
    expect(formatValue({ type: "null" }, lookup)).toBe("null");
    expect(formatValue({ type: "boolean", value: false }, lookup)).toBe("false");
    expect(formatValue({ type: "number", value: "NaN" }, lookup)).toBe("NaN");
    expect(formatValue({ type: "string", value: "hi" }, lookup)).toBe('"hi"');
    expect(formatValue({ type: "string", value: "ab", truncated: true }, lookup)).toBe('"ab"…');
    expect(formatValue({ type: "bigint", value: "5" }, lookup)).toBe("5n");
    expect(formatValue({ type: "symbol", description: "Symbol(a)" }, lookup)).toBe("Symbol(a)");
    expect(formatValue({ type: "special", description: "Promise" }, lookup)).toBe("Promise");
    expect(formatValue(ref(99), lookup)).toBe("(object)");
  });

  it("formats heap objects one level deep", () => {
    expect(formatValue(ref(1), lookup)).toBe('[1, { a: "x" }]');
    expect(formatValue(ref(1), lookup, 0)).toBe("[1, {…}]");
    expect(formatValue(ref(3), lookup)).toBe('Point { x: 1, "my key": [1, {…}] }');
    expect(formatValue(ref(3), lookup, 0)).toBe('Point { x: 1, "my key": […] }');
    expect(formatValue(ref(4), lookup)).toBe('Map(1) { "k" => ƒ go() }');
    expect(formatValue(ref(5), lookup)).toBe("ƒ go()");
    expect(formatValue(ref(6), lookup)).toBe("Set(8) { 0, 1, 2, 3, 4, 5, … }");
    expect(formatValue(ref(7), lookup)).toBe("class Shape");
    expect(formatValue(ref(8), lookup)).toBe("Map(0) {}");
    expect(formatValue(ref(9), lookup)).toBe("Set(0) {}");
    expect(formatValue(ref(10), lookup)).toBe("{}");
    expect(formatValue(ref(11), lookup)).toBe("[…]");
  });

  it("names kinds of values", () => {
    expect(describeKind({ type: "number", value: 1 }, lookup)).toBe("a number");
    expect(describeKind({ type: "null" }, lookup)).toBe("null");
    expect(describeKind({ type: "special", description: "x" }, lookup)).toBe("a value");
    expect(describeKind(ref(1), lookup)).toBe("an array");
    expect(describeKind(ref(2), lookup)).toBe("an object");
    expect(describeKind(ref(3), lookup)).toBe("a Point object");
    expect(describeKind(ref(4), lookup)).toBe("a Map");
    expect(describeKind(ref(5), lookup)).toBe("a function");
    expect(describeKind(ref(6), lookup)).toBe("a Set");
    expect(describeKind(ref(7), lookup)).toBe("a class");
    expect(describeKind(ref(99), lookup)).toBe("an object");
  });
});

describe("steps in words", () => {
  it("describes calls, returns, statements and the empty stack", async () => {
    const rec = await record("recursion");
    const index = indexRecording(rec);
    const lookup: HeapLookup = (id) => heapObjectAt(index, id, rec.steps.length);
    const call = rec.steps.find((s) => s.event === "call")!;
    expect(describeStep(call, lookup)).toBe("Calling factorial (line 1)");
    const ret = rec.steps.filter((s) => s.event === "return").at(-1)!;
    expect(describeStep(ret, lookup)).toBe("factorial returns 120 (line 5)");
    expect(describeStep(rec.steps[0]!, lookup)).toBe("Line 8");
    expect(describeStep(rec.steps.at(-1)!, lookup)).toBe("The call stack is empty");
    expect(announceStep(call, rec.steps.length, lookup)).toBe(
      `Step ${call.step + 1} of ${rec.steps.length}. Calling factorial (line 1). n is 5.`,
    );
    expect(changedVars(call)).toEqual([{ name: "n", value: { type: "number", value: 5 } }]);
  });

  it("describes the error step", async () => {
    const out = await runCode(`let a = 1;\nnull.x;`, { trace: true });
    const last = out.recording!.steps.at(-1)!;
    const text = describeStep(last, () => undefined);
    expect(text).toMatch(/^Error on line 2: TypeError: /);
    expect(announceStep(last, 3, () => undefined)).not.toMatch(/ a is /);
  });
});

describe("event loop replay", () => {
  it("shows the queues at each step of the prepared example", async () => {
    const rec = await record("event-loop");
    expect(hasEventLoop(rec)).toBe(true);
    const index = indexRecording(rec);
    const kinds = (tasks: LoopTask[]) => tasks.map((t) => t.kind);

    // While the script runs (the step on the last line), the timer, the first then and the
    // microtask are scheduled; the second then waits for its promise.
    const lastScript = rec.steps.find((s) => s.line === 20 && s.event === "statement")!;
    const during = loopStateAt(index, lastScript.step);
    expect(during.running?.kind).toBe("script");
    expect(kinds(during.microtasks)).toEqual(["then", "microtask"]);
    expect(kinds(during.waiting)).toEqual(["then"]);
    expect(during.tasks).toHaveLength(1);

    // Inside the first then callback: it runs; the queued microtask is next; the second then
    // is still waiting.
    const inFirstThen = rec.steps.find((s) => s.line === 9)!;
    const first = loopStateAt(index, inFirstThen.step);
    expect(first.running?.kind).toBe("then");
    expect(kinds(first.microtasks)).toEqual(["microtask"]);
    expect(kinds(first.waiting)).toEqual(["then"]);

    // After it returns, the second then joins the queue behind the microtask.
    const afterFirst = rec.steps.find((s) => s.event === "idle" && s.step > inFirstThen.step)!;
    expect(kinds(loopStateAt(index, afterFirst.step).microtasks)).toEqual(["microtask", "then"]);

    // In the timeout callback both queues are empty.
    const inTimeout = rec.steps.find((s) => s.line === 4)!;
    const timeout = loopStateAt(index, inTimeout.step);
    expect(timeout.running?.kind).toBe("timeout");
    expect(timeout.microtasks).toEqual([]);
    expect(timeout.tasks).toEqual([]);

    // The log explains every event, ending with nothing left to run.
    const end = loopStateAt(index, rec.steps.length - 1);
    expect(end.log.every((e) => e.text.length > 0)).toBe(true);
    expect(end.log.at(-1)!.text).toMatch(/nothing left to run/);
    const texts = end.log.map((e) => e.text).join("\n");
    expect(texts).toMatch(/setTimeout \(line 3\) hands its callback to a timer/);
    expect(texts).toMatch(
      /queueMicrotask \(line 16\) puts its callback straight into the microtask queue/,
    );
    expect(texts).toMatch(
      /Its promise has settled, so the \.then callback moves into the microtask queue/,
    );
    expect(texts).toMatch(/moves on to the task queue/);
  });

  it("explains every kind of event", () => {
    const task = (kind: LoopTask["kind"], extra: Partial<LoopTask> = {}): LoopTask => ({
      id: 1,
      queue:
        kind === "timeout" || kind === "interval"
          ? "task"
          : kind === "script"
            ? "script"
            : "microtask",
      kind,
      label: `${kind} callback`,
      ...extra,
    });
    const ev = (kind: Parameters<typeof explainLoopEvent>[0]["kind"]) => ({
      seq: 1,
      step: 0,
      kind,
      task: 1,
    });
    expect(
      explainLoopEvent(ev("schedule"), task("script", { label: "main.js top-level code" })),
    ).toMatch(/queues the script/);
    expect(explainLoopEvent(ev("schedule"), task("interval", { delay: 50 }))).toMatch(
      /every 50 ms/,
    );
    expect(explainLoopEvent(ev("schedule"), task("await"))).toMatch(/pauses the function/);
    expect(explainLoopEvent(ev("schedule"), task("catch"))).toMatch(/^\.catch\(\) registers/);
    expect(explainLoopEvent(ev("enqueue"), task("timeout"))).toMatch(/timer is due/);
    expect(explainLoopEvent(ev("enqueue"), task("microtask"))).toMatch(
      /now in the microtask queue/,
    );
    expect(explainLoopEvent(ev("enqueue"), task("await"))).toMatch(/awaited value is ready/);
    expect(explainLoopEvent(ev("enqueue"), task("script"))).toMatch(/ready to run/);
    expect(explainLoopEvent(ev("start"), task("script"))).toMatch(/runs the script/);
    expect(explainLoopEvent(ev("start"), task("timeout"))).toMatch(/from the task queue/);
    expect(explainLoopEvent(ev("end"), task("script"))).toBe("The script has finished.");
    expect(explainLoopEvent(ev("cancel"), task("timeout"))).toMatch(/cancelled/);
    expect(explainLoopEvent(ev("start"), undefined)).toBe("");
    const idle = { seq: 1, step: 0, kind: "idle" as const };
    expect(explainLoopEvent(idle, undefined)).toBe("The call stack is empty.");
    expect(explainLoopEvent(idle, undefined, { microtasks: 0, tasks: 0, waiting: 2 })).toMatch(
      /still waiting/,
    );
  });

  it("orders timers by when they are due and marks cancelled ones as gone", async () => {
    const out = await runCode(
      `const slow = setTimeout(() => {}, 30);\nsetTimeout(() => {}, 10);\nconst gone = setTimeout(() => {}, 5);\nclearTimeout(gone);\nconsole.log("end");`,
      { trace: true },
    );
    const rec = out.recording!;
    const index = indexRecording(rec);
    const atEnd = rec.steps.find((s) => s.line === 5)!;
    const state = loopStateAt(index, atEnd.step);
    expect(state.tasks.map((t) => t.task.delay)).toEqual([10, 30]);
    expect(state.tasks.every((t) => !t.ready)).toBe(true);
    expect(state.log.some((e) => e.kind === "cancel")).toBe(true);
  });

  it("a synchronous program has no event-loop view", async () => {
    expect(hasEventLoop(await record("loop"))).toBe(false);
  });
});

describe("assembling batches", () => {
  it("joins batches in order and closes the recording with the final batch", () => {
    const rec = emptyRecording();
    appendBatch(rec, { steps: [], heap: [], tasks: [], loop: [] });
    expect(rec.complete).toBe(false);
    appendBatch(rec, {
      steps: [],
      heap: [],
      tasks: [],
      loop: [],
      final: {
        capped: true,
        maxSteps: 10,
        error: { name: "E", message: "m" },
        heapTruncated: true,
      },
    });
    expect(rec).toMatchObject({ complete: true, capped: true, maxSteps: 10, heapTruncated: true });
    expect(rec.error).toEqual({ name: "E", message: "m" });
  });
});
