import { afterEach, describe, expect, it, vi } from "vitest";
import { Executor, type ExecutorEnv } from "@/lib/runner/sandbox/executor";
import { captureRealTimers, createMacrotask } from "@/lib/runner/sandbox/clock";
import { MAX_CONSOLE_ENTRIES } from "@/lib/runner/constants";
import { resetHelpers } from "@/lib/helpers";
import type { PreparedProgram } from "@/lib/runner/program";
import type { RunRequest, RunResult, SandboxToHostMessage } from "@/lib/runner/types";

type G = typeof globalThis & Record<string, unknown> & { console: Console; localStorage: Storage };
type ModuleImpl = (g: G, url: string) => Record<string, unknown> | Promise<Record<string, unknown>>;

interface Harness {
  g: G;
  executor: Executor;
  messages: SandboxToHostMessage[];
  codes: Map<string, string>;
  run(request?: Partial<RunRequest>, program?: Partial<PreparedProgram>): Promise<RunResult>;
  send(message: unknown): Promise<SandboxToHostMessage>;
  of<T extends SandboxToHostMessage["type"]>(type: T): Extract<SandboxToHostMessage, { type: T }>[];
}

function harness(
  impls: Record<string, ModuleImpl>,
  mode: RunRequest["mode"] = "console",
  document: Document | null = null,
): Harness {
  const g = Object.assign(new EventTarget(), {
    console: {} as Console,
    Math: Object.create(Math) as Math,
    Date,
    performance: { now: () => performance.now() },
    navigator: {},
  }) as unknown as G;
  const messages: SandboxToHostMessage[] = [];
  const codes = new Map<string, string>();
  const waiters: ((m: SandboxToHostMessage) => void)[] = [];
  let n = 0;
  const real = captureRealTimers(globalThis);
  const env: ExecutorEnv = {
    global: g,
    isWorker: mode === "console",
    document,
    post: (message) => {
      messages.push(structuredClone(message));
      for (const w of waiters.splice(0)) w(message);
    },
    createModuleUrl: (code) => {
      const url = `blob:test/${++n}`;
      codes.set(url, code);
      return url;
    },
    importModule: async (url) => {
      const code = codes.get(url) ?? "";
      const id = /^\/\*mod:([^*]+)\*\//.exec(code)?.[1];
      const helper = /__hoist\$helper\("([^"]+)"\)/.exec(code)?.[1];
      if (helper)
        return { default: (g.__hoist$helper as (n: string) => unknown)(helper) } as Record<
          string,
          unknown
        >;
      if (!id || !impls[id])
        throw new TypeError(`Failed to fetch dynamically imported module: ${url}`);
      return impls[id]!(g, url);
    },
    real,
    macrotask: createMacrotask(globalThis, real),
  };
  const executor = new Executor(env);
  executor.start(mode);
  const h: Harness = {
    g,
    executor,
    messages,
    codes,
    async run(request = {}, program = {}) {
      const ids = Object.keys(impls);
      const full: PreparedProgram = {
        modules: ids.map((id) => ({ id, file: id, code: `/*mod:${id}*/`, links: [], edits: [] })),
        entries: ids.slice(0, 1),
        errors: [],
        warnings: [],
        ...program,
      };
      await executor.handle({
        v: 1,
        type: "run",
        request: {
          id: "run-1",
          mode,
          files: {},
          entry: "main.js",
          helpers: [],
          ...request,
        } as RunRequest,
        program: full,
      });
      const done = h.of("done").at(-1);
      if (!done) throw new Error("no done message");
      return done.result;
    },
    async send(message) {
      const before = messages.length;
      await executor.handle(message as never);
      return messages[before]!;
    },
    of: (type) => messages.filter((m) => m.type === type) as never,
  };
  return h;
}

afterEach(() => {
  resetHelpers();
  document.body.innerHTML = "";
});

const text = (result: { console: RunResult["console"] }) =>
  result.console.map((c) => c.args.map((a) => ("value" in a ? String(a.value) : a.type)).join(" "));

describe("sandbox executor", () => {
  it("runs the entry, streams console output and captures exports and bindings", async () => {
    const h = harness({
      "main.js": (g) => {
        let total = 0;
        (g.__hoist$bind as (id: string, getters: Record<string, () => unknown>) => void)(
          "main.js",
          {
            total: () => total,
            later: () => {
              throw new ReferenceError("Cannot access 'later' before initialization");
            },
          },
        );
        total = 5;
        g.console.log("total is", total, { a: [1] });
        g.console.warn("careful");
        return {
          total,
          get broken(): unknown {
            throw new Error("tdz");
          },
        };
      },
    });
    expect(h.messages[0]).toEqual({ v: 1, type: "ready", mode: "console" });
    const result = await h.run();
    expect(result.ok).toBe(true);
    expect(text(result)).toEqual(["total is 5 object", "careful"]);
    expect(result.console.map((c) => c.level)).toEqual(["log", "warn"]);
    expect(result.exports).toEqual({ total: { type: "number", value: 5 } });
    expect(result.globals).toEqual({ total: { type: "number", value: 5 } });
    expect(result.storage).toEqual({});
    expect(h.of("console")).toHaveLength(2);
    expect(h.messages.at(-1)!.type).toBe("done");
  });

  it("reports program errors and warnings without running anything", async () => {
    const impl = vi.fn(() => ({}));
    const h = harness({ "main.js": impl });
    const result = await h.run(
      {},
      {
        errors: [
          {
            kind: "syntax",
            name: "SyntaxError",
            message: "Unexpected token",
            file: "main.js",
            line: 2,
            column: 5,
          },
        ],
        warnings: [{ message: "missing.css", file: "index.html", line: 3 }, { message: "plain" }],
      },
    );
    expect(impl).not.toHaveBeenCalled();
    expect(result.ok).toBe(false);
    expect(result.errors).toEqual([
      {
        kind: "syntax",
        name: "SyntaxError",
        message: "Unexpected token",
        file: "main.js",
        line: 2,
        column: 5,
      },
    ]);
    expect(result.console.map((c) => [c.level, c.file, c.line])).toEqual([
      ["warn", "index.html", 3],
      ["warn", undefined, undefined],
    ]);
  });

  it("replaces link placeholders with blob URLs, dependencies first", async () => {
    const order: string[] = [];
    const h = harness({
      "main.js": () => (order.push("main"), {}),
      "dep.js": () => (order.push("dep"), {}),
    });
    const depCode = "/*mod:dep.js*/";
    const mainCode = '/*mod:main.js*/import "@hoist:dep.js";import "@hoist:hoist/grid";';
    const link = (code: string, needle: string) => ({
      start: code.indexOf(needle),
      end: code.indexOf(needle) + needle.length,
    });
    await h.run(
      {},
      {
        modules: [
          { id: "dep.js", file: "dep.js", code: depCode, links: [], edits: [] },
          {
            id: "main.js",
            file: "main.js",
            code: mainCode,
            links: [
              { ...link(mainCode, '"@hoist:dep.js"'), edit: 0, kind: "module", target: "dep.js" },
              {
                ...link(mainCode, '"@hoist:hoist/grid"'),
                edit: 1,
                kind: "helper",
                target: "hoist/grid",
              },
            ],
            edits: [
              [1, 22, 15, 15],
              [1, 44, 19, 19],
            ],
          },
        ],
        entries: ["main.js"],
      },
    );
    const codes = [...h.codes.values()];
    expect(codes[0]).toBe(depCode);
    expect(codes[1]).toContain("export const setCell = h.setCell;");
    expect(codes[2]).toBe('/*mod:main.js*/import "blob:test/1";import "blob:test/2";');
    expect(order).toEqual(["main"]);
    const bad = harness({ "main.js": () => ({}) });
    const result = await bad.run(
      {},
      {
        modules: [
          {
            id: "main.js",
            file: "main.js",
            code: "x",
            links: [{ start: 0, end: 1, edit: 0, kind: "module", target: "ghost.js" }],
            edits: [],
          },
        ],
      },
    );
    expect(result.errors[0]!.message).toContain('module "ghost.js" was not linked');
  });

  it("reports what a module throws, mapped through the module table", async () => {
    const h = harness({
      "main.js": (g, url) => {
        g.console.log("before");
        const error = new TypeError("x is undefined");
        error.stack = `TypeError: x is undefined\n    at go (${url}:4:7)`;
        throw error;
      },
    });
    const result = await h.run();
    expect(result.ok).toBe(false);
    expect(text(result)).toEqual(["before"]);
    expect(result.errors).toEqual([
      expect.objectContaining({
        kind: "runtime",
        name: "TypeError",
        message: "x is undefined",
        file: "main.js",
        line: 4,
        column: 7,
      }),
    ]);
    expect(h.of("error")).toHaveLength(1);
  });

  it("reports a tripped loop guard once and keeps it tripped", async () => {
    const h = harness({
      "main.js": (g) => {
        const lg = g.__hoist$lg as {
          s(): number;
          n(): number;
          t(file: string, line: number): never;
        };
        expect(lg.s()).toBeGreaterThan(0);
        expect(lg.n()).toBeGreaterThan(0);
        try {
          lg.t("main.js", 3);
        } catch {
          // a learner catching it
        }
        expect(lg.s()).toBe(-Infinity);
        lg.t("main.js", 9);
        return {};
      },
    });
    const result = await h.run();
    expect(result.errors).toEqual([
      {
        kind: "loopGuard",
        name: "LoopGuardError",
        message: expect.stringContaining("3 seconds"),
        file: "main.js",
        line: 3,
      },
    ]);
  });

  it("stops recording console output at the limit and marks the result truncated", async () => {
    const h = harness({
      "main.js": (g) => {
        for (let i = 0; i < 100_000; i++) g.console.log(i);
        return {};
      },
    });
    const result = await h.run();
    expect(result.console).toHaveLength(MAX_CONSOLE_ENTRIES);
    expect(result.truncated).toBe(true);
    expect(h.of("console")).toHaveLength(MAX_CONSOLE_ENTRIES);
  });

  it("serves fixtures through fetch and waits for requests in flight", async () => {
    const h = harness({
      "main.js": (g) => {
        void (g.fetch as typeof fetch)("/later").then(async (res) =>
          g.console.log(res.status, await res.text()),
        );
        return {};
      },
    });
    const result = await h.run({
      fixtures: [{ method: "GET", url: "/later", status: 202, body: "ok", delayMs: 30 }],
    });
    expect(text(result)).toEqual(["202 ok"]);
    expect(result.helperCalls).toEqual([
      {
        helper: "hoist/api",
        fn: "fetch",
        args: [
          { type: "string", value: "GET" },
          { type: "string", value: "/later" },
        ],
        at: expect.any(Number),
      },
    ]);
    expect(h.of("helperCall")).toHaveLength(1);
  });

  it("runs timers instantly under the fake clock, including a top-level await", async () => {
    const h = harness({
      "main.js": async (g) => {
        const wait = (ms: number) =>
          new Promise<void>((r) => (g.setTimeout as (cb: () => void, ms: number) => void)(r, ms));
        await wait(60_000);
        g.console.log("waited", (g.Date as DateConstructor).now());
        (g.setTimeout as (cb: () => void, ms: number) => void)(() => g.console.log("after"), 1000);
        return {};
      },
    });
    const started = Date.now();
    const result = await h.run({ fakeClock: true, seed: 3 });
    expect(Date.now() - started).toBeLessThan(1000);
    expect(text(result)).toEqual(["waited 1736154060000", "after"]);
    expect(result.console.map((c) => c.at)).toEqual([60_000, 61_000]);
    expect((h.g.Math as Math).random()).toBeLessThan(1);
  });

  it("gives up on a module that is still awaiting at the deadline", async () => {
    const h = harness({ "main.js": () => new Promise(() => {}) });
    const result = await h.run({ timeoutMs: 450 });
    expect(result.errors).toEqual([
      expect.objectContaining({ kind: "timeout", name: "TimeoutError" }),
    ]);
  });

  it("round-trips storage and streams changes made after the run", async () => {
    const h = harness({
      "main.js": (g) => {
        g.localStorage.setItem("count", String(Number(g.localStorage.getItem("count")) + 1));
        return {};
      },
    });
    const result = await h.run({ storage: { count: "1" } });
    expect(result.storage).toEqual({ count: "2" });
    h.g.localStorage.setItem("count", "9");
    h.g.localStorage.setItem("other", "x");
    await Promise.resolve();
    expect(h.of("storage")).toEqual([
      { v: 1, type: "storage", runId: "run-1", storage: { count: "9", other: "x" } },
    ]);
    expect((h.g.sessionStorage as Storage).length).toBe(0);
  });

  it("answers call, read and replay requests", async () => {
    const h = harness({
      "main.js": (g) => {
        let count = 0;
        const api = {
          bump(by: number) {
            count += by;
            g.console.log("bumped");
            (g.__hoist$helper as (n: string) => { setCell(x: number, y: number, c: string): void })(
              "hoist/grid",
            ).setCell(0, 0, "red");
            return count;
          },
        };
        (g.__hoist$bind as (id: string, getters: Record<string, () => unknown>) => void)(
          "main.js",
          {
            count: () => count,
            api: () => api,
            nothing: () => null,
            broken: () => {
              throw new ReferenceError("tdz");
            },
          },
        );
        return {
          slow: () =>
            new Promise((r) =>
              (g.setTimeout as (cb: () => void, ms: number) => void)(() => r("slow done"), 5000),
            ),
          fail: () => {
            throw new RangeError("no");
          },
          rejects: async () => {
            throw new Error("async no");
          },
          notFn: 3,
          forever: () => new Promise(() => {}),
        };
      },
    });
    await h.run({ fakeClock: true, timeoutMs: 600 });
    const call = (fn: string, args: unknown[] = []) =>
      h.send({
        v: 1,
        type: "evalRequest",
        runId: "run-1",
        callId: fn,
        request: { op: "call", fn, args },
      });
    expect(await call("api.bump", [{ type: "number", value: 2 }])).toEqual({
      v: 1,
      type: "callResult",
      runId: "run-1",
      callId: "api.bump",
      outcome: { ok: true, value: { type: "number", value: 2 } },
      console: [expect.objectContaining({ level: "log" })],
      helperCalls: [expect.objectContaining({ helper: "hoist/grid", fn: "setCell" })],
    });
    expect(h.of("console")).toHaveLength(0);
    expect(await call("slow")).toMatchObject({
      outcome: { ok: true, value: { type: "string", value: "slow done" } },
    });
    expect(await call("fail")).toMatchObject({
      outcome: { ok: false, error: { name: "RangeError", message: "no" } },
    });
    expect(await call("rejects")).toMatchObject({
      outcome: { ok: false, error: { message: "async no" } },
    });
    expect(await call("notFn")).toMatchObject({
      outcome: { ok: false, error: { name: "TypeError" } },
    });
    expect(await call("ghost")).toMatchObject({
      outcome: { ok: false, error: { name: "ReferenceError" } },
    });
    expect(await call("nothing.deeper")).toMatchObject({
      outcome: { ok: false, error: { message: 'Cannot read "deeper" because nothing is null.' } },
    });
    expect(await call("forever")).toMatchObject({
      outcome: { ok: false, error: { name: "TimeoutError" } },
    });
    const read = (name: string) =>
      h.send({
        v: 1,
        type: "evalRequest",
        runId: "run-1",
        callId: "r",
        request: { op: "read", name },
      });
    expect(await read("count")).toEqual({
      v: 1,
      type: "evalResult",
      runId: "run-1",
      callId: "r",
      found: true,
      value: { type: "number", value: 2 },
    });
    expect(await read("notFn")).toMatchObject({ found: true, value: { type: "number", value: 3 } });
    expect(await read("missing")).toEqual({
      v: 1,
      type: "evalResult",
      runId: "run-1",
      callId: "r",
      found: false,
    });
    expect(await read("broken")).toMatchObject({ found: false });
    const events = await h.send({
      v: 1,
      type: "evalRequest",
      runId: "run-1",
      callId: "d",
      request: { op: "domEvents", events: [] },
    });
    expect(events).toMatchObject({
      type: "domSnapshot",
      callId: "d",
      html: "",
      errors: [{ message: expect.stringContaining("console mode") }],
    });
    expect(await h.send({ v: 1, type: "ping", nonce: "n1" })).toEqual({
      v: 1,
      type: "pong",
      nonce: "n1",
    });
    await h.executor.handle({ v: 1, type: "replay", runId: "run-1" });
    expect(h.executor.isFinished).toBe(true);
  });

  it("refuses eval requests for another or an unfinished run", async () => {
    const h = harness({ "main.js": () => ({}) });
    const early = await h.send({
      v: 1,
      type: "evalRequest",
      runId: "run-1",
      callId: "c",
      request: { op: "call", fn: "f", args: [] },
    });
    expect(early).toMatchObject({ type: "callResult", outcome: { ok: false } });
    await h.run();
    expect(
      await h.send({
        v: 1,
        type: "evalRequest",
        runId: "other",
        callId: "c",
        request: { op: "read", name: "x" },
      }),
    ).toMatchObject({
      type: "evalResult",
      found: false,
    });
    expect(
      await h.send({
        v: 1,
        type: "evalRequest",
        runId: "other",
        callId: "c",
        request: { op: "domEvents", events: [] },
      }),
    ).toMatchObject({
      type: "domSnapshot",
      errors: [{ message: expect.stringContaining("no finished run") }],
    });
    // A second run in the same sandbox context is ignored.
    const count = h.messages.length;
    await h.executor.handle({
      v: 1,
      type: "run",
      request: { id: "run-2", mode: "console", files: {}, entry: "main.js", helpers: [] },
    });
    expect(h.messages.length).toBe(count);
  });

  it("resolves dynamic imports of linked files and helpers, and rejects others", async () => {
    const results: unknown[] = [];
    const h = harness({
      "main.js": async (g) => {
        const imp = (
          g.__hoist$imp as (importer: string) => (spec: unknown) => Promise<Record<string, unknown>>
        )("main.js");
        results.push((await imp("./dep.js")).value);
        results.push(typeof (await imp("hoist/grid")).default);
        for (const spec of ["./other.js", "lodash", "hoist/nope"]) {
          await imp(spec).catch((e: Error) => results.push(e.message));
        }
        return {};
      },
      "dep.js": () => ({ value: 42 }),
    });
    await h.run();
    expect(results).toEqual([
      42,
      "object",
      expect.stringContaining('Cannot import "./other.js"'),
      expect.stringContaining("Hoist can only import your own files"),
      'There is no helper called "hoist/nope".',
    ]);
  });

  it("reports uncaught errors and unhandled rejections from events", async () => {
    const h = harness({ "main.js": () => ({}) });
    await h.run();
    h.g.dispatchEvent(Object.assign(new Event("error"), { error: new Error("from a handler") }));
    h.g.dispatchEvent(Object.assign(new Event("error"), { message: "Script error." }));
    h.g.dispatchEvent(
      Object.assign(new Event("unhandledrejection"), { reason: new Error("lost") }),
    );
    expect(h.of("error").map((m) => [m.error.kind, m.error.message])).toEqual([
      ["runtime", "from a handler"],
      ["runtime", "Script error."],
      ["unhandledRejection", "lost"],
    ]);
  });

  it("runs hoist/test after the module body", async () => {
    const h = harness({
      "main.js": (g) => {
        const t = (
          g.__hoist$helper as (n: string) => {
            test(n: string, f: () => void): void;
            expect(v: unknown): { toBe(x: unknown): void };
          }
        )("hoist/test");
        t.test("ok", () => t.expect(1).toBe(1));
        t.test("bad", () => t.expect(1).toBe(2));
        return {};
      },
    });
    const result = await h.run();
    expect(result.helperCalls.filter((c) => c.helper === "hoist/test").map((c) => c.fn)).toEqual([
      "testResult",
      "testResult",
      "summary",
    ]);
    expect(text(result)).toEqual(["✓ ok", "✗ bad: Expected 1 to be 2.", "1 passed, 1 failed"]);
  });

  it("dom mode: snapshots the page, replays events, mirrors bindings and keeps the page in place", async () => {
    document.body.innerHTML =
      '<button id="b">0</button><a id="away" href="/x">x</a><a id="hash" href="#top">top</a><form id="f"><button id="send">s</button></form>';
    const h = harness(
      {
        "main.js": (g) => {
          let clicks = 0;
          const greet = () => "hi";
          (g.__hoist$bind as (id: string, getters: Record<string, () => unknown>) => void)(
            "main.js",
            {
              clicks: () => clicks,
              greet: () => greet,
              console: () => "shadowed",
            },
          );
          document.querySelector("#b")!.addEventListener("click", () => {
            clicks++;
            document.querySelector("#b")!.textContent = String(clicks);
            g.console.log("click", clicks);
          });
          return {};
        },
      },
      "dom",
      document,
    );
    const result = await h.run();
    expect(result.dom?.html).toContain('<button id="b">0</button>');
    expect(h.of("domSnapshot")).toHaveLength(1);
    expect((h.g.greet as () => string)()).toBe("hi");
    const reply = await h.send({
      v: 1,
      type: "evalRequest",
      runId: "run-1",
      callId: "e",
      request: {
        op: "domEvents",
        events: [
          { type: "click", selector: "#b" },
          { type: "click", selector: "#b" },
          { type: "click", selector: "#away" },
          { type: "click", selector: "#hash" },
          { type: "click", selector: "#send" },
          { type: "click", selector: "#ghost" },
        ],
        styles: { "#b": ["display", "color"], "#none": ["color"], "[bad": ["color"] },
      },
    });
    expect(reply).toMatchObject({ type: "domSnapshot", callId: "e" });
    if (reply.type !== "domSnapshot") return;
    expect(reply.html).toContain('<button id="b">2</button>');
    expect(text({ console: reply.console })).toEqual([
      "click 1",
      "click 2",
      'Links do not open in the preview (clicked a link to "/x").',
      "The form was submitted, which would reload the page. Call event.preventDefault() in your submit handler to keep the page as it is.",
    ]);
    expect(reply.errors).toEqual([
      { kind: "runtime", name: "Error", message: expect.stringContaining('"#ghost"') },
    ]);
    expect(reply.styles).toEqual({ "#b": { display: "inline-block", color: expect.any(String) } });
  });

  it("dom mode: domEvents replies carry live properties, reflected form state and storage", async () => {
    document.body.innerHTML =
      '<input id="name"><input id="ok" type="checkbox"><button id="go">go</button>';
    const h = harness(
      {
        "main.js": (g) => {
          document.querySelector("#go")!.addEventListener("click", () => {
            (document.querySelector("#name") as HTMLInputElement).value = "Ada";
            (document.querySelector("#ok") as HTMLInputElement).checked = true;
            g.localStorage.setItem("name", "Ada");
          });
          return {};
        },
      },
      "dom",
      document,
    );
    const result = await h.run({ storage: { visits: "1" } });
    expect(result.storage).toEqual({ visits: "1" });
    await h.send({
      v: 1,
      type: "evalRequest",
      runId: "run-1",
      callId: "p",
      request: {
        op: "domEvents",
        events: [{ type: "click", selector: "#go" }],
        props: { "#name": ["value", "nope"], "#ok": ["checked"], "#none": ["value"] },
      },
    });
    // The click also streams a `storage` message; the reply is the snapshot with the callId.
    const reply = h.of("domSnapshot").find((m) => m.callId === "p");
    if (!reply) throw new Error("no reply");
    expect(reply.props).toEqual({
      "#name": { value: { type: "string", value: "Ada" }, nope: { type: "undefined" } },
      "#ok": { checked: { type: "boolean", value: true } },
    });
    expect(reply.storage).toEqual({ visits: "1", name: "Ada" });
    expect(reply.html).toContain('<input id="name" value="Ada">');
    expect(reply.html).toContain('<input id="ok" type="checkbox" checked="">');
    // The live page keeps its attributes; only the snapshot reflects the properties.
    expect(document.querySelector("#name")!.hasAttribute("value")).toBe(false);
  });
});
