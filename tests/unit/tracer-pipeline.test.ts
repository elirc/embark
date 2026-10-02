/**
 * The tracer through the runner's real pipeline (milestone 7): `prepareRun` instruments the
 * program (request.trace), the sandbox `Executor` runs it with the recorder and posts `trace`
 * messages, and the host (`createHostSandbox`) validates them with the protocol schema and
 * assembles `RunResult.trace`. Learner modules are evaluated in a Node `vm` realm that stands in
 * for the sandbox's global object.
 */
import vm from "node:vm";
import { describe, expect, it } from "vitest";
import { createHostSandbox } from "@/lib/runner/host";
import { Executor, type ExecutorEnv } from "@/lib/runner/sandbox/executor";
import { captureRealTimers, createMacrotask } from "@/lib/runner/sandbox/clock";
import { prepareRun } from "@/lib/runner/prepare";
import type { Transport } from "@/lib/runner/frame-transport";
import {
  parseSandboxMessage,
  type HostMessage,
  type RunRequest,
  type RunResult,
  type SandboxToHostMessage,
} from "@/lib/runner/types";
import { resetHelpers } from "@/lib/helpers";
import { traceExample } from "@/lib/tracer/examples";
import { hasEventLoop, indexRecording, loopStateAt } from "@/lib/tracer/replay";

/** A transport whose "sandbox" is an Executor over a vm realm, in this process. */
function vmTransport(messages: SandboxToHostMessage[]): Transport {
  const context = vm.createContext({ console: {}, queueMicrotask });
  const g = vm.runInContext("globalThis", context) as typeof globalThis;
  const codes = new Map<string, string>();
  let n = 0;
  const real = captureRealTimers(globalThis);
  let resolveReady!: () => void;
  const transport: Transport = {
    ready: new Promise<void>((resolve) => {
      resolveReady = resolve;
    }),
    onMessage: null,
    onFailure: null,
    send: (message: HostMessage) => void executor.handle(structuredClone(message)),
    dispose: () => {},
  };
  const env: ExecutorEnv = {
    global: g,
    isWorker: true,
    document: null,
    post: (message) => {
      // Validate exactly as the real frame transport does.
      const parsed = parseSandboxMessage(structuredClone(message));
      if (!parsed) throw new Error(`invalid ${message.type} message`);
      messages.push(parsed);
      if (parsed.type === "ready") resolveReady();
      else transport.onMessage?.(parsed);
    },
    createModuleUrl: (code) => {
      const url = `blob:test/${++n}`;
      codes.set(url, code);
      return url;
    },
    importModule: async (url) => {
      const code = codes.get(url) ?? "";
      const run = vm.runInContext(`(async function () {${code}\n})`, context, {
        filename: url,
      }) as () => Promise<void>;
      await run();
      return {};
    },
    real,
    macrotask: createMacrotask(globalThis, real),
  };
  const executor = new Executor(env);
  executor.start("console");
  return transport;
}

async function traceRun(files: Record<string, string>, extra: Partial<RunRequest> = {}) {
  const messages: SandboxToHostMessage[] = [];
  const sandbox = createHostSandbox("console", {
    createTransport: async () => vmTransport(messages),
  });
  const result: RunResult = await sandbox.run({
    id: `trace-${Math.random()}`,
    mode: "console",
    files,
    entry: "main.js",
    helpers: [],
    trace: true,
    ...extra,
  });
  sandbox.dispose();
  resetHelpers();
  return { result, messages };
}

const consoleText = (result: RunResult) =>
  result.console.map((e) => e.args.map((a) => ("value" in a ? String(a.value) : a.type)).join(" "));

describe("tracing through the runner", () => {
  it("instruments only traced runs", () => {
    const files = { "main.js": "let a = 1;\nconsole.log(a);" };
    const plain = prepareRun({ mode: "console", files, entry: "main.js" });
    const traced = prepareRun({ mode: "console", files, entry: "main.js", trace: true });
    expect(plain.program.modules[0]!.code).not.toContain("__hoist$tr");
    const code = traced.program.modules[0]!.code;
    expect(code).toContain("__hoist$tr.s(");
    expect(code).toContain("__hoist$bind(");
    expect(code.split("\n")).toHaveLength(2);
  });

  it("streams trace batches and returns the recording with the result", async () => {
    const { result, messages } = await traceRun(traceExample("recursion").files);
    expect(result.ok).toBe(true);
    expect(consoleText(result)).toEqual(["5! = 120"]);
    const trace = result.trace!;
    expect(trace.complete).toBe(true);
    expect(trace.capped).toBe(false);
    expect(trace.steps.length).toBeGreaterThan(20);
    expect(trace.steps.map((s) => s.step)).toEqual(trace.steps.map((_, i) => i));
    // The last trace batch arrives before done.
    const types = messages.map((m) => m.type);
    expect(types.lastIndexOf("trace")).toBeLessThan(types.indexOf("done"));
    expect(trace.steps.at(-1)!.console).toBe(1);
    // Globals are captured as usual.
    expect(result.globals.result).toEqual({ type: "number", value: 120 });
  });

  it("an untraced run has no recording and no trace messages", async () => {
    const messages: SandboxToHostMessage[] = [];
    const sandbox = createHostSandbox("console", {
      createTransport: async () => vmTransport(messages),
    });
    const result = await sandbox.run({
      id: "plain",
      mode: "console",
      files: { "main.js": "console.log(1);" },
      entry: "main.js",
      helpers: [],
    });
    sandbox.dispose();
    expect(result.trace).toBeUndefined();
    expect(messages.some((m) => m.type === "trace")).toBe(false);
  });

  it("ends the recording at the error, which the result reports as usual", async () => {
    const files = {
      "main.js": `const user = { profile: null };\nconsole.log("start");\nconsole.log(user.profile.name);\nconsole.log("never");`,
    };
    const { result } = await traceRun(files);
    expect(result.ok).toBe(false);
    expect(result.errors[0]).toMatchObject({ name: "TypeError", line: 3 });
    expect(consoleText(result)).toEqual(["start"]);
    const last = result.trace!.steps.at(-1)!;
    expect(last).toMatchObject({ event: "throw", line: 3, error: { name: "TypeError" } });
    expect(result.trace!.error).toMatchObject({ name: "TypeError", line: 3, step: last.step });
  });

  it("logs the event loop of the prepared promise example", async () => {
    const { result } = await traceRun(traceExample("event-loop").files, { fakeClock: true });
    expect(consoleText(result).map((l) => l[0])).toEqual(["A", "B", "C", "D", "E", "F"]);
    const trace = result.trace!;
    expect(hasEventLoop(trace)).toBe(true);
    const index = indexRecording(trace);
    // Right after the script, the first then and the queued microtask wait in the microtask
    // queue, and the timeout waits in the task queue.
    const idle = trace.steps.find((s) => s.event === "idle")!;
    const state = loopStateAt(index, idle.step);
    expect(state.running).toBeNull();
    expect(state.microtasks.map((t) => t.kind)).toEqual(["then", "microtask"]);
    expect(state.waiting.map((t) => t.kind)).toEqual(["then"]);
    expect(state.tasks.map((t) => [t.task.kind, t.ready])).toEqual([["timeout", true]]);
    expect(state.log.at(-1)!.text).toMatch(/runs the next microtask/);
    // Each callback says where it was scheduled (the call site, from the stack).
    expect(trace.tasks.map((t) => [t.kind, t.line])).toEqual([
      ["script", 1],
      ["timeout", 3],
      ["then", 8],
      ["then", 12],
      ["microtask", 16],
    ]);
  });

  it("ignores the runtime's own promises and timers in the event-loop log", async () => {
    // A plain program still awaits module loading and settling inside the runtime.
    const { result } = await traceRun({ "main.js": "const x = 1;\nconsole.log(x);" });
    expect(result.trace!.tasks.map((t) => t.kind)).toEqual(["script"]);
  });
});
