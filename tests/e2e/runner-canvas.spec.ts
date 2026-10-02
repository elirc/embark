import { expect, test } from "@playwright/test";
import { consoleText, expectNoErrors, openHarness, runCode } from "./runner-harness";

test.describe.configure({ timeout: 120_000 });

test.beforeEach(async ({ page }) => {
  await openHarness(page);
});

const value = (a: { type: string; value?: unknown }) => a.value;

test.describe("canvas mode runner and helpers", () => {
  test("a pen drawing records its calls, draws on the canvas and gets a description", async ({
    page,
  }) => {
    const result = await runCode(
      page,
      "canvas",
      {
        "main.js": [
          'import { move, turn, color, width } from "hoist/pen";',
          'color("blue");',
          "width(3);",
          "for (let side = 0; side < 4; side++) {",
          "  move(100);",
          "  turn(90);",
          "}",
          "",
        ].join("\n"),
      },
      { animate: false },
    );
    expectNoErrors(result);
    const calls = result.helperCalls.filter((c) => c.helper === "hoist/pen");
    expect(calls.map((c) => [c.fn, ...c.args.map(value)])).toEqual([
      ["color", "blue"],
      ["width", 3],
      ["move", 100],
      ["turn", 90],
      ["move", 100],
      ["turn", 90],
      ["move", 100],
      ["turn", 90],
      ["move", 100],
      ["turn", 90],
    ]);
    expect(result.canvasDescription).toBe(
      "Pen drew 4 lines forming a square, 100 px per side, in blue.",
    );

    // Something blue was really painted on the stage.
    const frame = page.frames().find((f) => f.url() === "about:srcdoc");
    const blue = await frame!.evaluate(() => {
      const canvas = document.querySelector("canvas")!;
      const ctx = canvas.getContext("2d")!;
      const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
      let n = 0;
      for (let i = 0; i < data.length; i += 4)
        if (data[i + 2]! > 200 && data[i]! < 60 && data[i + 3]! > 200) n++;
      return n;
    });
    expect(blue).toBeGreaterThan(100);
  });

  test("grid, chart and card helpers record their calls and are described", async ({ page }) => {
    const result = await runCode(
      page,
      "canvas",
      {
        "main.js": [
          'import { size, setCell, getCell } from "hoist/grid";',
          'import { bar } from "hoist/chart";',
          'import { render } from "hoist/card";',
          "size(4, 3);",
          'for (let x = 0; x < 4; x++) setCell(x, 0, "red");',
          'setCell(1, 2, "#0000ff");',
          "console.log(getCell(1, 2), getCell(3, 2));",
          'bar({ Mon: 3, Tue: 5, Wed: 1 }, { title: "Rain" });',
          'render({ title: "Pancakes", serves: 4, tags: ["sweet", "quick"] });',
          "",
        ].join("\n"),
      },
      { animate: false },
    );
    expectNoErrors(result);
    expect(consoleText(result)).toEqual(["#0000ff null"]);
    expect(result.helperCalls.filter((c) => c.helper === "hoist/grid").map((c) => c.fn)).toEqual([
      "size",
      "setCell",
      "setCell",
      "setCell",
      "setCell",
      "setCell",
      "getCell",
      "getCell",
    ]);
    expect(result.canvasDescription).toBe(
      'Grid of 4 × 3 cells with 5 coloured: 4 red and 1 blue. Bar chart "Rain" with 3 bars: Mon 3, Tue 5, Wed 1 (lowest 1, highest 5). Shows a card "Pancakes" with 2 fields.',
    );
    const frame = page.frameLocator("#sandbox-container iframe");
    await expect(frame.locator("#hoist-overlay .hoist-card h2")).toHaveText("Pancakes");
    await expect(frame.locator("#hoist-overlay .hoist-card dd").nth(1)).toHaveText("sweet, quick");
  });

  test("a helper misuse error points at the learner's call", async ({ page }) => {
    const result = await runCode(page, "canvas", {
      "main.js": 'import { setCell } from "hoist/grid";\n\nsetCell(12, 0, "red");\n',
    });
    expect(result.errors[0]).toMatchObject({
      kind: "runtime",
      name: "RangeError",
      file: "main.js",
      line: 3,
    });
    expect(result.errors[0]!.message).toContain("outside the grid");
  });

  test("hoist/test records every test result and a summary", async ({ page }) => {
    const result = await runCode(page, "console", {
      "main.js": 'import { add } from "./math.js";\nimport "./math.test.js";\n',
      "math.js": "export const add = (a, b) => a + b + (a === 2 ? 1 : 0);\n",
      "math.test.js": [
        'import { test, describe, expect } from "hoist/test";',
        'import { add } from "./math.js";',
        'describe("add", () => {',
        '  test("adds small numbers", () => { expect(add(1, 1)).toBe(2); });',
        '  test("adds two", () => { expect(add(2, 2)).toBe(4); });',
        "});",
        'test("async works", async () => {',
        "  await new Promise((r) => setTimeout(r, 10));",
        "  expect([1, { a: 2 }]).toEqual([1, { a: 2 }]);",
        "});",
        "",
      ].join("\n"),
    });
    expectNoErrors(result);
    const calls = result.helperCalls
      .filter((c) => c.helper === "hoist/test")
      .map((c) => [c.fn, ...c.args.map(value)]);
    expect(calls).toEqual([
      ["testResult", "add > adds small numbers", true, ""],
      ["testResult", "add > adds two", false, "Expected 5 to be 4."],
      ["testResult", "async works", true, ""],
      ["summary", 2, 1],
    ]);
    expect(consoleText(result)).toEqual([
      "✓ add > adds small numbers",
      "✗ add > adds two: Expected 5 to be 4.",
      "✓ async works",
      "2 passed, 1 failed",
    ]);
  });

  test("hoist/api serves its built-in endpoints through the mock fetch, and simulate() fails them", async ({
    page,
  }) => {
    const result = await runCode(
      page,
      "console",
      {
        "main.js": [
          'import { getTides, searchCities, addItem, getItems, simulate, ApiError } from "hoist/api";',
          'const tides = await getTides("harbor");',
          "console.log(tides.name, tides.tides.length);",
          'console.log((await searchCities("li")).join("|"));',
          'await addItem({ name: "Buy rope" });',
          "console.log((await getItems()).length);",
          "simulate({ status: 503, times: 1 });",
          "try {",
          '  await getTides("harbor");',
          "} catch (error) {",
          "  console.log(error instanceof ApiError, error.status);",
          "}",
          'console.log((await getTides("river-mouth")).station);',
          "",
        ].join("\n"),
      },
      { fakeClock: true },
    );
    expectNoErrors(result);
    expect(consoleText(result)).toEqual([
      "Harbor Steps 4",
      "Lima|Lisbon",
      "4",
      "true 503",
      "river-mouth",
    ]);
  });
});
