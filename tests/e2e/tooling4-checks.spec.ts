/**
 * Content tooling pass 4 against the real runner (Chromium, the /dev/check harness): `call` and
 * `value` with `file` reach a non-entry module's exports; `settle: false` shows a page mid-request;
 * `helperCalls` with `events` sees requests made by clicks.
 */
import { expect, test, type Page } from "@playwright/test";

test.describe.configure({ mode: "serial" });

async function openHarness(page: Page) {
  await page.goto("/dev/check");
  await expect(page.locator('[data-hoist-check="ready"]')).toBeVisible({ timeout: 120_000 });
  const problem = await page.evaluate(() => window.__hoistCheck!.probe());
  expect(problem).toBeNull();
}

test.beforeEach(async ({ page }) => {
  test.setTimeout(180_000);
  await openHarness(page);
});

test("call and value with `file` reach exports of a module the entry imports", async ({ page }) => {
  const result = await page.evaluate(async () => {
    const h = window.__hoistCheck!;
    const files = {
      "main.js": 'import { double } from "./utils.js";\nexport const total = double(21);\n',
      "utils.js":
        "export const double = (n) => n * 2;\nexport const LIMIT = 10;\nconst hidden = 1;\n",
    };
    const request = () => ({
      id: `file-${Math.random()}`,
      mode: "console" as const,
      files,
      entry: "main.js",
      helpers: [],
      animate: false,
    });
    const checks = h.parse.checks([
      { type: "value", name: "total", expected: 42, message: "Use double in main." },
      { type: "call", fn: "double", args: [4], expected: 8, file: "utils.js", message: "Double." },
      { type: "value", name: "LIMIT", expected: 10, file: "./utils.js", message: "Export LIMIT." },
      { type: "call", fn: "double", args: [4], expected: 8, message: "Entry only." },
      { type: "value", name: "hidden", expected: 1, file: "utils.js", message: "Hidden." },
      { type: "call", fn: "triple", args: [1], expected: 3, file: "utils.js", message: "Triple." },
      { type: "call", fn: "double", args: [1], expected: 2, file: "nope.js", message: "Nope." },
    ]);
    const task = await h.host.check(request(), checks);
    return task.results.map((r) => [r.pass, r.message]);
  });
  expect(result[0]).toEqual([true, "`total` holds the expected value."]);
  expect(result[1]).toEqual([true, "double(4) returns the expected value."]);
  expect(result[2]).toEqual([true, "`LIMIT` holds the expected value."]);
  expect(result[3]).toEqual([false, "Entry only. Found: there is no function called `double`."]);
  expect(result[4]).toEqual([false, "Hidden. Found: no export called `hidden` in utils.js."]);
  expect(result[5]).toEqual([
    false,
    "Triple. Found: there is no function called `triple` exported from utils.js.",
  ]);
  expect(result[6]).toEqual([false, "Nope. Found: there is no file called nope.js."]);
});

test("settle: false sees the loading state; helperCalls with events sees the click's request", async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const h = window.__hoistCheck!;
    const files = {
      "index.html":
        '<!DOCTYPE html><html><body><button id="load">Load</button><p id="status">Idle</p><script type="module" src="main.js"></script></body></html>',
      "main.js": [
        'const status = document.querySelector("#status");',
        'document.querySelector("#load").addEventListener("click", async () => {',
        '  status.textContent = "Loading…";',
        '  const response = await fetch("/tides/harbor");',
        "  const data = await response.json();",
        "  status.textContent = `Loaded ${data.tides.length} tides`;",
        "});",
      ].join("\n"),
    };
    const request = () => ({
      id: `load-${Math.random()}`,
      mode: "dom" as const,
      files,
      entry: "index.html",
      helpers: ["hoist/api"],
      fixtures: [
        {
          method: "GET" as const,
          url: "/tides/*",
          status: 200,
          body: { tides: [1, 2, 3] },
          delayMs: 400,
        },
      ],
      fakeClock: true,
      animate: false,
    });
    const click = [{ type: "click", selector: "#load" }];
    const checks = h.parse.checks([
      {
        type: "dom",
        selector: "#status",
        text: "Loading…",
        events: click,
        settle: false,
        message: "Show Loading.",
      },
      {
        type: "dom",
        selector: "#status",
        text: "Loaded 3 tides",
        events: click,
        message: "Show the result.",
      },
      {
        type: "dom",
        selector: "#status",
        text: "Loading…",
        events: click,
        message: "Settled is not loading.",
      },
      {
        type: "helperCalls",
        helper: "hoist/api",
        countOf: "fetch",
        exactly: 1,
        events: click,
        message: "One request per click.",
      },
      {
        type: "helperCalls",
        helper: "hoist/api",
        countOf: "fetch",
        exactly: 2,
        events: [...click, ...click],
        message: "Two clicks, two requests.",
      },
      {
        type: "helperCalls",
        helper: "hoist/api",
        countOf: "fetch",
        exactly: 0,
        message: "No request on load.",
      },
      {
        type: "helperCalls",
        helper: "hoist/api",
        countOf: "fetch",
        exactly: 1,
        events: click,
        settle: false,
        message: "The request is sent at once.",
      },
    ]);
    const task = await h.host.check(request(), checks);
    return task.results.map((r) => [r.pass, r.message]);
  });
  expect(result[0]).toEqual([true, "The page matches `#status`."]);
  expect(result[1]).toEqual([true, "The page matches `#status`."]);
  expect(result[2]).toEqual([
    false,
    'Settled is not loading. Found: <p#status> says "Loaded 3 tides".',
  ]);
  expect(result[3]).toEqual([true, "fetch() was called 1 time."]);
  expect(result[4]).toEqual([true, "fetch() was called 2 times."]);
  expect(result[5]).toEqual([true, "fetch() was called 0 times."]);
  expect(result[6]).toEqual([true, "fetch() was called 1 time."]);
});
