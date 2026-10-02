import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createHostSandbox,
  RunCancelledError,
  timeoutError,
  type HostDeps,
} from "@/lib/runner/host";
import type { Transport } from "@/lib/runner/frame-transport";
import type { HostMessage, RunRequest, RunResult, SandboxToHostMessage } from "@/lib/runner/types";
import { createDebouncedRunner, createSandbox, type Sandbox } from "@/lib/runner";

class FakeTransport implements Transport {
  ready: Promise<void>;
  resolveReady!: () => void;
  rejectReady!: (e: Error) => void;
  sent: HostMessage[] = [];
  onMessage: ((m: SandboxToHostMessage) => void) | null = null;
  onFailure: ((reason: string) => void) | null = null;
  disposed = false;
  onSend?: (m: HostMessage) => void;
  constructor(readyNow = true) {
    this.ready = new Promise((res, rej) => {
      this.resolveReady = res;
      this.rejectReady = rej;
    });
    if (readyNow) this.resolveReady();
  }
  send(m: HostMessage) {
    this.sent.push(m);
    this.onSend?.(m);
  }
  emit(m: SandboxToHostMessage) {
    this.onMessage?.(m);
  }
  dispose() {
    this.disposed = true;
  }
}

const request = (over: Partial<RunRequest> = {}): RunRequest => ({
  id: "run-1",
  mode: "console",
  files: { "main.js": "console.log(1);\n" },
  entry: "main.js",
  helpers: [],
  ...over,
});

const result = (over: Partial<RunResult> = {}): RunResult => ({
  id: "run-1",
  ok: true,
  console: [],
  errors: [],
  helperCalls: [],
  exports: {},
  globals: {},
  durationMs: 3,
  ...over,
});

function setup(mode: RunRequest["mode"] = "console", transports: FakeTransport[] = []) {
  const timers: { cb: () => void; ms: number; cleared: boolean }[] = [];
  const made: FakeTransport[] = [];
  const deps: HostDeps = {
    createTransport: vi.fn(async () => {
      const t = transports.shift() ?? new FakeTransport();
      made.push(t);
      return t;
    }),
    now: () => 1000,
    setTimeout: (cb, ms) => {
      const timer = { cb, ms, cleared: false };
      timers.push(timer);
      return timer;
    },
    clearTimeout: (id) => {
      if (id) (id as { cleared: boolean }).cleared = true;
    },
    randomId: (() => {
      let n = 0;
      return () => `call-${++n}`;
    })(),
  };
  const sandbox = createHostSandbox(mode, deps);
  const fire = (ms?: number) => {
    const timer = timers.find((t) => !t.cleared && (ms === undefined || t.ms === ms));
    if (!timer) throw new Error("no timer");
    timer.cleared = true;
    timer.cb();
  };
  const tick = () => new Promise((r) => setTimeout(r, 0));
  return { sandbox, deps, made, timers, fire, tick };
}

describe("host sandbox", () => {
  it("sends the prepared program and resolves with the sandbox's result", async () => {
    const { sandbox, made, tick } = setup("canvas");
    const handlers = {
      onConsole: vi.fn(),
      onError: vi.fn(),
      onHelperCall: vi.fn(),
      onStorage: vi.fn(),
      onDomSnapshot: vi.fn(),
    };
    const pending = sandbox.run(request({ mode: "canvas" }), handlers);
    await tick();
    const t = made[0]!;
    const run = t.sent[0] as Extract<HostMessage, { type: "run" }>;
    expect(run.type).toBe("run");
    expect(run.program?.entries).toEqual(["main.js"]);
    const entry = { level: "log" as const, args: [] };
    const call = {
      helper: "hoist/pen",
      fn: "move",
      args: [{ type: "number" as const, value: 10 }],
      at: 1,
    };
    const error = { kind: "runtime" as const, name: "Error", message: "m" };
    t.emit({ v: 1, type: "console", runId: "other", entry });
    t.emit({ v: 1, type: "console", runId: "run-1", entry });
    t.emit({ v: 1, type: "helperCall", runId: "run-1", call });
    t.emit({ v: 1, type: "error", runId: "run-1", error });
    t.emit({ v: 1, type: "domSnapshot", runId: "run-1", html: "<p>", console: [], errors: [] });
    t.emit({ v: 1, type: "storage", runId: "run-1", storage: { a: "1" } });
    t.emit({ v: 1, type: "pong", nonce: "x" });
    t.emit({ v: 1, type: "done", runId: "run-1", result: result({ helperCalls: [call] }) });
    const out = await pending;
    expect(out.canvasDescription).toBe("Pen drew a line, 10 px long, in black.");
    expect(handlers.onConsole).toHaveBeenCalledTimes(1);
    expect(handlers.onHelperCall).toHaveBeenCalledWith(call);
    expect(handlers.onError).toHaveBeenCalledWith(error);
    expect(handlers.onDomSnapshot).toHaveBeenCalledWith("<p>");
    expect(handlers.onStorage).toHaveBeenCalledWith({ a: "1" });
    // Messages after done still reach the live handlers.
    t.emit({ v: 1, type: "console", runId: "run-1", entry });
    expect(handlers.onConsole).toHaveBeenCalledTimes(2);
    t.emit({ v: 1, type: "done", runId: "run-1", result: result() });
    sandbox.replay();
    expect(t.sent.at(-1)).toEqual({ v: 1, type: "replay", runId: "run-1" });
  });

  it("stops a run that never finishes and reports a timeout", async () => {
    const { sandbox, made, fire, tick } = setup();
    const onError = vi.fn();
    const pending = sandbox.run(request({ timeoutMs: 2000 }), { onError });
    await tick();
    made[0]!.emit({ v: 1, type: "console", runId: "run-1", entry: { level: "log", args: [] } });
    fire(2250);
    const out = await pending;
    expect(out.ok).toBe(false);
    expect(out.console).toHaveLength(1);
    expect(out.errors).toEqual([timeoutError(2000)]);
    expect(out.errors[0]!.message).toContain("more than 2 seconds");
    expect(onError).toHaveBeenCalledWith(timeoutError(2000));
    expect(made[0]!.disposed).toBe(true);
    await expect(sandbox.eval("run-1", { op: "read", name: "x" })).rejects.toThrow(
      /no finished run/,
    );
  });

  it("fails the run when the frame navigates away", async () => {
    const { sandbox, made, tick } = setup();
    const pending = sandbox.run(request());
    await tick();
    made[0]!.onFailure!("navigated");
    const out = await pending;
    expect(out.errors).toEqual([{ kind: "runtime", name: "Error", message: "navigated" }]);
  });

  it("cancels the previous run when a new one starts, and on dispose", async () => {
    const { sandbox, made, tick } = setup();
    const first = sandbox.run(request());
    await tick();
    const second = sandbox.run(request({ id: "run-2" }));
    await expect(first).rejects.toBeInstanceOf(RunCancelledError);
    expect(made[0]!.disposed).toBe(true);
    await tick();
    sandbox.dispose();
    await expect(second).rejects.toThrow("The sandbox was closed.");
    await expect(sandbox.run(request())).rejects.toThrow(/disposed/);
    sandbox.dispose();
  });

  it("rejects mode mismatches and infrastructure failures", async () => {
    const { sandbox } = setup("dom");
    await expect(sandbox.run(request())).rejects.toThrow(/runs "dom" code/);
    const failing = createHostSandbox("console", {
      createTransport: () => Promise.reject(new Error("no runtime")),
    });
    await expect(failing.run(request())).rejects.toThrow("no runtime");
    const slow = new FakeTransport(false);
    const { sandbox: s2, tick } = setup("console", [slow]);
    const pending = s2.run(request());
    await tick();
    slow.rejectReady(new Error("did not start"));
    await expect(pending).rejects.toThrow("did not start");
  });

  it("disposes a transport that arrives after its run was replaced", async () => {
    let release!: (t: Transport) => void;
    const late = new FakeTransport();
    const sandbox = createHostSandbox("console", {
      createTransport: vi
        .fn()
        .mockImplementationOnce(() => new Promise<Transport>((r) => (release = r)))
        .mockImplementation(async () => new FakeTransport()),
    });
    const first = sandbox.run(request());
    const second = sandbox.run(request({ id: "run-2" }));
    await expect(first).rejects.toBeInstanceOf(RunCancelledError);
    release(late);
    await new Promise((r) => setTimeout(r, 0));
    expect(late.disposed).toBe(true);
    sandbox.dispose();
    await expect(second).rejects.toBeInstanceOf(RunCancelledError);
  });

  it("routes eval requests and their replies", async () => {
    const { sandbox, made, tick } = setup();
    const pending = sandbox.run(request());
    await tick();
    const t = made[0]!;
    await expect(sandbox.eval("run-1", { op: "read", name: "x" })).rejects.toThrow(
      /no finished run/,
    );
    t.emit({ v: 1, type: "done", runId: "run-1", result: result() });
    await pending;
    t.onSend = (m) => {
      if (m.type !== "evalRequest") return;
      const base = { v: 1 as const, runId: "run-1", callId: m.callId };
      if (m.request.op === "call") {
        t.emit({
          ...base,
          type: "callResult",
          outcome: { ok: true, value: { type: "null" } },
          console: [],
          helperCalls: [],
        });
      } else if (m.request.op === "read") {
        t.emit({
          ...base,
          type: "evalResult",
          found: m.request.name === "x",
          ...(m.request.name === "x" ? { value: { type: "number", value: 1 } } : {}),
        });
      } else {
        const styles = m.request.styles ? { h1: { color: "red" } } : undefined;
        t.emit({ ...base, type: "domSnapshot", html: "<b>", console: [], errors: [], styles });
      }
    };
    await expect(sandbox.eval("run-1", { op: "call", fn: "f", args: [] })).resolves.toEqual({
      op: "call",
      outcome: { ok: true, value: { type: "null" } },
      console: [],
      helperCalls: [],
    });
    await expect(sandbox.eval("run-1", { op: "read", name: "x" })).resolves.toEqual({
      op: "read",
      found: true,
      value: { type: "number", value: 1 },
    });
    await expect(sandbox.eval("run-1", { op: "read", name: "y" })).resolves.toEqual({
      op: "read",
      found: false,
    });
    await expect(sandbox.eval("run-1", { op: "domEvents", events: [] })).resolves.toEqual({
      op: "domEvents",
      html: "<b>",
      console: [],
      errors: [],
    });
    await expect(
      sandbox.eval("run-1", { op: "domEvents", events: [], styles: { h1: ["color"] } }),
    ).resolves.toEqual({
      op: "domEvents",
      html: "<b>",
      console: [],
      errors: [],
      styles: { h1: { color: "red" } },
    });
    t.onSend = (m) => {
      if (m.type === "evalRequest")
        t.emit({ v: 1, type: "evalResult", runId: "run-1", callId: m.callId, found: false });
    };
    await expect(sandbox.eval("run-1", { op: "call", fn: "f", args: [] })).rejects.toThrow(
      /answered "call" with "evalResult"/,
    );
    t.onSend = undefined;
    t.emit({ v: 1, type: "evalResult", runId: "run-1", callId: "unknown", found: false });
  });

  it("times out eval requests: a call resolves with a timeout error, other operations reject", async () => {
    const { sandbox, made, fire, tick } = setup();
    const pending = sandbox.run(request());
    await tick();
    made[0]!.emit({ v: 1, type: "done", runId: "run-1", result: result() });
    await pending;
    const call = sandbox.eval("run-1", { op: "call", fn: "spin", args: [] });
    fire(8000);
    await expect(call).resolves.toMatchObject({
      op: "call",
      outcome: { ok: false, error: { kind: "timeout" } },
    });
    expect(made[0]!.disposed).toBe(true);
    await expect(sandbox.eval("run-1", { op: "read", name: "x" })).rejects.toThrow(
      /no finished run/,
    );

    const second = setup();
    const p2 = second.sandbox.run(request());
    await second.tick();
    second.made[0]!.emit({ v: 1, type: "done", runId: "run-1", result: result() });
    await p2;
    const read = second.sandbox.eval("run-1", { op: "read", name: "x" });
    second.fire(8000);
    await expect(read).rejects.toThrow(/more than 8 seconds/);
    // A run torn down by a new run rejects its pending evals.
    const third = setup();
    const p3 = third.sandbox.run(request());
    await third.tick();
    third.made[0]!.emit({ v: 1, type: "done", runId: "run-1", result: result() });
    await p3;
    const waiting = third.sandbox.eval("run-1", { op: "read", name: "x" });
    void third.sandbox.run(request({ id: "run-2" })).catch(() => {});
    await expect(waiting).rejects.toBeInstanceOf(RunCancelledError);
    third.sandbox.dispose();
  });

  it("rejects pending evals when the frame fails", async () => {
    const { sandbox, made, tick } = setup();
    const pending = sandbox.run(request());
    await tick();
    made[0]!.emit({ v: 1, type: "done", runId: "run-1", result: result() });
    await pending;
    const read = sandbox.eval("run-1", { op: "read", name: "x" });
    made[0]!.onFailure!("gone");
    await expect(read).rejects.toThrow("gone");
  });
});

describe("public runner API", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = "";
  });

  it("createSandbox mounts a sandboxed frame and reports a missing runtime", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("nope", { status: 500 })),
    );
    const sandbox = createSandbox("console", { sandboxUrl: "/missing-runtime.js" });
    expect(sandbox.mode).toBe("console");
    await expect(sandbox.run(request())).rejects.toThrow(/Could not load the sandbox runtime/);
    sandbox.dispose();

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("/* runtime */")),
    );
    const container = document.createElement("div");
    document.body.append(container);
    const dom = createSandbox("dom", { container, sandboxUrl: "/runtime-ok.js" });
    const pending = dom.run(
      request({ mode: "dom", entry: "index.html", files: { "index.html": "<p>hi</p>" } }),
    );
    await vi.waitFor(() => expect(container.querySelector("iframe")).not.toBeNull());
    expect(container.querySelector("iframe")!.getAttribute("sandbox")).toBe(
      "allow-scripts allow-forms",
    );
    dom.dispose();
    await expect(pending).rejects.toBeInstanceOf(RunCancelledError);
    expect(container.querySelector("iframe")).toBeNull();
  });

  it("createDebouncedRunner runs only the last request of a burst", async () => {
    vi.useFakeTimers();
    try {
      const run = vi.fn(async (r: RunRequest) => result({ id: r.id }));
      const fake = { mode: "dom", run, eval: vi.fn(), dispose: vi.fn() } as unknown as Sandbox;
      const debounced = createDebouncedRunner(fake, 400);
      const a = debounced.schedule(request({ id: "a" }));
      vi.advanceTimersByTime(200);
      const b = debounced.schedule(request({ id: "b" }));
      vi.advanceTimersByTime(399);
      expect(run).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      await expect(a).resolves.toBeNull();
      await expect(b).resolves.toMatchObject({ id: "b" });
      expect(run).toHaveBeenCalledTimes(1);
      const c = debounced.schedule(request({ id: "c" }));
      debounced.cancel();
      await expect(c).resolves.toBeNull();
      run.mockRejectedValueOnce(new RunCancelledError());
      const d = debounced.schedule(request({ id: "d" }));
      vi.advanceTimersByTime(400);
      await expect(d).resolves.toBeNull();
      // A result that lands after a newer schedule is dropped.
      let finish!: (r: RunResult) => void;
      run.mockImplementationOnce(() => new Promise((r) => (finish = r)));
      const e = debounced.schedule(request({ id: "e" }));
      vi.advanceTimersByTime(400);
      const f = debounced.schedule(request({ id: "f" }));
      finish(result({ id: "e" }));
      await expect(e).resolves.toBeNull();
      vi.advanceTimersByTime(400);
      await expect(f).resolves.toMatchObject({ id: "f" });
    } finally {
      vi.useRealTimers();
    }
  });
});
