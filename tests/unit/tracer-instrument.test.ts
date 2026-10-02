/**
 * The step-through tracer (milestone 7): instrumentation + the real recorder, run in Node `vm`
 * realms (tests/fixtures/tracer/run-traced.ts).
 *
 * - The five prepared examples produce the key frames the visualizer relies on.
 * - Instrumentation never changes what a program prints or throws (a corpus of snippets).
 * - Recording stops at 2,000 steps; line numbers are the learner's.
 */
import { describe, expect, it } from "vitest";
import { parse } from "acorn";
import { runCode } from "../fixtures/tracer/run-traced";
import { traceExample } from "@/lib/tracer/examples";
import { instrumentSource } from "@/lib/tracer/instrument";
import { TraceRecordingSchema } from "@/lib/tracer/schema";
import type { HeapVersion, TraceRecording, TraceStep, TraceValue } from "@/lib/tracer/types";

const source = (id: Parameters<typeof traceExample>[0]) => traceExample(id).files["main.js"]!;

function varOf(step: TraceStep, name: string): TraceValue | undefined {
  for (const scope of step.scopes) {
    const found = scope.vars.find((v) => v.name === name);
    if (found) return found.value;
  }
  return undefined;
}

const num = (value: TraceValue | undefined) =>
  value && value.type === "number" ? value.value : undefined;

function heapAt(rec: TraceRecording, id: number, step: number): HeapVersion | undefined {
  let found: HeapVersion | undefined;
  for (const v of rec.heap) if (v.id === id && v.step <= step) found = v;
  return found;
}

async function traced(code: string, options: Parameters<typeof runCode>[1] = {}) {
  const out = await runCode(code, { trace: true, ...options });
  const rec = out.recording!;
  expect(TraceRecordingSchema.safeParse(rec).success).toBe(true);
  expect(rec.complete).toBe(true);
  return { out, rec };
}

describe("prepared examples", () => {
  it("loop: sum changes to 1, 3, 6, 10, 15 on five steps", async () => {
    const { out, rec } = await traced(source("loop"));
    expect(out.console).toEqual(["The total is 15"]);
    const changes = rec.steps
      .filter((s) => s.scopes.some((sc) => sc.vars.some((v) => v.name === "sum" && v.changed)))
      .map((s) => num(varOf(s, "sum")));
    // The first change is the declaration (0); then one per pass through the loop.
    expect(changes).toEqual([0, 1, 3, 6, 10, 15]);
    expect(changes.slice(1)).toHaveLength(5);
    // The loop variable lives in the loop body's own scope.
    const inLoop = rec.steps.find((s) => s.scopes[0]?.name === "for...of loop")!;
    expect(inLoop.scopes.map((s) => s.kind)).toEqual(["block", "global"]);
    expect(num(varOf(inLoop, "n"))).toBe(1);
    // The loop header is shown once per iteration (plus once when the loop starts).
    expect(rec.steps.filter((s) => s.line === 4)).toHaveLength(6);
    const last = rec.steps.at(-1)!;
    expect(last.event).toBe("idle");
    expect(last.callStack).toEqual([]);
    expect(last.console).toBe(1);
  });

  it("closure: count lives in makeCounter's scope and persists across calls", async () => {
    const { out, rec } = await traced(source("closure"));
    expect(out.console).toEqual(["1", "2", "3"]);
    const returns = rec.steps.filter((s) => s.event === "return" && s.fn === "increment");
    expect(returns.map((s) => num(s.returnValue))).toEqual([1, 2, 3]);
    for (const [i, step] of returns.entries()) {
      // increment's own scope, then the enclosing makeCounter scope holding count, then global.
      expect(step.scopes.map((s) => s.name)).toEqual(["increment", "makeCounter", "main.js"]);
      expect(step.scopes[1]!.kind).toBe("function");
      expect(num(step.scopes[1]!.vars.find((v) => v.name === "count")?.value)).toBe(i + 1);
      // makeCounter itself is no longer on the call stack.
      expect(step.callStack.map((f) => f.fn)).toEqual(["main.js", "increment"]);
    }
    // The second call starts from the count the first call left behind.
    const secondCall = rec.steps.filter((s) => s.event === "call" && s.fn === "increment")[1]!;
    expect(num(varOf(secondCall, "count"))).toBe(1);
  });

  it("recursion: the stack grows to five factorial frames, then unwinds with return values", async () => {
    const { out, rec } = await traced(source("recursion"));
    expect(out.console).toEqual(["5! = 120"]);
    const depth = (s: TraceStep) => s.callStack.filter((f) => f.fn === "factorial").length;
    expect(Math.max(...rec.steps.map(depth))).toBe(5);
    const returns = rec.steps.filter((s) => s.event === "return");
    expect(returns.map((s) => num(s.returnValue))).toEqual([1, 2, 6, 24, 120]);
    expect(returns.map(depth)).toEqual([5, 4, 3, 2, 1]);
    const calls = rec.steps.filter((s) => s.event === "call");
    expect(calls.map((s) => num(varOf(s, "n")))).toEqual([5, 4, 3, 2, 1]);
    // Each recursive frame was called from line 5; the first from line 8.
    const deepest = calls.at(-1)!.callStack;
    expect(deepest.map((f) => f.callSite)).toEqual([undefined, 8, 5, 5, 5, 5]);
    expect(num(varOf(rec.steps.at(-1)!, "result"))).toBe(120);
  });

  it("shared reference: two names hold one heap id; the push mutates it; the copy is separate", async () => {
    const { rec } = await traced(source("shared-reference"));
    const after = rec.steps.find((s) => s.line === 7)!; // after sameScores.push(40)
    const scores = varOf(after, "scores");
    const same = varOf(after, "sameScores");
    const copy = varOf(after, "copy");
    expect(scores).toEqual(same);
    expect(scores?.type).toBe("ref");
    expect(copy?.type).toBe("ref");
    expect(copy).not.toEqual(scores);
    const id = (scores as { id: number }).id;
    const pushStep = rec.steps.find((s) => s.line === 5)!.step;
    const before = heapAt(rec, id, pushStep)!;
    const later = heapAt(rec, id, after.step)!;
    expect(before.items?.map(num)).toEqual([10, 20, 30]);
    expect(later.items?.map(num)).toEqual([10, 20, 30, 40]);
    expect(later.step).toBe(after.step); // mutatedAtStep: the step after the push
    const copyId = (copy as { id: number }).id;
    expect(heapAt(rec, copyId, after.step)!.items?.map(num)).toEqual([10, 20, 30]);
    expect(rec.heap.filter((v) => v.id === copyId)).toHaveLength(1); // never mutated
  });

  it("event loop: the recorded order matches the engine, and the log explains it", async () => {
    const code = source("event-loop");
    const plain = await runCode(code);
    const { out, rec } = await traced(code);
    expect(out.console).toEqual(plain.console);
    expect(out.console.map((line) => line[0])).toEqual(["A", "B", "C", "D", "E", "F"]);

    const label = (id?: number) => rec.tasks.find((t) => t.id === id)?.kind;
    const starts = rec.loop.filter((e) => e.kind === "start").map((e) => label(e.task));
    expect(starts).toEqual(["script", "then", "microtask", "then", "timeout"]);

    const seqOf = (kind: string, taskKind: string, nth = 0) =>
      rec.loop.filter((e) => e.kind === kind && label(e.task) === taskKind)[nth]!.seq;
    // The first then is queued at once (Promise.resolve is already settled) ...
    expect(seqOf("enqueue", "then")).toBeLessThan(seqOf("end", "script"));
    // ... the second only when the first has run, behind the queued microtask.
    expect(seqOf("enqueue", "then", 1)).toBeGreaterThan(seqOf("start", "then"));
    expect(seqOf("enqueue", "then", 1)).toBeGreaterThan(seqOf("enqueue", "microtask"));
    // The timeout was scheduled during the script but runs only after every microtask.
    expect(seqOf("schedule", "timeout")).toBeLessThan(seqOf("end", "script"));
    expect(seqOf("start", "timeout")).toBeGreaterThan(seqOf("end", "then", 1));
    // The stack is empty between each of them.
    expect(rec.loop.filter((e) => e.kind === "idle")).toHaveLength(5);
    const timeout = rec.tasks.find((t) => t.kind === "timeout")!;
    expect(timeout).toMatchObject({ queue: "task", delay: 0, line: 3 });
    // Callbacks are named after what received them.
    const firstThen = rec.steps.find((s) => s.event === "call" && s.line === 8)!;
    expect(firstThen.callStack.map((f) => f.fn)).toEqual(["then callback"]);
  });
});

/** Snippets with their own console output; each must behave identically when traced. */
const CORPUS: Record<string, string> = {
  "try/catch/finally": `
function risky(n) {
  if (n > 2) throw new RangeError("too big: " + n);
  return n * 2;
}
for (const n of [1, 2, 3]) {
  try {
    console.log(risky(n));
  } catch (error) {
    console.log("caught", error.name, error.message);
  } finally {
    console.log("finally", n);
  }
}
try { try { throw new Error("inner"); } finally { console.log("cleanup"); } } catch (e) { console.log(e.message); }`,
  "return in try with finally": `
function f() { try { return "try"; } finally { console.log("finally runs"); } }
function g() { try { throw 1; } catch { return "catch"; } finally { console.log("g finally"); } }
console.log(f(), g());`,
  "labelled loops": `
outer: for (let i = 0; i < 4; i++) {
  inner: for (let j = 0; j < 4; j++) {
    if (j === i) continue outer;
    if (i === 3) break outer;
    console.log(i, j);
  }
}
block: { console.log("in block"); break block; }
let k = 0;
counting: while (true) { k++; if (k > 2) break counting; }
console.log("k", k);`,
  switch: `
function describe(x) {
  switch (typeof x) {
    case "number": {
      const doubled = x * 2;
      return "number " + doubled;
    }
    case "string":
      if (x === "") return "empty";
    case "boolean":
      return "string or boolean " + x;
    default:
      return "other";
  }
}
console.log(describe(2), describe(""), describe("a"), describe(true), describe(null));`,
  classes: `
class Animal {
  static count = 0;
  #secret = "hidden";
  sound = "...";
  constructor(name) { this.name = name; Animal.count++; }
  speak() { return this.name + " says " + this.sound; }
  get secret() { return this.#secret.toUpperCase(); }
  set nickname(v) { this._nick = v; }
  static create(name) { return new this(name); }
  #whisper() { return "psst"; }
  whisper() { return this.#whisper(); }
}
class Dog extends Animal {
  sound = "woof";
  constructor(name) { super(name); this.tricks = []; }
  speak() { return super.speak() + "!"; }
  learn = (trick) => { this.tricks.push(trick); return this; };
}
const d = new Dog("Rex");
d.learn("sit").learn("roll");
d.nickname = "R";
console.log(d.speak(), d.secret, d.tricks, d._nick, Animal.count, d.whisper());
console.log(Dog.create("Fido").speak(), d instanceof Animal, Object.keys(d));`,
  "getters are not called by the tracer": `
const noisy = { get value() { console.log("getter ran"); return 42; }, plain: 1 };
console.log("before");
const sum = noisy.plain + 1;
console.log(sum, noisy.value);`,
  destructuring: `
const { a, b: { c = 5, ...rest } = {}, ...others } = { a: 1, b: { d: 2, e: 3 }, f: 4 };
const [x, , y = 10, ...tail] = [1, 2, undefined, 4, 5];
function pick({ name, age = 30 } = {}, [first] = ["none"]) { return name + age + first; }
for (const [key, value] of Object.entries({ p: 1, q: 2 })) console.log(key, value);
console.log(a, c, rest, others, x, y, tail, pick({ name: "Ann" }), pick());`,
  "template literals": `
const who = "world";
const tag = (strings, ...values) => strings.raw.join("|") + values.length;
console.log(\`hello \${who} \${1 + 2}\`, tag\`a\${1}b\${2}c\`, \`multi
line\`);`,
  "arrow functions": `
const obj = () => ({ a: 1 });
const seq = (x) => (x, x + 1);
const add = (a) => (b) => a + b;
const nested = () => () => () => "deep";
const asyncArrow = async (x) => x * 2;
console.log(obj(), seq(1), add(2)(3), nested()()(), [1, 2, 3].map((n) => n * n));
asyncArrow(21).then((v) => console.log("async arrow", v));`,
  "default parameters": `
function f(a, b = a * 2, c = () => a + b) { return c(); }
const g = (x = 1, { y } = { y: x + 1 }) => x + y;
console.log(f(1), f(1, 1), g(), g(5), g(5, { y: 0 }));`,
  spread: `
const parts = [1, 2];
const all = [0, ...parts, 3];
const merged = { ...{ a: 1 }, b: 2, ...{ a: 3 } };
console.log(Math.max(...all), all, merged, [..."hi"], new Set([...all, 1]).size);`,
  generators: `
function* count(n) { for (let i = 0; i < n; i++) { const got = yield i; if (got) console.log("got", got); } return "done"; }
function* both() { yield* count(2); yield "last"; }
const it = count(3);
console.log(it.next(), it.next("x"), it.next(), it.next(), it.next());
console.log([...both()]);`,
  "async and await": `
const wait = (v) => new Promise((resolve) => setTimeout(() => resolve(v), 5));
async function load(n) {
  console.log("load start", n);
  const value = await wait(n);
  console.log("loaded", value);
  if (n === 2) throw new Error("bad " + n);
  return value * 10;
}
async function main() {
  try {
    console.log(await load(1));
    console.log(await load(2));
  } catch (error) {
    console.log("caught", error.message);
  }
  const results = await Promise.all([load(3), 4, Promise.resolve(5)]);
  console.log(results, await 7);
}
main().then(() => console.log("main done"));
console.log("sync end");`,
  "top-level await": `
console.log("before");
const value = await Promise.resolve(3);
console.log("after", value);
const later = await new Promise((resolve) => setTimeout(() => resolve("timer"), 5));
console.log(later);`,
  "closures in loops": `
const fns = [];
for (let i = 0; i < 3; i++) fns.push(() => i);
var vfns = [];
for (var j = 0; j < 3; j++) vfns.push(() => j);
console.log(fns.map((f) => f()), vfns.map((f) => f()));`,
  recursion: `
const fib = (n) => (n < 2 ? n : fib(n - 1) + fib(n - 2));
function isEven(n) { return n === 0 ? true : isOdd(n - 1); }
function isOdd(n) { return n === 0 ? false : isEven(n - 1); }
console.log(fib(10), isEven(10), isOdd(7));`,
  "loops without braces": `
let total = 0;
for (let i = 0; i < 5; i++) total += i;
for (let i = 0; i < 3; i++);
let n = 0;
while (n < 3) n++;
do n--; while (n > 1);
for (const ch of "ab") if (ch === "a") console.log("a!"); else console.log("not a");
console.log(total, n);`,
  "if without braces": `
function grade(score) {
  if (score > 90) return "A";
  else if (score > 80) return "B";
  else if (score > 70) return "C";
  else return "F";
}
console.log(grade(95), grade(85), grade(75), grade(10));`,
  expressions: `
const o = { deep: { value: 0 } };
const n = null;
console.log((1, 2, 3), o?.deep?.value ?? "none", n?.x, n ?? "fallback", true ? "yes" : "no", typeof undeclared);
let i = 0;
const arr = [i++, i++, ++i];
console.log(arr, i, 2 ** 10, !!"", void 0);`,
  hoisting: `
console.log(early(), typeof later, typeof v, v);
function early() { return "hoisted"; }
var v = 1;
const later = () => 1;
console.log(v);`,
  "map, set and JSON": `
const m = new Map([["a", 1]]);
m.set({ k: 1 }, "object key");
const s = new Set([1, 2, 2, 3]);
s.delete(1);
console.log(m.size, m.get("a"), [...s], JSON.stringify({ list: [...s], n: m.get("a") }));`,
  "array callbacks": `
const people = [{ name: "Ann", age: 31 }, { name: "Bo", age: 25 }, { name: "Cy", age: 40 }];
const names = people.filter((p) => p.age > 26).map((p) => p.name);
const total = people.reduce((sum, p) => sum + p.age, 0);
const sorted = [...people].sort((a, b) => a.age - b.age).map(({ name }) => name);
people.forEach(function (p, index) { if (index === 0) console.log("first", p.name); });
console.log(names, total, sorted, people.find((p) => p.name === "Bo").age);`,
  "this, call, apply, bind": `
const counter = { count: 0, inc() { this.count++; return this; } };
function show(prefix, suffix) { return prefix + this.count + suffix; }
counter.inc().inc();
const bound = show.bind(counter, "[");
console.log(show.call(counter, "<", ">"), show.apply(counter, ["(", ")"]), bound("]"));`,
  "arguments and rest": `
function count() { return arguments.length; }
function sum(...nums) { return nums.reduce((a, b) => a + b, 0); }
console.log(count(1, 2, 3), sum(1, 2, 3, 4));`,
  "var and function with one name": `
function clash() {
  var g = 1;
  function g() {}
  return typeof g;
}
function twice() {
  function h() { return 1; }
  function h() { return 2; }
  return h();
}
console.log(clash(), twice());`,
  "static blocks and new.target": `
class Config {
  static settings;
  static { const base = { debug: false }; Config.settings = { ...base, ready: true }; }
  constructor() { console.log(new.target === Config); }
}
new Config();
console.log(Config.settings);`,
  "exceptions through several frames": `
function a() { b(); }
function b() { c(); }
function c() { throw new TypeError("deep"); }
try { a(); } catch (e) { console.log("caught", e.message); }
function noFinally() { var q = 1; function q() {} throw new Error("from noFinally " + typeof q); }
try { noFinally(); } catch (e) { console.log(e.message); }
console.log("after");`,
  "timers and microtasks": `
const order = [];
const id = setInterval(() => {
  order.push("tick");
  if (order.filter((o) => o === "tick").length === 3) { clearInterval(id); console.log(order.join(",")); }
}, 1);
const cancelled = setTimeout(() => order.push("never"), 1);
clearTimeout(cancelled);
setTimeout(() => order.push("timeout"), 0);
queueMicrotask(() => order.push("micro"));
Promise.reject(new Error("no")).catch((e) => order.push("catch " + e.message)).finally(() => order.push("finally"));
order.push("sync");`,
  "async generators and for await": `
async function* numbers() { yield 1; await null; yield 2; }
(async () => {
  for await (const n of numbers()) console.log("got", n);
  console.log("loop done");
})();`,
  "long strings and unicode": `
const long = "x".repeat(500);
const café = "naïve ☕";
console.log(long.length, long.slice(0, 3), café);`,
  "runtime error at the top level": `
console.log("start");
const user = { profile: null };
function nameOf(u) { return u.profile.name; }
console.log(nameOf(user));
console.log("never");`,
  "temporal dead zone": `
console.log("go");
console.log(value);
let value = 1;`,
  "throwing a non-error": `
console.log("about to throw");
throw { code: 42 };`,
};

describe("tracing never changes what a program does", () => {
  for (const [name, code] of Object.entries(CORPUS)) {
    it(name, async () => {
      const plain = await runCode(code);
      const { out, rec } = await traced(code);
      expect(out.console).toEqual(plain.console);
      expect(out.error).toEqual(plain.error);
      expect(out.callbackErrors).toEqual(plain.callbackErrors);
      // The program was really recorded.
      expect(rec.steps.length).toBeGreaterThan(0);
      if (plain.error) {
        expect(rec.error).toMatchObject({ name: plain.error.name });
        const last = rec.steps.at(-1)!;
        expect(last.event).toBe("throw");
        // A thrown non-error has no stack: the step stays on the last line that ran.
        if (plain.error.line !== undefined) expect(last.line).toBe(plain.error.line);
      } else {
        expect(rec.error).toBeUndefined();
      }
    });
  }

  it("covers at least thirty snippets", () => {
    expect(Object.keys(CORPUS).length).toBeGreaterThanOrEqual(30);
  });
});

describe("limits and positions", () => {
  it("stops recording at 2,000 steps and says so, while the program runs to the end", async () => {
    const code = `let total = 0;\nfor (let i = 0; i < 5000; i++) {\n  total += i;\n}\nconsole.log(total);`;
    const plain = await runCode(code);
    const { out, rec } = await traced(code);
    expect(out.console).toEqual(plain.console);
    expect(rec.steps).toHaveLength(2000);
    expect(rec.capped).toBe(true);
    expect(rec.maxSteps).toBe(2000);
    // Batches of 200 steps were streamed.
    expect(out.batches.filter((b) => b.steps.length > 0).length).toBe(10);
  });

  it("honours a smaller cap", async () => {
    const { rec } = await traced(source("loop"), { maxSteps: 5 });
    expect(rec.steps).toHaveLength(5);
    expect(rec.capped).toBe(true);
  });

  it("an error after the cap is still reported, without a step", async () => {
    const { rec } = await traced(`for (let i = 0; i < 50; i++) {}\nnull.x;`, { maxSteps: 10 });
    expect(rec.error).toMatchObject({ name: "TypeError", line: 2 });
    expect(rec.error!.step).toBeUndefined();
  });

  it("keeps every line where it was", () => {
    for (const code of [...Object.values(CORPUS), source("event-loop"), source("recursion")]) {
      const { code: out } = instrumentSource(code);
      expect(out.split("\n")).toHaveLength(code.split("\n").length);
      // Each original line's text is still on the same line (with snippets around it).
      const before = code.split("\n");
      const after = out.split("\n");
      before.forEach((line, i) => {
        for (const word of line.match(/[A-Za-z_]\w{3,}/g) ?? []) expect(after[i]).toContain(word);
      });
      // And the result is valid JavaScript.
      expect(() => parse(out, { ecmaVersion: "latest", sourceType: "module" })).not.toThrow();
    }
  });

  it("records steps on the lines of the statements", async () => {
    const { rec } = await traced(source("recursion"));
    const lines = new Set(rec.steps.filter((s) => s.event === "statement").map((s) => s.line));
    expect([...lines].sort((a, b) => a - b)).toEqual([2, 3, 5, 8, 9]);
    expect(rec.steps.find((s) => s.line === 2)!.column).toBe(3);
  });

  it("does not record variables imported from helper libraries", () => {
    const { code } = instrumentSource(
      `import { move } from "hoist/pen";\nimport { total } from "./data.js";\nmove(total);`,
    );
    expect(code).toContain(`["total"]`);
    expect(code).not.toContain(`"move"`);
  });

  it("an empty program records nothing", async () => {
    expect(instrumentSource("// nothing here\n").code).toBe("// nothing here\n");
    const { rec } = await traced("");
    expect(rec.steps).toEqual([]);
  });
});

describe("values", () => {
  it("records primitives, special objects and heap kinds", async () => {
    const code = `
const values = {
  n: -0, big: 10n, nan: NaN, inf: -Infinity, sym: Symbol("s"), date: new Date(0), re: /a+/g,
  err: new TypeError("bad"), promise: Promise.resolve(1), weak: new WeakMap(), bytes: new Uint8Array(2),
  long: "y".repeat(200), fn: function named() {}, klass: class Shape {}, map: new Map([[{ k: 1 }, "v"]]),
  set: new Set(["a"]), holes: [1, , 3], proto: Object.create(null),
};
class Point { constructor() { this.x = 1; } }
const point = new Point();
const big = Array.from({ length: 100 }, (_, i) => i);
console.log("done");`;
    const { rec } = await traced(code);
    const last = rec.steps.at(-1)!;
    const id = (name: string) => (varOf(last, name) as { id: number }).id;
    const obj = heapAt(rec, id("values"), last.step)!;
    const entry = (key: string) => obj.entries!.find((e) => e.key === key)!.value;
    expect(entry("n")).toEqual({ type: "number", value: "-0" });
    expect(entry("big")).toEqual({ type: "bigint", value: "10" });
    expect(entry("nan")).toEqual({ type: "number", value: "NaN" });
    expect(entry("inf")).toEqual({ type: "number", value: "-Infinity" });
    expect(entry("sym")).toEqual({ type: "symbol", description: "Symbol(s)" });
    expect(entry("date")).toEqual({
      type: "special",
      description: "Date 1970-01-01T00:00:00.000Z",
    });
    expect(entry("re")).toEqual({ type: "special", description: "/a+/g" });
    expect(entry("err")).toEqual({ type: "special", description: "TypeError: bad" });
    expect(entry("promise")).toEqual({ type: "special", description: "Promise" });
    expect(entry("weak")).toEqual({ type: "special", description: "WeakMap" });
    expect(entry("bytes")).toEqual({ type: "special", description: "Uint8Array" });
    expect(entry("long")).toMatchObject({ type: "string", truncated: true });
    const heapOf = (key: string) => heapAt(rec, (entry(key) as { id: number }).id, last.step)!;
    expect(heapOf("fn")).toMatchObject({ type: "function", name: "named" });
    expect(heapOf("klass")).toMatchObject({ type: "class", name: "Shape" });
    expect(heapOf("map")).toMatchObject({ type: "map", size: 1 });
    expect(heapOf("map").entries![0]!.keyValue!.type).toBe("ref");
    expect(heapOf("set")).toMatchObject({
      type: "set",
      size: 1,
      items: [{ type: "string", value: "a" }],
    });
    expect(heapOf("holes").items![1]).toEqual({ type: "special", description: "empty" });
    expect(heapOf("proto")).toMatchObject({ type: "object", entries: [] });
    expect(heapAt(rec, id("point"), last.step)).toMatchObject({ className: "Point" });
    const bigArray = heapAt(rec, id("big"), last.step)!;
    expect(bigArray).toMatchObject({ type: "array", size: 100, truncated: true });
    expect(bigArray.items).toHaveLength(40);
  });

  it("reports scopes for blocks, catch clauses and functions", async () => {
    const code = `
function outer(a) {
  const local = a + 1;
  {
    let inner = local * 2;
    console.log(inner);
  }
  try {
    throw new Error("x");
  } catch (problem) {
    console.log(problem.message);
  }
  return local;
}
outer(1);`;
    const { rec } = await traced(code);
    const inBlock = rec.steps.find((s) => s.line === 6)!;
    expect(inBlock.scopes.map((s) => [s.kind, s.name])).toEqual([
      ["block", "block"],
      ["function", "outer"],
      ["global", "main.js"],
    ]);
    const inCatch = rec.steps.find((s) => s.line === 11)!;
    expect(inCatch.scopes[0]).toMatchObject({ kind: "block", name: "catch" });
    expect(varOf(inCatch, "problem")).toMatchObject({ type: "special" });
  });
});
