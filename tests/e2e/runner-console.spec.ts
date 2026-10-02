import { expect, test } from "@playwright/test";
import {
  consoleText,
  evalOp,
  expectNoErrors,
  finishRun,
  openHarness,
  pageRoundTrip,
  runCode,
  startRun,
} from "./runner-harness";

test.describe.configure({ timeout: 120_000 });

test.beforeEach(async ({ page }) => {
  await openHarness(page);
});

test.describe("console mode runner", () => {
  test("a two-file import returns the right export and console output", async ({ page }) => {
    const result = await runCode(page, "console", {
      "main.js": [
        'import { add, label } from "./lib/math.js";',
        "const total = add(2, 3);",
        "console.log(label, total);",
        "export const doubled = total * 2;",
        "",
      ].join("\n"),
      "lib/math.js":
        'export function add(a, b) {\n  return a + b;\n}\nexport const label = "Total:";\n',
    });
    expectNoErrors(result);
    expect(consoleText(result)).toEqual(["Total: 5"]);
    expect(result.console[0]).toMatchObject({ level: "log", file: "main.js", line: 3 });
    expect(result.exports.doubled).toEqual({ type: "number", value: 10 });
    expect(result.globals.total).toEqual({ type: "number", value: 5 });
  });

  test("a syntax error is reported before running, with its line", async ({ page }) => {
    const result = await runCode(page, "console", {
      "main.js": 'console.log("before");\nconst x = ;\nconsole.log("after");\n',
    });
    expect(result.ok).toBe(false);
    expect(result.console).toEqual([]);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toMatchObject({
      kind: "syntax",
      name: "SyntaxError",
      file: "main.js",
      line: 2,
      column: 11,
    });
  });

  test("a runtime ReferenceError in an imported file maps to that file and line", async ({
    page,
  }) => {
    const result = await runCode(page, "console", {
      "main.js": 'import { greet } from "./greet.js";\nconsole.log("start");\ngreet("Ada");\n',
      "greet.js":
        'export function greet(name) {\n  const message = "Hi " + name;\n  console.log(mesage);\n}\n',
    });
    expect(result.ok).toBe(false);
    expect(consoleText(result)).toEqual(["start"]);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toMatchObject({
      kind: "runtime",
      name: "ReferenceError",
      file: "greet.js",
      line: 3,
      column: 15,
    });
    expect(result.errors[0]!.message).toContain("mesage");
    expect(result.errors[0]!.stack).toContain("greet.js:3:15");
    expect(result.errors[0]!.stack).toContain("main.js:3");
  });

  test("an infinite loop ends with a loopGuard error within about 3 seconds and the page stays responsive", async ({
    page,
  }) => {
    await startRun(page, "console", { "main.js": "let n = 0;\nfor (;;) {\n  n++;\n}\n" }, "loop");
    // The loop runs in a worker inside the sandbox frame: the app page keeps responding.
    expect(await pageRoundTrip(page)).toBeLessThan(1_000);
    const result = await finishRun(page, "loop");
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toMatchObject({
      kind: "loopGuard",
      name: "LoopGuardError",
      file: "main.js",
      line: 2,
    });
    expect(result.errors[0]!.message).toBe(
      "This loop has been running for 3 seconds. Check that its condition eventually becomes false.",
    );
    expect(result.wallMs).toBeGreaterThan(2_900);
    expect(result.wallMs).toBeLessThan(4_500);
    expect(await pageRoundTrip(page)).toBeLessThan(1_000);
  });

  test("deep recursion is reported as stackOverflow", async ({ page }) => {
    const result = await runCode(page, "console", {
      "main.js": "function down(n) {\n  return down(n + 1) + 1;\n}\ndown(0);\n",
    });
    expect(result.errors).toHaveLength(1);
    // V8 reports the overflow at the function's entry (line 1) or at the recursive call (line 2).
    expect(result.errors[0]).toMatchObject({
      kind: "stackOverflow",
      name: "RangeError",
      file: "main.js",
    });
    expect(result.errors[0]!.line).toBeLessThanOrEqual(2);
    expect(result.errors[0]!.message).toContain("base case");
    expect(await pageRoundTrip(page)).toBeLessThan(1_000);
  });

  test("a 1,000,000-line console flood is truncated and the page stays responsive", async ({
    page,
  }) => {
    const result = await runCode(page, "console", {
      "main.js":
        'for (let i = 0; i < 1000000; i++) {\n  console.log("line", i);\n}\nconsole.log("never shown");\n',
    });
    expectNoErrors(result);
    expect(result.truncated).toBe(true);
    expect(result.console).toHaveLength(1_000);
    expect(consoleText(result)[999]).toBe("line 999");
    expect(await pageRoundTrip(page)).toBeLessThan(1_000);
  });

  test("a mocked request resolves fixture JSON and a fail fixture rejects", async ({ page }) => {
    const result = await runCode(
      page,
      "console",
      {
        "main.js": [
          'const res = await fetch("/tides?station=harbor");',
          "const data = await res.json();",
          "console.log(res.status, data.station, data.high);",
          "try {",
          '  await fetch("https://api.hoist.test/broken");',
          "} catch (error) {",
          '  console.log("failed:", error.name);',
          "}",
          'const missing = await fetch("/nothing-here");',
          "console.log(missing.status);",
          "",
        ].join("\n"),
      },
      {
        fixtures: [
          {
            method: "GET",
            url: "/tides?station=*",
            status: 200,
            body: { station: "harbor", high: 4.1 },
            delayMs: 50,
          },
          { method: "GET", url: "/broken", status: 200, fail: true },
        ],
      },
    );
    expectNoErrors(result);
    expect(consoleText(result)).toEqual(["200 harbor 4.1", "failed: TypeError", "404"]);
    const fetches = result.helperCalls.filter((c) => c.helper === "hoist/api" && c.fn === "fetch");
    expect(fetches.map((c) => c.args.map((a) => ("value" in a ? a.value : null)))).toEqual([
      ["GET", "/tides?station=harbor"],
      ["GET", "/broken"],
      ["GET", "/nothing-here"],
    ]);
  });

  test("the fake clock makes setTimeout chains and fixture delays resolve instantly", async ({
    page,
  }) => {
    const result = await runCode(
      page,
      "console",
      {
        "main.js": [
          "const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));",
          "const start = Date.now();",
          "await wait(10000);",
          "await wait(20000);",
          'const res = await fetch("/slow");',
          "console.log(Date.now() - start, (await res.json()).ok);",
          'setTimeout(() => console.log("later", new Date().toISOString()), 60000);',
          "",
        ].join("\n"),
      },
      {
        fakeClock: true,
        fixtures: [{ method: "GET", url: "/slow", status: 200, body: { ok: true }, delayMs: 5000 }],
      },
    );
    expectNoErrors(result);
    expect(consoleText(result)).toEqual(["35000 true", "later 2025-01-06T09:01:35.000Z"]);
    expect(result.wallMs).toBeLessThan(2_500);
  });

  test("a seed makes Math.random repeatable", async ({ page }) => {
    const files = {
      "main.js":
        "export const rolls = Array.from({ length: 5 }, () => Math.ceil(Math.random() * 6));\n",
    };
    const a = await runCode(page, "console", files, { seed: 42 });
    const b = await runCode(page, "console", files, { seed: 42 });
    const c = await runCode(page, "console", files, { seed: 7 });
    expect(a.exports.rolls).toEqual(b.exports.rolls);
    expect(a.exports.rolls).not.toEqual(c.exports.rolls);
  });

  test("eval: call a function (with obj.method and async), read a binding", async ({ page }) => {
    const result = await runCode(page, "console", {
      "main.js": [
        "let count = 0;",
        "export function add(a, b) { console.log('adding'); return a + b; }",
        "export const counter = { bump(by) { count += by; return count; } };",
        "export async function later(x) { await new Promise((r) => setTimeout(r, 50)); return x * 2; }",
        "function fail() { throw new TypeError('nope'); }",
        "",
      ].join("\n"),
    });
    expectNoErrors(result);
    const call = await evalOp(page, result.id, {
      op: "call",
      fn: "add",
      args: [
        { type: "number", value: 2 },
        { type: "number", value: 3 },
      ],
    });
    expect(call).toMatchObject({
      op: "call",
      outcome: { ok: true, value: { type: "number", value: 5 } },
    });
    expect(call.op === "call" && call.console.length).toBe(1);
    const bump = await evalOp(page, result.id, {
      op: "call",
      fn: "counter.bump",
      args: [{ type: "number", value: 4 }],
    });
    expect(bump).toMatchObject({ outcome: { ok: true, value: { type: "number", value: 4 } } });
    const read = await evalOp(page, result.id, { op: "read", name: "count" });
    expect(read).toEqual({ op: "read", found: true, value: { type: "number", value: 4 } });
    const later = await evalOp(page, result.id, {
      op: "call",
      fn: "later",
      args: [{ type: "number", value: 21 }],
    });
    expect(later).toMatchObject({ outcome: { ok: true, value: { type: "number", value: 42 } } });
    const failed = await evalOp(page, result.id, { op: "call", fn: "fail", args: [] });
    expect(failed).toMatchObject({
      outcome: {
        ok: false,
        error: { kind: "runtime", name: "TypeError", message: "nope", file: "main.js", line: 5 },
      },
    });
    const missing = await evalOp(page, result.id, { op: "read", name: "nothing" });
    expect(missing).toEqual({ op: "read", found: false });
  });

  test("localStorage starts from request.storage and comes back in the result", async ({
    page,
  }) => {
    const result = await runCode(
      page,
      "console",
      {
        "main.js": [
          'const visits = Number(localStorage.getItem("visits") ?? 0) + 1;',
          'localStorage.setItem("visits", visits);',
          "localStorage.theme = 'dark';",
          'console.log(visits, localStorage.length, Object.keys(localStorage).join(","));',
          "",
        ].join("\n"),
      },
      { storage: { visits: "2" }, storageKey: "project-1" },
    );
    expectNoErrors(result);
    expect(consoleText(result)).toEqual(["3 2 visits,theme"]);
    expect(result.storage).toEqual({ visits: "3", theme: "dark" });
  });

  test("code that blocks the worker forever is stopped with a timeout", async ({ page }) => {
    const result = await runCode(
      page,
      "console",
      {
        "main.js":
          "function spin() { Promise.resolve().then(spin); }\nconsole.log('spinning');\nspin();\n",
      },
      { timeoutMs: 2_000 },
    );
    expect(result.errors.at(-1)).toMatchObject({ kind: "timeout", name: "TimeoutError" });
    expect(consoleText(result)).toEqual(["spinning"]);
    expect(result.wallMs).toBeLessThan(4_000);
    // The sandbox is gone, so eval on that run fails, but a new run works.
    await expect(evalOp(page, result.id, { op: "read", name: "spin" })).rejects.toThrow();
    const again = await runCode(page, "console", { "main.js": "console.log('fresh');\n" });
    expect(consoleText(again)).toEqual(["fresh"]);
  });

  test("unhandled rejections, alert and bad imports give friendly errors", async ({ page }) => {
    const rejection = await runCode(page, "console", {
      "main.js": 'Promise.reject(new Error("lost"));\nconsole.log("after");\n',
    });
    expect(rejection.errors[0]).toMatchObject({
      kind: "unhandledRejection",
      message: "lost",
      file: "main.js",
      line: 1,
    });

    const alert = await runCode(page, "console", { "main.js": 'alert("hi");\n' });
    expect(alert.errors[0]!.message).toContain("alert() is not available in Hoist");

    const bare = await runCode(page, "console", { "main.js": 'import _ from "lodash";\n' });
    expect(bare.errors[0]).toMatchObject({
      kind: "syntax",
      name: "ImportError",
      file: "main.js",
      line: 1,
    });
    expect(bare.errors[0]!.message).toContain("Hoist can only import your own files");

    const cycle = await runCode(page, "console", {
      "main.js": 'import "./a.js";\n',
      "a.js": 'import "./b.js";\nexport const a = 1;\n',
      "b.js": 'import "./a.js";\nexport const b = 2;\n',
    });
    expect(cycle.errors[0]!.message).toContain("a.js → b.js → a.js");
  });
});
