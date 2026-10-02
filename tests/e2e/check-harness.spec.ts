/**
 * The checker running in the browser against the real runner (milestone 2), through the
 * /dev/check harness that the content validator drives.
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

test("a code exercise passes, and a wrong answer fails with a Found clause", async ({ page }) => {
  const result = await page.evaluate(async () => {
    const h = window.__hoistCheck!;
    const exercise = h.parse.exercise({
      id: "say-hello",
      type: "code",
      prompt: "Print Hello, Ada.",
      mode: "console",
      starter: { "main.js": "" },
      solution: { "main.js": 'console.log("Hello, Ada");\n' },
      checks: [
        {
          type: "output",
          mode: "equals",
          expected: "Hello, Ada",
          message: "Print the greeting exactly.",
        },
      ],
      hints: ["a", "b", "c"],
    });
    const good = await h.host.exercise(exercise, {
      kind: "files",
      files: { "main.js": 'console.log("Hello, Ada");' },
    });
    const bad = await h.host.exercise(exercise, {
      kind: "files",
      files: { "main.js": 'console.log("hello, ada");' },
    });
    const broken = await h.host.exercise(exercise, {
      kind: "files",
      files: { "main.js": 'console.log("Hello, Ada);' },
    });
    return {
      good: good.pass,
      bad: bad.firstFailure?.message,
      broken: broken.firstFailure?.message,
    };
  });
  expect(result.good).toBe(true);
  expect(result.bad).toBe(
    'Print the greeting exactly. Found: "hello, ada" (the letters match but some capitals differ).',
  );
  expect(result.broken).toMatch(
    /^Print the greeting exactly\. Found: nothing in the console, and the code could not run because of a syntax error on line 1/,
  );
});

test("predict compares the answer with the real output", async ({ page }) => {
  const result = await page.evaluate(async () => {
    const h = window.__hoistCheck!;
    const exercise = h.parse.exercise({
      id: "quotes",
      type: "predict",
      prompt: "What prints?",
      mode: "console",
      starter: { "main.js": 'console.log("10 + 5");\nconsole.log(10 + 5);\n' },
      solution: { "main.js": 'console.log("10 + 5");\nconsole.log(10 + 5);\n' },
      answer: "10 + 5\n15",
      hints: ["a", "b", "c"],
    });
    const right = await h.host.exercise(exercise, { kind: "predict", answer: "10 + 5\n15" });
    const wrong = await h.host.exercise(exercise, { kind: "predict", answer: "15\n15" });
    return { right: right.pass, wrong: wrong.firstFailure?.message };
  });
  expect(result.right).toBe(true);
  expect(result.wrong).toBe(
    'Your prediction does not match what the code prints. Found: the code printed 2 lines: "10 + 5", "15".',
  );
});

test("canvas tasks are checked from the real pen's recorded calls", async ({ page }) => {
  const result = await page.evaluate(async () => {
    const h = window.__hoistCheck!;
    const checks = h.parse.checks([
      {
        type: "helperCalls",
        helper: "hoist/pen",
        countOf: "move",
        exactly: 5,
        message: "Draw five lines.",
      },
      {
        type: "helperCalls",
        helper: "hoist/pen",
        predicate: "drawsClosedShape",
        args: [5],
        message: "Close the star.",
      },
      {
        type: "helperCalls",
        helper: "hoist/pen",
        predicate: "travelsWithPenUp",
        args: [-170, 150],
        message: "Lift the pen.",
      },
    ]);
    const star = Array.from({ length: 5 }, () => "move(40);\nturn(144);").join("\n");
    const files = (body: string) => ({
      "main.js": `import { move, turn, penUp, penDown, goto } from "hoist/pen";\n${body}\n`,
    });
    const request = (body: string) => ({
      id: `pen-${Math.random()}`,
      mode: "canvas" as const,
      files: files(body),
      entry: "main.js",
      helpers: ["hoist/pen"],
      animate: false,
    });
    const good = await h.host.check(
      request(`penUp();\ngoto(-170, 150);\npenDown();\n${star}`),
      checks,
    );
    const open = await h.host.check(
      request(`penUp();\ngoto(-170, 150);\npenDown();\n${star.split("\n").slice(0, 8).join("\n")}`),
      checks,
    );
    const stray = await h.host.check(request(`goto(-170, 150);\n${star}`), checks);
    return {
      good: good.pass,
      open: open.firstFailure?.message,
      stray: stray.firstFailure?.message,
    };
  });
  expect(result.good).toBe(true);
  expect(result.open).toBe("Draw five lines. Found: 4 calls to move().");
  expect(result.stray).toBe(
    "Lift the pen. Found: the pen was down on the way to (-170, 150), so it drew a line there.",
  );
});

test("dom checks replay events and read the page", async ({ page }) => {
  const result = await page.evaluate(async () => {
    const h = window.__hoistCheck!;
    const html = `<!doctype html><html><body>
<button id="add">Add</button><ul id="list"></ul><p id="count">0 items</p>
<script type="module" src="app.js"></script></body></html>`;
    const app = `const list = document.querySelector("#list");
const count = document.querySelector("#count");
document.querySelector("#add").addEventListener("click", () => {
  const li = document.createElement("li");
  li.textContent = "Item";
  li.className = "item";
  list.append(li);
  count.textContent = list.children.length + " items";
  count.style.color = "green";
});`;
    const checks = h.parse.checks([
      {
        type: "dom",
        selector: "#list li",
        count: 2,
        events: [
          { type: "click", selector: "#add" },
          { type: "click", selector: "#add" },
        ],
        message: "Two clicks should add two items.",
      },
      {
        type: "dom",
        selector: "#count",
        text: "1 items",
        events: [{ type: "click", selector: "#add" }],
        message: "The count should follow the list.",
      },
      {
        type: "dom",
        selector: "#count",
        style: { property: "color", value: "rgb(0, 128, 0)" },
        events: [{ type: "click", selector: "#add" }],
        message: "The count turns green.",
      },
      { type: "dom", selector: "#list li", exists: false, message: "The list starts empty." },
    ]);
    const request = {
      id: `dom-${Math.random()}`,
      mode: "dom" as const,
      files: { "index.html": html, "app.js": app },
      entry: "index.html",
      helpers: [],
    };
    const good = await h.host.check(request, checks);
    const lazy = await h.host.check(
      {
        ...request,
        id: `dom-${Math.random()}`,
        files: { "index.html": html, "app.js": app.replace("list.append(li);", "") },
      },
      checks,
    );
    return { good: good.results.map((r) => [r.pass, r.message]), lazy: lazy.firstFailure?.message };
  });
  expect(result.good.every(([pass]) => pass)).toBe(true);
  expect(result.lazy).toBe(
    "Two clicks should add two items. Found: 0 elements matching `#list li`.",
  );
});

test("storage, dom prop and value-after-events checks read the live page (tooling pass 3)", async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const h = window.__hoistCheck!;
    const html = `<!doctype html><html><body>
<input id="item"><input id="urgent" type="checkbox"><button id="add">Add</button><ul id="list"></ul>
<script type="module" src="app.js"></script></body></html>`;
    const app = `const state = { items: JSON.parse(localStorage.getItem("items") ?? "[]") };
const input = document.querySelector("#item");
function render() {
  document.querySelector("#list").replaceChildren(...state.items.map((t) => {
    const li = document.createElement("li");
    li.textContent = t;
    return li;
  }));
}
document.querySelector("#add").addEventListener("click", () => {
  state.items.push(input.value);
  localStorage.setItem("items", JSON.stringify(state.items));
  input.value = "";
  document.querySelector("#urgent").checked = true;
  render();
});
render();`;
    const events = [
      { type: "input", selector: "#item", value: "Milk" },
      { type: "click", selector: "#add" },
    ];
    const checks = h.parse.checks([
      { type: "dom", selector: "#list li", count: 1, message: "Restore the saved item." },
      { type: "storage", key: "items", equals: ["Bread"], json: true, message: "Seeded." },
      {
        type: "storage",
        key: "items",
        json: true,
        contains: "Milk",
        events,
        message: "Save the new item.",
      },
      {
        type: "dom",
        selector: "#item",
        prop: { name: "value", equals: "" },
        events,
        message: "Clear the box after adding.",
      },
      {
        type: "dom",
        selector: "#item[value='']",
        exists: false,
        message: "No value attribute before typing.",
      },
      {
        type: "dom",
        selector: "#urgent[checked]",
        events,
        message: "Tick the box (reflected into the snapshot).",
      },
      {
        type: "value",
        name: "state.items.length",
        expected: 2,
        events,
        message: "The state holds both items after the click.",
      },
    ]);
    const request = {
      id: `storage-${Math.random()}`,
      mode: "dom" as const,
      files: { "index.html": html, "app.js": app },
      entry: "index.html",
      helpers: [],
      storage: { items: '["Bread"]' },
    };
    const good = await h.host.check(request, checks);
    const forgetful = await h.host.check(
      {
        ...request,
        id: `storage-${Math.random()}`,
        files: {
          "index.html": html,
          "app.js": app
            .replace('localStorage.setItem("items", JSON.stringify(state.items));', "")
            .replace('input.value = "";', ""),
        },
      },
      checks,
    );
    return {
      good: good.results.map((r) => [r.pass, r.message]),
      forgetful: forgetful.results.map((r) => r.message),
    };
  });
  expect(result.good, JSON.stringify(result.good)).toEqual(
    result.good.map(([, message]) => [true, message]),
  );
  expect(result.forgetful[2]).toBe(
    'Save the new item. Found: localStorage["items"] parses to ["Bread"].',
  );
  expect(result.forgetful[3]).toBe(
    'Clear the box after adding. Found: <input#item> has value "Milk".',
  );
});

test("call, value, structure and noHardcode checks run in the browser", async ({ page }) => {
  const result = await page.evaluate(async () => {
    const h = window.__hoistCheck!;
    const checks = h.parse.checks([
      {
        type: "call",
        fn: "total",
        args: [[1, 2, 3]],
        expected: 6,
        message: "total should add up the list.",
      },
      {
        type: "call",
        fn: "later",
        args: [],
        expected: "done",
        message: "later should resolve to done.",
      },
      { type: "value", name: "price", expected: 4, message: "price should be 4." },
      {
        type: "structure",
        rule: "contains",
        construct: { is: "loop", kind: "for-of" },
        within: "total",
        message: "Use a for...of loop.",
      },
      {
        type: "noHardcode",
        name: "cost",
        mustDeriveFrom: ["price", "count"],
        message: "Work cost out from price and count.",
      },
    ]);
    const code = (cost: string) => `export const price = 4;
const count = 3;
const cost = ${cost};
function total(list) {
  let sum = 0;
  for (const n of list) sum += n;
  return sum;
}
async function later() {
  return "done";
}
`;
    const request = (cost: string) => ({
      id: `js-${Math.random()}`,
      mode: "console" as const,
      files: { "main.js": code(cost) },
      entry: "main.js",
      helpers: [],
    });
    const good = await h.host.check(request("price * count"), checks);
    const typed = await h.host.check(request("12"), checks);
    return {
      good: good.results.map((r) => [r.pass, r.message]),
      typed: typed.firstFailure?.message,
    };
  });
  expect(result.good).toEqual(expect.arrayContaining([[true, expect.any(String)]]));
  expect(result.good.every(([pass]) => pass)).toBe(true);
  expect(result.typed).toBe(
    "Work cost out from price and count. Found: `cost` stayed 12 even when `price` changed from 4 to 9 and `count` changed from 3 to 7.",
  );
});

test("the tests check reads hoist/test results and names the bug that slipped through", async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const h = window.__hoistCheck!;
    const cart = (body: string) => ({
      "cart.js": `export function total(prices, discount) {\n${body}\n}\n`,
    });
    const checks = h.parse.checks([
      {
        type: "tests",
        implementation: cart(
          "  const sum = prices.reduce((a, b) => a + b, 0);\n  return sum - sum * discount;",
        ),
        broken: [cart("  return prices.reduce((a, b) => a + b, 0);"), cart("  return 0;")],
        brokenLabels: ["a cart that never applies discounts", "a cart that always says 0"],
        message: "Your tests should catch every planted bug.",
      },
    ]);
    const learner = (tests: string) => ({
      "cart.js": "export function total() { return 0; }\n",
      "main.js": `import { test, expect } from "hoist/test";\nimport { total } from "./cart.js";\n${tests}\n`,
    });
    const request = (tests: string) => ({
      id: `t-${Math.random()}`,
      mode: "console" as const,
      files: learner(tests),
      entry: "main.js",
      helpers: ["hoist/test"],
    });
    const thorough = await h.host.check(
      request(
        'test("adds", () => expect(total([2, 3], 0)).toBe(5));\ntest("discounts", () => expect(total([10], 0.5)).toBe(5));',
      ),
      checks,
    );
    const shallow = await h.host.check(
      request('test("adds", () => expect(total([2, 3], 0)).toBe(5));'),
      checks,
    );
    return {
      thorough: thorough.results[0]?.message,
      thoroughPass: thorough.pass,
      shallow: shallow.firstFailure?.message,
    };
  });
  expect(result.thoroughPass).toBe(true);
  expect(result.thorough).toBe("2 tests pass on the correct version and catch all 2 broken ones.");
  expect(result.shallow).toBe(
    "Your tests should catch every planted bug. Found: your tests all passed against a cart that never applies discounts.",
  );
});

test("challenges report every case, and errors get a plain explanation", async ({ page }) => {
  const result = await page.evaluate(async () => {
    const h = window.__hoistCheck!;
    const challenge = h.parse.challenge({
      id: "greet-name",
      track: "first-steps",
      title: "Greet",
      difficulty: "easy",
      access: "free",
      concepts: [],
      statement: "Greet.",
      functionName: "greet",
      starter: 'function greet(name) {\n  return "";\n}\n',
      visibleTests: [{ args: ["Ada"], expected: "Hello, Ada!" }],
      hiddenTests: [{ args: [""], expected: "Hello, !", label: "an empty name" }],
      solution: 'function greet(name) {\n  return "Hello, " + name + "!";\n}\n',
      explanation: "Join.",
      alternative: { code: "const greet = (name) => `Hello, ${name}!`;\n", note: "Template." },
    });
    const solved = await h.host.challenge(challenge, challenge.solution);
    const alt = await h.host.challenge(challenge, challenge.alternative.code);
    const starter = await h.host.challenge(challenge, challenge.starter);
    const run = await h.host.run({
      id: `e-${Math.random()}`,
      mode: "console",
      files: { "main.js": "const total = 5;\nconsole.log(totl);\n" },
      entry: "main.js",
      helpers: [],
    });
    const explained = h.explainError(run.errors[0]!, {
      "main.js": "const total = 5;\nconsole.log(totl);\n",
    });
    return {
      solved: solved.pass,
      alt: alt.pass,
      starter: starter.cases.map((c) => [c.label, c.hidden, c.pass, c.message]),
      explained: [explained.id, explained.line, explained.fixHint],
    };
  });
  expect(result.solved).toBe(true);
  expect(result.alt).toBe(true);
  expect(result.starter).toEqual([
    ['greet("Ada")', false, false, 'greet("Ada") returned "".'],
    ["an empty name", true, false, 'greet("") returned "".'],
  ]);
  expect(result.explained[0]).toBe("not-defined");
  expect(result.explained[1]).toBe(2);
  expect(result.explained[2]).toContain("Did you mean `total`?");
});
