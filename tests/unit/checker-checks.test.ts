/**
 * Every check type against canned run results (FakeSandbox), independent of the real runner.
 * jsdom provides DOMParser for the dom checks.
 */
import { describe, expect, it } from "vitest";
import { runTask } from "@/lib/checker";
import { CheckSchema } from "@/lib/content/schemas";
import type { EvalReply } from "@/lib/runner";
import type { EvalOperation, RunRequest, RunResult } from "@/lib/runner/types";
import { FakeSandbox, call, fixedSandbox, log, pen, sv } from "../fixtures/sandbox/fake-sandbox";

const request = (
  files: Record<string, string> = { "main.js": "" },
  mode: RunRequest["mode"] = "console",
): RunRequest => ({
  id: "r1",
  mode,
  files,
  entry: mode === "dom" ? "index.html" : "main.js",
  helpers: [],
});

/** Authored checks are validated (and defaults filled) exactly as the loader does. */
const check = (input: unknown) => CheckSchema.parse(input);

async function verdict(
  input: unknown,
  result: Partial<RunResult>,
  options: {
    files?: Record<string, string>;
    mode?: RunRequest["mode"];
    onEval?: (op: EvalOperation, req: RunRequest) => EvalReply;
  } = {},
) {
  const sandbox = fixedSandbox(result, options.onEval, options.mode);
  const task = await runTask(sandbox, request(options.files, options.mode), [check(input)]);
  return task.results[0]!;
}

describe("output", () => {
  const base = { type: "output", message: "Print the greeting." } as const;

  it("passes on equal output and fails with what was printed", async () => {
    const ok = await verdict(
      { ...base, mode: "equals", expected: "Hello, Ada" },
      { console: [log("Hello, Ada")] },
    );
    expect(ok.pass).toBe(true);
    const bad = await verdict(
      { ...base, mode: "equals", expected: "Hello, Ada" },
      { console: [log("Hello, ada")] },
    );
    expect(bad.pass).toBe(false);
    expect(bad.message).toBe(
      'Print the greeting. Found: "Hello, ada" (the letters match but some capitals differ).',
    );
    expect(bad.message).not.toContain('Hello, Ada"');
  });

  it("gives closeness hints for spacing, punctuation and line counts", async () => {
    const spacing = await verdict(
      { ...base, mode: "equals", expected: "a b" },
      { console: [log("a  b")] },
    );
    expect(spacing.message).toContain("spacing differs");
    const both = await verdict(
      { ...base, mode: "equals", expected: "a b" },
      { console: [log("A  B")] },
    );
    expect(both.message).toContain("capitals and spacing differ");
    const punct = await verdict(
      { ...base, mode: "equals", expected: "Hi, Ada!" },
      { console: [log("Hi Ada")] },
    );
    expect(punct.message).toContain("punctuation differs");
    const lines = await verdict(
      { ...base, mode: "equals", expected: "a\nb" },
      { console: [log("x")] },
    );
    expect(lines.message).toContain("1 line where 2 were expected");
    const none = await verdict({ ...base, mode: "equals", expected: "a" }, {});
    expect(none.message).toContain("Found: nothing in the console.");
  });

  it("supports contains, matches, ignoreCase, ignoreWhitespace and levels", async () => {
    expect(
      (await verdict({ ...base, mode: "contains", expected: "Ada" }, { console: [log("Hi Ada!")] }))
        .pass,
    ).toBe(true);
    expect(
      (
        await verdict(
          { ...base, mode: "matches", expected: "^\\d+ stars$" },
          { console: [log(5, "stars")] },
        )
      ).pass,
    ).toBe(true);
    expect(
      (
        await verdict(
          { ...base, mode: "matches", expected: "^hi", ignoreCase: true },
          { console: [log("HI")] },
        )
      ).pass,
    ).toBe(true);
    expect(
      (
        await verdict(
          { ...base, mode: "equals", expected: "a b", ignoreWhitespace: true },
          { console: [log(" a   b ")] },
        )
      ).pass,
    ).toBe(true);
    expect(
      (
        await verdict(
          { ...base, mode: "equals", expected: "HELLO", ignoreCase: true },
          { console: [log("hello")] },
        )
      ).pass,
    ).toBe(true);
    const levels = await verdict(
      { ...base, mode: "equals", expected: "oops", levels: ["error"] },
      { console: [log("noise"), { level: "error", args: [sv("oops")] }] },
    );
    expect(levels.pass).toBe(true);
  });

  it("reports a broken pattern and runtime errors", async () => {
    const broken = await verdict(
      { ...base, mode: "matches", expected: "(" },
      { console: [log("x")] },
    );
    expect(broken.message).toContain("not a valid regular expression");
    const crashed = await verdict(
      { ...base, mode: "equals", expected: "a" },
      {
        errors: [
          { kind: "runtime", name: "ReferenceError", message: "nme is not defined", line: 2 },
        ],
      },
    );
    expect(crashed.message).toBe(
      "Print the greeting. Found: nothing in the console, and the program stopped on line 2 with ReferenceError: nme is not defined.",
    );
  });
});

describe("value", () => {
  const base = { type: "value", message: "total should be the sum." } as const;

  it("looks in exports, then globals, and compares deeply", async () => {
    expect(
      (await verdict({ ...base, name: "total", expected: 10 }, { globals: { total: sv(10) } }))
        .pass,
    ).toBe(true);
    expect(
      (
        await verdict(
          { ...base, name: "total", expected: 10 },
          { exports: { total: sv(10) }, globals: { total: sv(1) } },
        )
      ).pass,
    ).toBe(true);
    expect(
      (
        await verdict(
          { ...base, name: "total", expected: 10, from: "global" },
          { exports: { total: sv(10) }, globals: { total: sv(1) } },
        )
      ).pass,
    ).toBe(false);
    expect(
      (
        await verdict(
          { ...base, name: "list", expected: [1, { a: 2 }] },
          { globals: { list: sv([1, { a: 2 }]) } },
        )
      ).pass,
    ).toBe(true);
    expect(
      (
        await verdict(
          { ...base, name: "avg", expected: 0.3, tolerance: 1e-9 },
          { globals: { avg: sv(0.1 + 0.2) } },
        )
      ).pass,
    ).toBe(true);
  });

  it("explains a missing binding and a wrong type", async () => {
    const missing = await verdict({ ...base, name: "total", expected: 10 }, { globals: {} });
    expect(missing.message).toBe(
      "total should be the sum. Found: no top-level variable called `total`.",
    );
    const exportMissing = await verdict(
      { ...base, name: "total", expected: 1, from: "export" },
      {},
    );
    expect(exportMissing.message).toContain("no top-level export called `total`");
    const wrong = await verdict(
      { ...base, name: "total", expected: 10 },
      { globals: { total: sv("10") } },
    );
    expect(wrong.message).toBe(
      'total should be the sum. Found: `total` is "10" (text, not a number).',
    );
    expect(wrong.actual).toEqual(sv("10"));
  });

  it("reads dotted paths through objects, arrays and refs", async () => {
    const shared = { theme: "dark" };
    const globals = { settings: sv({ a: shared, b: shared, list: [5, 6] }) };
    expect(
      (await verdict({ ...base, name: "settings.b.theme", expected: "dark" }, { globals })).pass,
    ).toBe(true);
    expect(
      (await verdict({ ...base, name: "settings.list.1", expected: 6 }, { globals })).pass,
    ).toBe(true);
    expect(
      (await verdict({ ...base, name: "settings.list.length", expected: 2 }, { globals })).pass,
    ).toBe(true);
    expect(
      (await verdict({ ...base, name: "settings.nope.x", expected: 1 }, { globals })).pass,
    ).toBe(false);
  });
});

describe("call", () => {
  const base = {
    type: "call" as const,
    fn: "add",
    args: [1, 2],
    message: "add should return the sum.",
  };
  const answering =
    (outcome: Extract<EvalReply, { op: "call" }>["outcome"]) =>
    (op: EvalOperation): EvalReply => {
      expect(op.op).toBe("call");
      return { op: "call", outcome, console: [], helperCalls: [] };
    };

  it("compares the returned value", async () => {
    const ok = await verdict(
      { ...base, expected: 3 },
      {},
      { onEval: answering({ ok: true, value: sv(3) }) },
    );
    expect(ok.pass).toBe(true);
    const bad = await verdict(
      { ...base, expected: 3 },
      {},
      { onEval: answering({ ok: true, value: sv("12") }) },
    );
    expect(bad.message).toBe(
      'add should return the sum. Found: add(1, 2) returned "12" (text, not a number).',
    );
  });

  it("asserts undefined when expected is omitted", async () => {
    const ok = await verdict(
      { type: "call", fn: "reset", message: "m" },
      {},
      { onEval: answering({ ok: true, value: sv(undefined) }) },
    );
    expect(ok.pass).toBe(true);
  });

  it("reports a missing function and a thrown error", async () => {
    const missing = await verdict(
      { ...base, expected: 3 },
      {},
      {
        onEval: answering({
          ok: false,
          error: { kind: "runtime", name: "ReferenceError", message: "add is not defined" },
        }),
      },
    );
    expect(missing.message).toBe(
      "add should return the sum. Found: there is no function called `add`.",
    );
    const threw = await verdict(
      { ...base, expected: 3 },
      {},
      {
        onEval: answering({
          ok: false,
          error: { kind: "runtime", name: "TypeError", message: "x.map is not a function" },
        }),
      },
    );
    expect(threw.message).toContain("add(1, 2) threw TypeError: x.map is not a function");
  });

  it("checks expected errors by name and message", async () => {
    const thrown = answering({
      ok: false,
      error: { kind: "runtime", name: "RangeError", message: "amount must be positive" },
    });
    const throws = {
      type: "call" as const,
      fn: "withdraw",
      args: [-5],
      message: "withdraw should refuse negatives.",
    };
    expect(
      (await verdict({ ...throws, throws: { name: "RangeError" } }, {}, { onEval: thrown })).pass,
    ).toBe(true);
    expect(
      (
        await verdict(
          { ...throws, throws: { messageIncludes: "positive" } },
          {},
          { onEval: thrown },
        )
      ).pass,
    ).toBe(true);
    const wrongName = await verdict(
      { ...throws, throws: { name: "TypeError" } },
      {},
      { onEval: thrown },
    );
    expect(wrongName.message).toContain("withdraw(-5) threw RangeError: amount must be positive");
    const returned = await verdict(
      { ...throws, throws: {} },
      {},
      { onEval: answering({ ok: true, value: sv(0) }) },
    );
    expect(returned.message).toContain("withdraw(-5) returned 0 instead of throwing");
    const gone = await verdict(
      { ...throws, throws: {} },
      {},
      {
        onEval: answering({
          ok: false,
          error: { kind: "runtime", name: "TypeError", message: "withdraw is not a function" },
        }),
      },
    );
    expect(gone.message).toContain("there is no function called `withdraw`");
  });

  it("turns a sandbox failure into a failed check", async () => {
    const r = await verdict({ ...base, expected: 3 }, {});
    expect(r.pass).toBe(false);
    expect(r.message).toContain("The checker could not call add");
  });
});

describe("helperCalls", () => {
  const base = {
    type: "helperCalls",
    helper: "hoist/pen",
    message: "Draw the first line.",
  } as const;
  const calls = [
    pen("penUp"),
    pen("goto", 10, 20),
    pen("penDown"),
    pen("move", 50),
    pen("turn", 90),
  ];

  it("matches sequences in order, exactly or as a prefix", async () => {
    const seq = [
      { fn: "move", args: [50] },
      { fn: "turn", args: [90] },
    ];
    expect((await verdict({ ...base, sequence: seq }, { helperCalls: calls })).pass).toBe(true);
    expect(
      (await verdict({ ...base, sequence: seq, order: "exact" }, { helperCalls: calls })).pass,
    ).toBe(false);
    expect(
      (await verdict({ ...base, sequence: seq, order: "exact" }, { helperCalls: calls.slice(3) }))
        .pass,
    ).toBe(true);
    expect(
      (
        await verdict(
          { ...base, sequence: [{ fn: "penUp" }], order: "prefix" },
          { helperCalls: calls },
        )
      ).pass,
    ).toBe(true);
    expect(
      (await verdict({ ...base, sequence: seq, order: "prefix" }, { helperCalls: calls })).pass,
    ).toBe(false);
  });

  it("describes what was drawn and how far the sequence got", async () => {
    const r = await verdict(
      {
        ...base,
        sequence: [
          { fn: "move", args: [50] },
          { fn: "turn", args: [144] },
        ],
      },
      { helperCalls: calls },
    );
    expect(r.message).toBe(
      "Draw the first line. Found: 5 calls: penUp(), goto(10, 20), penDown(), move(50), turn(90).",
    );
    const missingFn = await verdict(
      { ...base, sequence: [{ fn: "circle" }] },
      { helperCalls: calls },
    );
    expect(missingFn.message).toContain("there is no call to circle()");
    const tooEarly = await verdict(
      { ...base, sequence: [{ fn: "move", args: [50] }, { fn: "goto" }] },
      { helperCalls: calls },
    );
    expect(tooEarly.message).toContain("goto() is not called after move(50)");
    const several = await verdict(
      { ...base, sequence: [{ fn: "move", args: [99] }] },
      { helperCalls: [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => pen("move", n)) },
    );
    expect(several.message).toContain("the move() calls are move(1), move(2), move(3), …");
    expect(true).toBe(true);
    const none = await verdict(
      { ...base, sequence: [{ fn: "move" }] },
      { helperCalls: [call("hoist/grid", "setCell", 0, 0, "red")] },
    );
    expect(none.message).toContain("Found: no calls to hoist/pen.");
    const many = Array.from({ length: 12 }, (_, i) => pen("move", i));
    const long = await verdict(
      { ...base, sequence: [{ fn: "turn" }], order: "exact" },
      { helperCalls: many },
    );
    expect(long.message).toContain("and 4 more");
    const absent = await verdict({ ...base, sequence: [{ fn: "turn" }] }, { helperCalls: many });
    expect(absent.message).toBe("Draw the first line. Found: there is no call to turn().");
  });

  it("counts calls with min, max and exactly", async () => {
    const moves = [pen("move", 1), pen("move", 2), pen("turn", 3), pen("move", 4)];
    expect((await verdict({ ...base, countOf: "move", min: 3 }, { helperCalls: moves })).pass).toBe(
      true,
    );
    expect(
      (await verdict({ ...base, countOf: "move", exactly: 3 }, { helperCalls: moves })).pass,
    ).toBe(true);
    const tooMany = await verdict({ ...base, countOf: "move", max: 2 }, { helperCalls: moves });
    expect(tooMany.message).toBe("Draw the first line. Found: 3 calls to move().");
  });

  it("runs registered predicates and rejects unknown ones", async () => {
    const square = [
      pen("move", 10),
      pen("turn", 90),
      pen("move", 10),
      pen("turn", 90),
      pen("move", 10),
      pen("turn", 90),
      pen("move", 10),
    ];
    expect(
      (
        await verdict(
          { ...base, predicate: "drawsClosedShape", args: [4] },
          { helperCalls: square },
        )
      ).pass,
    ).toBe(true);
    const open = await verdict(
      { ...base, predicate: "drawsClosedShape" },
      { helperCalls: square.slice(0, 5) },
    );
    expect(open.message).toMatch(
      /Found: 3 connected lines starting at \(0, 0\) and ending 10 steps away/,
    );
    const unknown = await verdict({ ...base, predicate: "nope" }, { helperCalls: square });
    expect(unknown.message).toContain('unknown predicate "nope"');
  });
});

describe("dom", () => {
  const html = `<html><head></head><body>
    <ul id="list"><li class="item done">Milk</li><li class="item">Eggs</li></ul>
    <p id="status" title="ok" style="color: #ff0000; font-weight: bold">  2   items left </p>
  </body></html>`;
  const base = { type: "dom", message: "Update the list." } as const;
  const domVerdict = (
    input: unknown,
    extra: Partial<RunResult> = {},
    onEval?: (op: EvalOperation, req: RunRequest) => EvalReply,
  ) =>
    verdict(
      input,
      { dom: { html }, ...extra },
      { mode: "dom", files: { "index.html": html }, onEval },
    );

  it("asserts existence, count, text, attributes and classes", async () => {
    expect((await domVerdict({ ...base, selector: "#list li", count: 2 })).pass).toBe(true);
    expect((await domVerdict({ ...base, selector: "#status", text: "2 items left" })).pass).toBe(
      true,
    );
    expect(
      (await domVerdict({ ...base, selector: "#status", text: "items", textMatch: "contains" }))
        .pass,
    ).toBe(true);
    expect(
      (
        await domVerdict({
          ...base,
          selector: "#status",
          text: "^\\d+ items",
          textMatch: "matches",
        })
      ).pass,
    ).toBe(true);
    expect(
      (
        await domVerdict({
          ...base,
          selector: "#status",
          attribute: { name: "title", value: "ok" },
        })
      ).pass,
    ).toBe(true);
    expect((await domVerdict({ ...base, selector: "li", class: "done" })).pass).toBe(true);
    expect((await domVerdict({ ...base, selector: ".missing", exists: false })).pass).toBe(true);
    expect((await domVerdict({ ...base, selector: ".missing", count: 0 })).pass).toBe(true);
  });

  it("says what it found when an assertion fails", async () => {
    expect((await domVerdict({ ...base, selector: "#list li", count: 3 })).message).toBe(
      "Update the list. Found: 2 elements matching `#list li`.",
    );
    expect((await domVerdict({ ...base, selector: "#status", text: "1 item left" })).message).toBe(
      'Update the list. Found: <p#status> says "2 items left".',
    );
    expect((await domVerdict({ ...base, selector: "#nope" })).message).toContain(
      "nothing on the page matches `#nope`",
    );
    expect((await domVerdict({ ...base, selector: "li", exists: false })).message).toContain(
      "2 elements matching `li`",
    );
    expect(
      (await domVerdict({ ...base, selector: "#status", attribute: { name: "role" } })).message,
    ).toContain("has no role attribute");
    expect(
      (await domVerdict({ ...base, selector: "#status", attribute: { name: "title", value: "x" } }))
        .message,
    ).toContain('has title="ok"');
    expect(
      (await domVerdict({ ...base, selector: "li:nth-child(2)", class: "done" })).message,
    ).toContain('has class="item"');
    expect((await domVerdict({ ...base, selector: "#status", class: "done" })).message).toContain(
      "has no classes",
    );
    expect(
      (await domVerdict({ ...base, selector: "ul", text: "x", textMatch: "matches" })).pass,
    ).toBe(false);
    expect(
      (await domVerdict({ ...base, selector: "#status", text: "(", textMatch: "matches" })).message,
    ).toContain("not a valid regular expression");
    expect((await domVerdict({ ...base, selector: "[[" })).message).toContain("could not be used");
    expect((await verdict({ ...base, selector: "p" }, {}, {})).message).toContain(
      "there is no page to inspect",
    );
  });

  it("falls back to inline styles with colours normalised, or uses reported computed styles", async () => {
    expect(
      (
        await domVerdict(
          { ...base, selector: "#status", style: { property: "color", value: "rgb(255, 0, 0)" } },
          {},
          (op) => ({
            op: "domEvents",
            html: (op as { op: "domEvents" }).op ? html : "",
            console: [],
            errors: [],
          }),
        )
      ).pass,
    ).toBe(true);
    const computed = await domVerdict(
      { ...base, selector: "#status", style: { property: "display", value: "none" } },
      {},
      (op) => {
        expect((op as { styles?: Record<string, string[]> }).styles).toEqual({
          "#status": ["display"],
        });
        return {
          op: "domEvents",
          html,
          console: [],
          errors: [],
          styles: { "#status": { display: "block" } },
        } as EvalReply;
      },
    );
    expect(computed.message).toBe("Update the list. Found: <p#status> has display: block.");
    const unset = await domVerdict(
      { ...base, selector: "li", style: { property: "color", value: "red" } },
      {},
      () => ({
        op: "domEvents",
        html,
        console: [],
        errors: [],
      }),
    );
    expect(unset.message).toContain("<li.item.done> has no color set");
  });

  it("replays events from a clean run each time and reports replay errors", async () => {
    let clicks = 0;
    const sandbox = new FakeSandbox(
      "dom",
      () => ({ dom: { html } }),
      (op) => {
        clicks += op.op === "domEvents" ? op.events.length : 0;
        const after = html.replace("2   items left", `${clicks} clicked`);
        return { op: "domEvents", html: after, console: [log("clicked")], errors: [] };
      },
    );
    const checks = [
      check({
        ...base,
        selector: "#status",
        text: "1 clicked",
        events: [{ type: "click", selector: "#list" }],
      }),
      check({
        ...base,
        selector: "#status",
        text: "3 clicked",
        events: [{ type: "click" }, { type: "click" }],
      }),
    ];
    const task = await runTask(sandbox, request({ "index.html": html }, "dom"), checks);
    expect(task.pass).toBe(true);
    expect(sandbox.runs).toHaveLength(2); // the second replay started from a fresh run
    const failing = new FakeSandbox(
      "dom",
      () => ({ dom: { html } }),
      () => {
        throw new Error("frame gone");
      },
    );
    const res = await runTask(failing, request({ "index.html": html }, "dom"), [
      check({ ...base, selector: "#status", events: [{ type: "click" }], text: "x" }),
    ]);
    expect(res.firstFailure?.message).toContain("The page could not replay the events: frame gone");
  });
});

describe("tests (learner-written tests)", () => {
  const impl = { "cart.js": "// correct" };
  const brokenA = { "cart.js": "// no discount" };
  const brokenB = { "cart.js": "// wrong total" };
  const base = {
    type: "tests",
    implementation: impl,
    broken: [brokenA, brokenB],
    brokenLabels: ["a cart that never applies discounts", "a cart that adds prices wrong"],
    message: "Your tests should catch every planted bug.",
  } as const;
  const results = (...pairs: [string, boolean][]) => [
    ...pairs.map(([n, p]) =>
      call("hoist/test", "testResult", n, p, p ? "" : "expected 9 but got 10"),
    ),
    call(
      "hoist/test",
      "summary",
      pairs.filter(([, p]) => p).length,
      pairs.filter(([, p]) => !p).length,
    ),
  ];
  const sandboxFor = (byImpl: Record<string, Partial<RunResult>>) =>
    new FakeSandbox("console", (req) => byImpl[req.files["cart.js"] ?? "learner"] ?? {});

  it("passes when tests pass on the correct version and catch every broken one", async () => {
    const sandbox = sandboxFor({
      "// correct": { helperCalls: results(["discount", true], ["total", true]) },
      "// no discount": { helperCalls: results(["discount", false], ["total", true]) },
      "// wrong total": { errors: [{ kind: "runtime", name: "Error", message: "boom" }] },
    });
    const r = await runTask(sandbox, request({ "cart.test.js": "tests" }), [check(base)]);
    expect(r.pass).toBe(true);
    expect(r.results[0]!.message).toBe(
      "2 tests pass on the correct version and catch all 2 broken ones.",
    );
    expect(sandbox.runs.map((x) => x.files["cart.js"])).toEqual([
      undefined,
      "// correct",
      "// no discount",
      "// wrong total",
    ]);
  });

  it("names the broken version that slipped through", async () => {
    const sandbox = sandboxFor({
      "// correct": { helperCalls: results(["total", true]) },
      "// no discount": { helperCalls: results(["total", true]) },
    });
    const r = await runTask(sandbox, request(), [check(base)]);
    expect(r.firstFailure?.message).toBe(
      "Your tests should catch every planted bug. Found: your tests all passed against a cart that never applies discounts.",
    );
    const unlabeled = await runTask(sandbox, request(), [
      check({ ...base, brokenLabels: undefined }),
    ]);
    expect(unlabeled.firstFailure?.message).toContain("broken version 1 of 2");
  });

  it("explains when no tests ran or a test fails on the correct version", async () => {
    const empty = await runTask(
      sandboxFor({
        "// correct": {
          errors: [{ kind: "syntax", name: "SyntaxError", message: "Unexpected token", line: 3 }],
        },
      }),
      request(),
      [check(base)],
    );
    expect(empty.firstFailure?.message).toContain(
      "no tests ran, because the code could not run because of a syntax error on line 3",
    );
    const failing = await runTask(
      sandboxFor({ "// correct": { helperCalls: results(["discount", false]) } }),
      request(),
      [check(base)],
    );
    expect(failing.firstFailure?.message).toContain(
      'your test "discount" failed against a correct version (expected 9 but got 10)',
    );
    const crashing = await runTask(
      sandboxFor({
        "// correct": {
          helperCalls: results(["discount", true]),
          errors: [{ kind: "runtime", name: "TypeError", message: "x" }],
        },
      }),
      request(),
      [check(base)],
    );
    expect(crashing.firstFailure?.message).toContain(
      "your tests passed, but the program stopped with TypeError: x",
    );
  });
});

describe("custom", () => {
  it("dispatches to the registry and reports unknown names", async () => {
    const base = {
      type: "custom",
      name: "logsTypes",
      args: [["number", "string"]],
      message: "Print a number and some text.",
    } as const;
    expect((await verdict(base, { console: [log(5, "five")] })).pass).toBe(true);
    const missing = await verdict(base, { console: [log("5")] });
    expect(missing.message).toBe(
      "Print a number and some text. Found: the console received string values.",
    );
    expect((await verdict(base, {})).message).toContain("nothing was printed");
    expect((await verdict({ ...base, name: "nope" }, {})).message).toContain(
      'unknown custom check "nope"',
    );
  });
});

describe("runTask", () => {
  it("evaluates every check in order, fills checkIndex and picks the first failure", async () => {
    const sandbox = fixedSandbox({ console: [log("hi")], globals: { n: sv(1) } });
    const r = await runTask(sandbox, request(), [
      check({ type: "output", mode: "equals", expected: "hi", message: "a" }),
      check({ type: "value", name: "n", expected: 2, message: "b" }),
      check({ type: "value", name: "n", expected: 3, message: "c" }),
    ]);
    expect(r.pass).toBe(false);
    expect(r.results.map((x) => [x.checkIndex, x.pass])).toEqual([
      [0, true],
      [1, false],
      [2, false],
    ]);
    expect(r.firstFailure?.checkIndex).toBe(1);
    expect((await runTask(sandbox, request(), [])).pass).toBe(false);
  });

  it("turns a crashing checker into a failed result", async () => {
    const sandbox = fixedSandbox({});
    const broken = {
      ...check({ type: "output", mode: "equals", expected: "x", message: "m" }),
      mode: undefined,
    } as never;
    const r = await runTask(sandbox, request(), [broken]);
    expect(r.pass).toBe(false);
  });
});
