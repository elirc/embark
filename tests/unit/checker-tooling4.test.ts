/**
 * Content tooling pass 4 (checker side): `call` and `value` with `file`, `helperCalls` with
 * `events`, `settle: false` on dom/storage/value/helperCalls checks, and the new `structure`
 * keywords.
 */
import { describe, expect, it } from "vitest";
import { runTask } from "@/lib/checker";
import { isKnownKeyword, KEYWORD_NAMES, matchesKeyword } from "@/lib/checker/checks/structure";
import { parseSource, walkAll } from "@/lib/checker/parse";
import { CheckSchema } from "@/lib/content/schemas";
import type { EvalReply } from "@/lib/runner";
import type { EvalOperation, RunRequest, RunResult } from "@/lib/runner/types";
import { FakeSandbox, sv } from "../fixtures/sandbox/fake-sandbox";

const check = (input: unknown) => CheckSchema.parse(input);

const files = {
  "main.js": 'import { double } from "./utils.js";\nexport const total = double(2);\n',
  "utils.js": "export const double = (n) => n * 2;\nexport const LIMIT = 10;\n",
};

const request = (mode: RunRequest["mode"] = "console"): RunRequest => ({
  id: "r1",
  mode,
  files: mode === "dom" ? { "index.html": "<p></p>", ...files } : files,
  entry: mode === "dom" ? "index.html" : "main.js",
  helpers: [],
});

const snapshot = (extra: Partial<Extract<EvalReply, { op: "domEvents" }>> = {}): EvalReply => ({
  op: "domEvents",
  html: '<html><body><p id="status">Loading…</p></body></html>',
  console: [],
  errors: [],
  ...extra,
});

async function verdicts(
  inputs: unknown[],
  result: Partial<RunResult>,
  onEval: (op: EvalOperation) => EvalReply,
  mode: RunRequest["mode"] = "console",
) {
  const ops: EvalOperation[] = [];
  const sandbox = new FakeSandbox(
    mode,
    () => result,
    (op) => {
      ops.push(op);
      return onEval(op);
    },
  );
  const task = await runTask(sandbox, request(mode), inputs.map(check));
  return { results: task.results, ops };
}

describe("call with file", () => {
  const base = { type: "call", fn: "double", args: [3], expected: 6, message: "Double it." };
  const utils = (op: EvalOperation): EvalReply => {
    if (op.op !== "call") throw new Error("unexpected");
    if (op.file === "utils.js" && op.fn === "double") {
      return { op: "call", outcome: { ok: true, value: sv(6) }, console: [], helperCalls: [] };
    }
    return {
      op: "call",
      outcome: {
        ok: false,
        error: {
          kind: "runtime",
          name: "ReferenceError",
          message: op.file
            ? `There is no export called "${op.fn}" in ${op.file}.`
            : `There is no function or variable called "${op.fn}" at the top level of your code.`,
        },
      },
      console: [],
      helperCalls: [],
    };
  };

  it("sends the file with the call operation and reads the reply", async () => {
    const { results, ops } = await verdicts([{ ...base, file: "utils.js" }, base], {}, utils);
    expect(ops[0]).toMatchObject({ op: "call", fn: "double", file: "utils.js" });
    expect(ops[1]).not.toHaveProperty("file");
    expect(results[0]!.pass).toBe(true);
    expect(results[1]!.message).toBe("Double it. Found: there is no function called `double`.");
  });

  it("names the module in the Found clause, and a file the program lacks", async () => {
    const { results, ops } = await verdicts(
      [
        { ...base, fn: "triple", file: "utils.js" },
        { ...base, file: "nope.js" },
      ],
      {},
      utils,
    );
    expect(results[0]!.message).toBe(
      "Double it. Found: there is no function called `triple` exported from utils.js.",
    );
    expect(results[1]!.message).toBe("Double it. Found: there is no file called nope.js.");
    expect(ops).toHaveLength(1); // the missing file never reaches the sandbox
  });
});

describe("value with file", () => {
  const base = { type: "value", name: "LIMIT", expected: 10, message: "Export the limit." };

  it("reads the export through the sandbox instead of the entry's exports", async () => {
    const { results, ops } = await verdicts(
      [{ ...base, file: "utils.js" }, base, { ...base, name: "total", expected: 4 }],
      { exports: { total: sv(4) } },
      (op) =>
        op.op === "read" && op.file === "utils.js" && op.name === "LIMIT"
          ? { op: "read", found: true, value: sv(10) }
          : { op: "read", found: false },
    );
    expect(ops).toEqual([{ op: "read", name: "LIMIT", file: "utils.js" }]);
    expect(results.map((r) => r.pass)).toEqual([true, false, true]);
    expect(results[1]!.message).toBe(
      "Export the limit. Found: no top-level variable called `LIMIT`.",
    );
  });

  it("explains a missing export, a missing file and a path into the export", async () => {
    const { results } = await verdicts(
      [
        { ...base, name: "MAX", file: "utils.js" },
        { ...base, file: "nope.js" },
        { ...base, name: "settings.limit", expected: 3, file: "utils.js" },
        { ...base, file: "./utils.js" },
      ],
      {},
      (op) =>
        op.op === "read" && op.name === "settings"
          ? { op: "read", found: true, value: sv({ limit: 3 }) }
          : op.op === "read" && op.name === "LIMIT" && op.file === "./utils.js"
            ? { op: "read", found: true, value: sv(10) }
            : { op: "read", found: false },
    );
    expect(results[0]!.message).toBe(
      "Export the limit. Found: no export called `MAX` in utils.js.",
    );
    expect(results[1]!.message).toBe("Export the limit. Found: there is no file called nope.js.");
    expect(results[2]!.pass).toBe(true);
    // `./utils.js` names the same file as `utils.js` (the sandbox normalises it too).
    expect(results[3]!.pass).toBe(true);
  });

  it("with events, replays them and then reads from the module (settle honoured)", async () => {
    const { results, ops } = await verdicts(
      [
        {
          ...base,
          name: "state.loading",
          expected: true,
          file: "state.js",
          events: [{ type: "click", selector: "#go" }],
          settle: false,
        },
      ],
      { dom: { html: "<p></p>" } },
      (op) =>
        op.op === "read" ? { op: "read", found: true, value: sv({ loading: true }) } : snapshot(),
      "dom",
    );
    // `state.js` is not among the request's files, so the check fails before any replay …
    expect(results[0]!.message).toContain("there is no file called state.js");
    expect(ops).toHaveLength(0);
  });

  it("with events and a file that exists, sends settle: false and the file on the read", async () => {
    const { results, ops } = await verdicts(
      [
        {
          type: "value",
          name: "LIMIT",
          expected: 10,
          message: "m",
          file: "utils.js",
          events: [{ type: "click", selector: "#go" }],
          settle: false,
        },
      ],
      { dom: { html: "<p></p>" } },
      (op) => (op.op === "read" ? { op: "read", found: true, value: sv(10) } : snapshot()),
      "dom",
    );
    expect(results[0]!.pass).toBe(true);
    expect(ops[0]).toMatchObject({ op: "domEvents", settle: false });
    expect(ops[1]).toEqual({ op: "read", name: "LIMIT", file: "utils.js" });
  });
});

describe("helperCalls with events", () => {
  const base = {
    type: "helperCalls",
    helper: "hoist/api",
    countOf: "fetch",
    exactly: 2,
    events: [{ type: "click", selector: "#load" }],
    message: "Each click sends one request.",
  };
  const fetchCall = (path: string) => ({
    helper: "hoist/api",
    fn: "fetch",
    args: [sv("GET"), sv(path)],
    at: 0,
  });

  it("counts the run's calls plus the calls made during the events", async () => {
    const { results, ops } = await verdicts(
      [base, { ...base, exactly: 1, events: undefined }],
      { helperCalls: [fetchCall("/first")], dom: { html: "<p></p>" } },
      () => snapshot({ helperCalls: [fetchCall("/first"), fetchCall("/second")] }),
      "dom",
    );
    expect(results.map((r) => r.pass)).toEqual([true, true]);
    expect(ops).toEqual([{ op: "domEvents", events: [{ type: "click", selector: "#load" }] }]);
  });

  it("passes settle: false along and fails loudly with a runtime that reports no calls", async () => {
    const { results, ops } = await verdicts(
      [{ ...base, settle: false }],
      { helperCalls: [fetchCall("/first"), fetchCall("/second")], dom: { html: "<p></p>" } },
      () => snapshot(),
      "dom",
    );
    expect(ops[0]).toMatchObject({ op: "domEvents", settle: false });
    expect(results[0]!.message).toBe(
      "Each click sends one request. Found: the page did not report its helper calls after the events.",
    );
  });

  it("works with sequences and predicates too", async () => {
    const { results } = await verdicts(
      [
        {
          type: "helperCalls",
          helper: "hoist/api",
          sequence: [
            { fn: "fetch", args: ["GET", "/first"] },
            { fn: "fetch", args: ["GET", "/second"] },
          ],
          order: "exact",
          events: [{ type: "click", selector: "#load" }],
          message: "Two requests in order.",
        },
      ],
      { helperCalls: [fetchCall("/first")], dom: { html: "<p></p>" } },
      () => snapshot({ helperCalls: [fetchCall("/first"), fetchCall("/second")] }),
      "dom",
    );
    expect(results[0]!.pass).toBe(true);
  });
});

describe("settle: false on dom and storage checks", () => {
  it("is forwarded to the replay and needs events", async () => {
    const { results, ops } = await verdicts(
      [
        {
          type: "dom",
          selector: "#status",
          text: "Loading…",
          events: [{ type: "click", selector: "#go" }],
          settle: false,
          message: "Show a loading state.",
        },
        {
          type: "storage",
          key: "draft",
          equals: "1",
          events: [{ type: "input", selector: "#box", value: "1" }],
          settle: false,
          message: "Save the draft at once.",
        },
        {
          type: "dom",
          selector: "#status",
          text: "Loading…",
          events: [{ type: "click", selector: "#go" }],
          message: "Settled.",
        },
      ],
      { dom: { html: "<p></p>" } },
      () => snapshot({ storage: { draft: "1" } }),
      "dom",
    );
    expect(results.map((r) => r.pass)).toEqual([true, true, true]);
    expect(ops.map((o) => (o.op === "domEvents" ? o.settle : "?"))).toEqual([
      false,
      false,
      undefined,
    ]);
    for (const type of ["dom", "storage", "value", "helperCalls"]) {
      const input = {
        type,
        selector: "#a",
        key: "k",
        name: "n",
        helper: "hoist/api",
        countOf: "fetch",
        min: 1,
        expected: 1,
        settle: false,
        message: "m",
      };
      const parsed = CheckSchema.safeParse(input);
      expect(parsed.success, type).toBe(false);
      expect(JSON.stringify(parsed.error?.issues)).toContain("`settle: false` needs `events`");
      expect(
        CheckSchema.safeParse({ ...input, events: [{ type: "click", selector: "#a" }] }).success,
        type,
      ).toBe(true);
    }
  });
});

describe("structure keywords (content tooling pass 4)", () => {
  function has(source: string, name: string): boolean {
    const ast = parseSource(source);
    if (!ast) throw new Error(`does not parse: ${source}`);
    let found = false;
    walkAll(ast, (node) => {
      if (matchesKeyword(node, name)) found = true;
      return found;
    });
    return found;
  }

  it("matches each documented keyword", () => {
    const yes: [string, string][] = [
      ["class A { static count = 0; }", "static"],
      ["class A { static make() {} }", "static"],
      ["class A { static { A.ready = true; } }", "static"],
      ["class A { #secret = 1; }", "#private"],
      ["class A { #hide() {} }", "private"],
      ["class A { #x; read() { return this.#x; } }", "#private"],
      ["class A { #x; static is(o) { return #x in o; } }", "#private"],
      ["class A { get size() { return 1; } }", "get"],
      ["const o = { get size() { return 1; } };", "get"],
      ["class A { set size(v) {} }", "set"],
      ["const o = { set size(v) {} };", "set"],
      ["class A { constructor() {} }", "constructor"],
      ["function* g() { yield 1; }", "yield"],
      ["function* g() { yield* other(); }", "yield*"],
      ["function* g() {}", "function*"],
      ["const g = function* () {};", "generator"],
      ["async function f() { await x; }", "await"],
      ["async function f() { for await (const x of y) {} }", "await"],
      ["a?.b", "?."],
      ["a?.()", "?."],
      ["a ?? b", "??"],
      ["a ??= b", "??="],
      ["class B extends A {}", "extends"],
      ["class B extends A { m() { super.m(); } }", "super"],
      ["new Map()", "new"],
      ["typeof a", "typeof"],
      ["a instanceof B", "instanceof"],
      ["'k' in o", "in"],
      ["for (const k in o) {}", "in"],
      ["for (const x of xs) {}", "of"],
      ["delete o.k", "delete"],
      ["void 0", "void"],
      ["throw new Error('x')", "throw"],
      ["try {} catch {}", "try"],
      ["try {} catch (e) {}", "catch"],
      ["try {} finally {}", "finally"],
      ["switch (a) { case 1: break; }", "switch"],
      ["switch (a) { case 1: break; }", "case"],
      ["switch (a) { case 1: break; }", "break"],
      ["for (;;) { continue; }", "continue"],
      ["class A {}", "class"],
      ["const A = class {};", "class"],
      ["import x from './x.js';", "import"],
      ["import('./x.js')", "import"],
      ["export const a = 1;", "export"],
      ["export default 1;", "export"],
      ["export * from './x.js';", "export"],
    ];
    for (const [src, name] of yes) expect([src, name, has(src, name)]).toEqual([src, name, true]);
  });

  it("does not match look-alikes", () => {
    const no: [string, string][] = [
      ["class A { count = 0; make() {} }", "static"],
      ["class A { secret = 1; hide() {} }", "#private"],
      ["const o = { size: 1 }; o.size;", "get"],
      ["class A { size(v) {} }", "set"],
      ["class A { make() {} }", "constructor"],
      ["function* g() { yield 1; }", "yield*"],
      ["function f() {}", "function*"],
      ["a.b", "?."],
      ["a || b", "??"],
      ["class A {}", "extends"],
      ["typeof a", "delete"],
      ["try {} catch {}", "finally"],
      ["switch (a) { default: }", "case"],
    ];
    for (const [src, name] of no) expect([src, name, has(src, name)]).toEqual([src, name, false]);
  });

  it("knows every documented keyword and the operators, and nothing else", () => {
    for (const name of KEYWORD_NAMES) expect([name, isKnownKeyword(name)]).toEqual([name, true]);
    for (const op of ["===", "!==", "+=", "++", "!", "**", "&&", "||"]) {
      expect([op, isKnownKeyword(op)]).toEqual([op, true]);
    }
    for (const bad of ["unknown-keyword", "loop", "variable", "arrow", ""]) {
      expect([bad, isKnownKeyword(bad)]).toEqual([bad, false]);
    }
  });
});
