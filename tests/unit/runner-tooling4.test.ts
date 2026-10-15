/**
 * Content tooling pass 4 (runner side): `call` / `read` with `file` reach a linked module's
 * exports, `domEvents` with `settle: false` snapshots before timers fire, domSnapshot replies
 * carry every helper call since the run started, and the protocol validators accept the new
 * optional fields.
 */
import { afterEach, describe, expect, it } from "vitest";
import { resetHelpers } from "@/lib/helpers";
import { captureRealTimers, createMacrotask } from "@/lib/runner/sandbox/clock";
import { Executor, type ExecutorEnv } from "@/lib/runner/sandbox/executor";
import { validateHostMessage } from "@/lib/runner/sandbox/validate";
import type { PreparedProgram } from "@/lib/runner/program";
import {
  EvalOperationSchema,
  parseHostMessage,
  parseSandboxMessage,
  type RunRequest,
  type RunResult,
  type SandboxToHostMessage,
} from "@/lib/runner/types";

type G = typeof globalThis & Record<string, unknown> & { console: Console };
type ModuleImpl = (g: G) => Record<string, unknown>;
type Bind = (id: string, getters: Record<string, () => unknown>) => void;
type Helper = (name: string) => { setCell(x: number, y: number, c: string): void };

interface Harness {
  g: G;
  messages: SandboxToHostMessage[];
  imported: string[];
  run(request?: Partial<RunRequest>): Promise<RunResult>;
  send(message: unknown): Promise<SandboxToHostMessage>;
}

/** The executor with simulated modules; every module in `impls` is linked, the first is the entry. */
function harness(
  impls: Record<string, ModuleImpl>,
  mode: RunRequest["mode"] = "console",
  doc: Document | null = null,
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
  const namespaces = new Map<string, Record<string, unknown>>();
  const imported: string[] = [];
  let n = 0;
  const real = captureRealTimers(globalThis);
  const env: ExecutorEnv = {
    global: g,
    isWorker: mode === "console",
    document: doc,
    post: (message) => {
      messages.push(structuredClone(message));
    },
    createModuleUrl: (code) => {
      const url = `blob:test/${++n}`;
      codes.set(url, code);
      return url;
    },
    importModule: async (url) => {
      const code = codes.get(url) ?? "";
      const id = /^\/\*mod:([^*]+)\*\//.exec(code)?.[1];
      if (!id || !impls[id]) throw new TypeError(`Failed to fetch module: ${url}`);
      imported.push(id);
      // A module evaluates once; later imports hand back the same namespace.
      let ns = namespaces.get(id);
      if (!ns) {
        ns = impls[id]!(g);
        namespaces.set(id, ns);
      }
      return ns;
    },
    real,
    macrotask: createMacrotask(globalThis, real),
  };
  const executor = new Executor(env);
  executor.start(mode);
  return {
    g,
    messages,
    imported,
    async run(request = {}) {
      const ids = Object.keys(impls);
      const program: PreparedProgram = {
        modules: ids.map((id) => ({ id, file: id, code: `/*mod:${id}*/`, links: [], edits: [] })),
        entries: ids.slice(0, 1),
        errors: [],
        warnings: [],
      };
      await executor.handle({
        v: 1,
        type: "run",
        request: { id: "run-1", mode, files: {}, entry: "main.js", helpers: [], ...request },
        program,
      });
      const done = messages.filter((m) => m.type === "done").at(-1);
      if (!done || done.type !== "done") throw new Error("no done message");
      return done.result;
    },
    async send(message) {
      const before = messages.length;
      await executor.handle(message as never);
      return messages[before]!;
    },
  };
}

afterEach(() => {
  resetHelpers();
  document.body.innerHTML = "";
});

const evalRequest = (request: unknown, callId = "c") => ({
  v: 1,
  type: "evalRequest",
  runId: "run-1",
  callId,
  request,
});

describe("call and read with `file`", () => {
  const modules: Record<string, ModuleImpl> = {
    "main.js": (g) => {
      (g.__hoist$bind as Bind)("main.js", { total: () => 5 });
      return { fromMain: () => "main" };
    },
    "utils.js": () => ({ double: (n: number) => n * 2, LIMIT: 10 }),
  };

  it("reaches exports of a non-entry module, which the entry's lookup cannot see", async () => {
    const h = harness(modules);
    const result = await h.run();
    expect(Object.keys(result.exports)).toEqual(["fromMain"]);
    expect(Object.keys(result.globals)).toEqual(["total"]);

    const plain = await h.send(evalRequest({ op: "call", fn: "double", args: [] }));
    expect(plain).toMatchObject({
      type: "callResult",
      outcome: { ok: false, error: { name: "ReferenceError" } },
    });

    const scoped = await h.send(
      evalRequest({
        op: "call",
        fn: "double",
        args: [{ type: "number", value: 4 }],
        file: "utils.js",
      }),
    );
    expect(scoped).toMatchObject({ outcome: { ok: true, value: { type: "number", value: 8 } } });
    // `./utils.js` names the same module; the namespace is cached (one import per module).
    const dotted = await h.send(
      evalRequest({
        op: "call",
        fn: "double",
        args: [{ type: "number", value: 1 }],
        file: "./utils.js",
      }),
    );
    expect(dotted).toMatchObject({ outcome: { ok: true, value: { type: "number", value: 2 } } });
    expect(h.imported.filter((id) => id === "utils.js")).toHaveLength(1);

    expect(
      await h.send(evalRequest({ op: "read", name: "LIMIT", file: "utils.js" })),
    ).toMatchObject({
      type: "evalResult",
      found: true,
      value: { type: "number", value: 10 },
    });
    expect(await h.send(evalRequest({ op: "read", name: "LIMIT" }))).toMatchObject({
      found: false,
    });
    // An entry named explicitly still offers its top-level bindings.
    expect(await h.send(evalRequest({ op: "read", name: "total", file: "main.js" }))).toMatchObject(
      {
        found: true,
        value: { type: "number", value: 5 },
      },
    );
  });

  it("explains a missing export and a file the program does not load", async () => {
    const h = harness(modules);
    await h.run();
    expect(
      await h.send(evalRequest({ op: "call", fn: "triple", args: [], file: "utils.js" })),
    ).toMatchObject({
      outcome: {
        ok: false,
        error: {
          name: "ReferenceError",
          message: 'There is no export called "triple" in utils.js.',
        },
      },
    });
    const missing = await h.send(
      evalRequest({ op: "call", fn: "double", args: [], file: "nope.js" }),
    );
    expect(missing).toMatchObject({
      outcome: {
        ok: false,
        error: {
          name: "ReferenceError",
          message:
            'There is no file called "nope.js" in this program (it loads main.js, utils.js).',
        },
      },
    });
    expect(await h.send(evalRequest({ op: "read", name: "x", file: "nope.js" }))).toMatchObject({
      found: false,
    });
  });
});

describe("domEvents: settle and helperCalls", () => {
  function page(h: () => Harness) {
    return h();
  }

  const loadingPage = () => {
    document.body.innerHTML = '<button id="go">Go</button><p id="status">Idle</p>';
    return harness(
      {
        "main.js": (g) => {
          const status = document.querySelector("#status")!;
          (g.__hoist$helper as Helper)("hoist/grid").setCell(0, 0, "red");
          document.querySelector("#go")!.addEventListener("click", () => {
            status.textContent = "Loading…";
            (g.__hoist$helper as Helper)("hoist/grid").setCell(1, 1, "blue");
            (g.setTimeout as (cb: () => void, ms: number) => void)(() => {
              status.textContent = "Done";
            }, 1000);
          });
          return {};
        },
      },
      "dom",
      document,
    );
  };

  it("snapshots before pending timers fire with settle: false, and after them by default", async () => {
    const h = page(loadingPage);
    await h.run({ fakeClock: true });
    const events = [{ type: "click", selector: "#go" }];
    const early = await h.send(evalRequest({ op: "domEvents", events, settle: false }, "early"));
    expect(early).toMatchObject({ type: "domSnapshot", callId: "early" });
    if (early.type !== "domSnapshot") return;
    expect(early.html).toContain('<p id="status">Loading…</p>');

    // A second replay on the same run: the timer from the first click is still pending and fires
    // now, as does the new one; the snapshot shows the settled page.
    const settled = await h.send(evalRequest({ op: "domEvents", events }, "late"));
    if (settled.type !== "domSnapshot") return;
    expect(settled.html).toContain('<p id="status">Done</p>');
  });

  it("reports every helper call since the run started on the reply", async () => {
    const h = page(loadingPage);
    const result = await h.run({ fakeClock: true });
    expect(result.helperCalls.map((c) => c.fn)).toEqual(["setCell"]);
    const reply = await h.send(
      evalRequest({ op: "domEvents", events: [{ type: "click", selector: "#go" }] }, "r"),
    );
    if (reply.type !== "domSnapshot") throw new Error("no snapshot");
    expect(
      reply.helperCalls?.map((c) => c.args.map((a) => ("value" in a ? a.value : a.type))),
    ).toEqual([
      [0, 0, "red"],
      [1, 1, "blue"],
    ]);
    // The run's own record is unchanged by the replay.
    expect(h.messages.filter((m) => m.type === "helperCall")).toHaveLength(1);
  });
});

describe("protocol: optional file, settle and helperCalls", () => {
  const base = { v: 1, type: "evalRequest", runId: "r", callId: "c" };

  it("is accepted by the sandbox-side validator and by Zod", () => {
    const ops = [
      { op: "call", fn: "f", args: [], file: "utils.js" },
      { op: "read", name: "x", file: "./utils.js" },
      { op: "domEvents", events: [], settle: false },
      { op: "domEvents", events: [] },
    ];
    for (const op of ops) {
      expect(validateHostMessage({ ...base, request: op }), JSON.stringify(op)).not.toBeNull();
      expect(parseHostMessage({ ...base, request: op }), JSON.stringify(op)).not.toBeNull();
      expect(EvalOperationSchema.safeParse(op).success).toBe(true);
    }
    for (const op of [
      { op: "call", fn: "f", args: [], file: 3 },
      { op: "call", fn: "f", args: [], file: "" },
      { op: "read", name: "x", file: {} },
      { op: "domEvents", events: [], settle: "no" },
    ]) {
      expect(validateHostMessage({ ...base, request: op }), JSON.stringify(op)).toBeNull();
      expect(parseHostMessage({ ...base, request: op }), JSON.stringify(op)).toBeNull();
    }
    expect(
      parseSandboxMessage({
        v: 1,
        type: "domSnapshot",
        runId: "r",
        callId: "c",
        html: "<p></p>",
        helperCalls: [{ helper: "hoist/api", fn: "fetch", args: [], at: 1 }],
      }),
    ).toMatchObject({ helperCalls: [{ fn: "fetch" }] });
  });
});
