import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const TEST_IMPORT = 'import { test, expect } from "hoist/test";';

const CART = js(
  "export function addToCart(cart, name) {",
  "  const found = cart.find((item) => item.name === name);",
  "  if (found) {",
  "    return cart.map((item) => (item === found ? { ...item, qty: item.qty + 1 } : item));",
  "  }",
  "  return [...cart, { name, qty: 1 }];",
  "}",
);

// ---------------------------------------------------------------- initials

const initials = (letter: string, joiner: string) =>
  js(
    "export function initials(fullName) {",
    "  return fullName",
    '    .split(" ")',
    `    .map((part) => ${letter})`,
    `    .join(${joiner});`,
    "}",
  );

const INITIALS = initials("part[0].toUpperCase()", '""');

const initialsTests = (...tests: string[]) =>
  js(TEST_IMPORT, 'import { initials } from "./initials.js";', "", ...tests);

// ---------------------------------------------------------------- tags

const tagsFrom = (body: string[]) =>
  js(
    "export function tagsFrom(text) {",
    "  const tags = [];",
    '  for (const word of text.split(" ")) {',
    ...body,
    "  }",
    "  return tags;",
    "}",
  );

const TAG_LOOP = (tag: string, unique: boolean) => [
  '    if (word.startsWith("#")) {',
  `      const tag = ${tag};`,
  unique ? "      if (!tags.includes(tag)) {" : "      {",
  "        tags.push(tag);",
  "      }",
  "    }",
];

const TAGS = tagsFrom(TAG_LOOP("word.slice(1).toLowerCase()", true));

const tagTests = (matcher: string) =>
  js(
    TEST_IMPORT,
    'import { tagsFrom } from "./tags.js";',
    "",
    'test("finds the tags in order", () => {',
    `  expect(tagsFrom("#tea with #honey")).${matcher}(["tea", "honey"]);`,
    "});",
    "",
    'test("lists a repeated tag once, in lower case", () => {',
    `  expect(tagsFrom("#Tea and #tea")).${matcher}(["tea"]);`,
    "});",
    "",
    'test("is empty when there are no tags", () => {',
    `  expect(tagsFrom("plain text")).${matcher}([]);`,
    "});",
  );

// ---------------------------------------------------------------- predict

const TOTALS = js(
  TEST_IMPORT,
  "",
  "function total(prices) {",
  "  let sum = 0;",
  "  for (const price of prices) {",
  "    sum += price;",
  "  }",
  "  return sum;",
  "}",
  "",
  'test("adds whole prices", () => {',
  "  expect(total([2, 3])).toBe(5);",
  "});",
  "",
  'test("adds tenths", () => {',
  "  expect(total([0.1, 0.2])).toBe(0.3);",
  "});",
  "",
  'test("is 0 for no prices", () => {',
  "  expect(total([])).toBe(0);",
  "});",
);

// ---------------------------------------------------------------- bill

const bill = (rounding: string, pays: string) =>
  js(
    "// Each share is rounded UP to the next cent, so the bill is always covered.",
    "export function shareOf(total, people) {",
    `  return ${rounding}((total / people) * 100) / 100;`,
    "}",
    "",
    "export function splitBill(total, names) {",
    "  const share = shareOf(total, names.length);",
    `  return names.map((name) => ({ name, pays: ${pays} }));`,
    "}",
  );

const BILL = bill("Math.ceil", "share");

const billTests = (third: string, matcher: string) =>
  js(
    TEST_IMPORT,
    'import { shareOf, splitBill } from "./bill.js";',
    "",
    'test("splits an even bill exactly", () => {',
    "  expect(shareOf(30, 3)).toBe(10);",
    "});",
    "",
    'test("rounds an uneven share up to the next cent", () => {',
    `  expect(shareOf(10, 3)).toBe(${third});`,
    "});",
    "",
    'test("lists what each person pays", () => {',
    `  expect(splitBill(20, ["Ada", "Bo"])).${matcher}([`,
    '    { name: "Ada", pays: 10 },',
    '    { name: "Bo", pays: 10 },',
    "  ]);",
    "});",
  );

// ---------------------------------------------------------------- shipping

const shipping = (firstLimit: string, extra: string, invalid: string) =>
  js(
    "export function shippingCost(weightKg) {",
    `  if (${invalid}) {`,
    '    throw new RangeError("The weight must be above 0 kg");',
    "  }",
    `  if (${firstLimit}) {`,
    "    return 5;",
    "  }",
    "  if (weightKg <= 10) {",
    "    return 9;",
    "  }",
    `  return 9 + ${extra}(weightKg - 10);`,
    "}",
  );

const SHIPPING = shipping("weightKg <= 2", "Math.ceil", "weightKg <= 0");

const shippingTests = (...tests: string[]) =>
  js(TEST_IMPORT, 'import { shippingCost } from "./shipping.js";', "", ...tests);

const SHIPPING_SOLUTION = shippingTests(
  'test("costs 5 up to and including 2 kg", () => {',
  "  expect(shippingCost(2)).toBe(5);",
  "});",
  "",
  'test("costs 9 just over 2 kg", () => {',
  "  expect(shippingCost(2.1)).toBe(9);",
  "});",
  "",
  'test("adds 1 for each started kg over 10", () => {',
  "  expect(shippingCost(10)).toBe(9);",
  "  expect(shippingCost(10.5)).toBe(10);",
  "});",
  "",
  'test("refuses a weight of 0", () => {',
  "  expect(() => shippingCost(0)).toThrow();",
  "});",
);

export default defineLesson({
  slug: "first-tests",
  track: "debugging-and-testing",
  title: "Writing first tests",
  summary:
    "Write unit tests with hoist/test: arrange, act and assert, choose between toBe and toEqual, test edge cases, and tell a bug in the code from a bug in the test.",
  minutes: 30,
  access: "pro",
  concepts: ["testing", "unit-tests", "assertions", "edge-cases", "deep-equality"],
  glossary: [
    "unit-test",
    "regression",
    "test-runner",
    "matcher",
    "arrange-act-assert",
    "deep-equality",
    "edge-case",
  ],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-why-tests.mdx"),
      example: {
        files: {
          "main.js": js(
            TEST_IMPORT,
            'import { capitalize } from "./text.js";',
            "",
            'test("capitalizes a lower-case word", () => {',
            '  expect(capitalize("tea")).toBe("Tea");',
            "});",
            "",
            'test("leaves a capitalized word as it is", () => {',
            '  expect(capitalize("Jam")).toBe("Jam");',
            "});",
          ),
          "text.js": js(
            "export function capitalize(word) {",
            "  return word[0].toUpperCase() + word.slice(1);",
            "}",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "test-initials",
        type: "code",
        prompt:
          '`initials.js` holds `initials(fullName)`, which turns `"Ada Lovelace"` into `"AL"`. In `main.js`, write at least two tests for it: one with a name that already has capitals, and one with a name in lower case, such as `"grace hopper"`. Run them: both should pass. The check then runs your tests against some broken versions of `initials` and expects your tests to catch each one.',
        mode: "console",
        starter: {
          "main.js": initialsTests("// Write your tests here."),
          "initials.js": INITIALS,
        },
        solution: {
          "main.js": initialsTests(
            'test("takes the first letter of each name", () => {',
            '  expect(initials("Ada Lovelace")).toBe("AL");',
            "});",
            "",
            'test("makes the letters capitals", () => {',
            '  expect(initials("grace hopper")).toBe("GH");',
            "});",
          ),
          "initials.js": INITIALS,
        },
        wrongExample: {
          "main.js": initialsTests(
            'test("takes the first letter of each name", () => {',
            '  expect(initials("Ada Lovelace")).toBe("AL");',
            "});",
            "",
            'test("works for another name", () => {',
            '  expect(initials("Grace Hopper")).toBe("GH");',
            "});",
          ),
          "initials.js": INITIALS,
        },
        checks: [
          {
            type: "structure",
            rule: "contains",
            construct: { is: "functionCall", name: "test", minCount: 2 },
            message: "`main.js` should register at least two tests with `test(...)`.",
          },
          {
            type: "tests",
            implementation: { "initials.js": INITIALS },
            broken: [
              { "initials.js": initials("part[0]", '""') },
              {
                "initials.js": js(
                  "export function initials(fullName) {",
                  "  return fullName[0].toUpperCase();",
                  "}",
                ),
              },
              { "initials.js": initials("part[0].toUpperCase()", '"."') },
            ],
            brokenLabels: [
              "an initials that forgets to make the letters capitals",
              "an initials that returns only the first letter",
              "an initials that puts dots between the letters",
            ],
            message:
              "Your tests should pass on the real `initials` and fail on every broken version.",
          },
        ],
        hints: [
          "Each test calls `initials` with one name and checks the whole result with `toBe`.",
          "A broken version that forgets capitals still gives the right answer for a name that already has them. Only a lower-case name exposes it. See the section on why tests and [unit test](/reference/unit-test).",
          'test("makes the letters capitals", () => {\n  expect(initials("grace hopper")).____("__");\n});',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-good-tests.mdx"),
      example: {
        files: {
          "main.js": js(
            'import { test, expect, describe } from "hoist/test";',
            'import { addToCart, parseQty } from "./cart.js";',
            "",
            'describe("addToCart", () => {',
            '  test("adds a new item to the cart", () => {',
            '    const cart = [{ name: "Tea", qty: 1 }]; // arrange',
            '    const result = addToCart(cart, "Jam"); // act',
            "    expect(result).toEqual([ // assert",
            '      { name: "Tea", qty: 1 },',
            '      { name: "Jam", qty: 1 },',
            "    ]);",
            "  });",
            "",
            '  test("adds 1 to an item already in the cart", () => {',
            '    const result = addToCart([{ name: "Tea", qty: 1 }], "Tea");',
            "    expect(result[0].qty).toBe(2);",
            "  });",
            "});",
            "",
            'describe("parseQty", () => {',
            '  test("throws for text that is not a number", () => {',
            '    expect(() => parseQty("lots")).toThrow("not a number");',
            "  });",
            "});",
          ),
          "cart.js": js(
            CART.trimEnd(),
            "",
            "export function parseQty(text) {",
            "  const qty = Number(text);",
            "  if (Number.isNaN(qty)) {",
            '    throw new TypeError(`"${text}" is not a number`);',
            "  }",
            "  return qty;",
            "}",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "order-a-test",
        type: "order",
        prompt:
          "Arrange the lines into a test file with one test that follows arrange, act, assert: it builds a cart, adds `Jam` to it, and checks the whole new cart. `cart.js` already exports `addToCart`. When the lines are in a working order, the run prints `1 passed, 0 failed`.",
        mode: "console",
        files: { "cart.js": CART },
        lines: [
          TEST_IMPORT,
          'import { addToCart } from "./cart.js";',
          'test("adds a new item to the cart", () => {',
          '  const cart = [{ name: "Tea", qty: 1 }];',
          '  const result = addToCart(cart, "Jam");',
          '  expect(result).toEqual([{ name: "Tea", qty: 1 }, { name: "Jam", qty: 1 }]);',
          "});",
        ],
        accepted: [
          [0, 1, 2, 3, 4, 5, 6],
          [1, 0, 2, 3, 4, 5, 6],
        ],
        wrongOrder: [0, 1, 2, 3, 5, 4, 6],
        checks: [
          {
            type: "helperCalls",
            helper: "hoist/test",
            sequence: [{ fn: "summary", args: [1, 0] }],
            message: "The file should register one test, and it should pass.",
          },
        ],
        hints: [
          "Imports come first. Inside the test, each line needs a value that an earlier line made.",
          "Arrange builds the input, act calls the function once and keeps the result, assert checks it. See the section on good tests and [arrange, act, assert](/reference/arrange-act-assert).",
          "imports\ntest(... => {\n  const cart = ...\n  const result = ...\n  expect(...)\n});",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "test-tags",
        type: "code",
        prompt:
          '`tags.js` holds `tagsFrom(text)`, which returns the hashtags in a text as a list, without the `#`, in lower case and each only once: `"#Tea with #honey and #tea"` gives `["tea", "honey"]`. In `main.js`, write at least three tests that compare whole lists: an ordinary text, a text that repeats a tag in different capitals, and a text with no tags at all.',
        mode: "console",
        starter: {
          "main.js": js(
            TEST_IMPORT,
            'import { tagsFrom } from "./tags.js";',
            "",
            "// Write your tests here.",
          ),
          "tags.js": TAGS,
        },
        solution: { "main.js": tagTests("toEqual"), "tags.js": TAGS },
        wrongExample: { "main.js": tagTests("toBe"), "tags.js": TAGS },
        checks: [
          {
            type: "structure",
            rule: "contains",
            construct: { is: "functionCall", name: "test", minCount: 3 },
            message: "`main.js` should register at least three tests.",
          },
          {
            type: "tests",
            implementation: { "tags.js": TAGS },
            broken: [
              { "tags.js": tagsFrom(TAG_LOOP("word.slice(1).toLowerCase()", false)) },
              { "tags.js": tagsFrom(TAG_LOOP("word.toLowerCase()", true)) },
              { "tags.js": tagsFrom(TAG_LOOP("word.slice(1)", true)) },
              { "tags.js": js("export function tagsFrom(text) {", '  return [""];', "}") },
            ],
            brokenLabels: [
              "a tagsFrom that lists repeated tags twice",
              "a tagsFrom that keeps the # sign",
              "a tagsFrom that keeps capital letters",
              "a tagsFrom that never finds any tags",
            ],
            message:
              "Your tests should pass on the real `tagsFrom` and fail on every broken version.",
          },
        ],
        hints: [
          "Each test calls `tagsFrom` once and compares the whole returned list.",
          "Two lists with the same items are different arrays, so `toBe` fails even on the right answer. `toEqual` compares the items. See the section on good tests and [deep equality](/reference/deep-equality).",
          'test("lists a repeated tag once, in lower case", () => {\n  expect(tagsFrom("#Tea and #tea"))._______(["___"]);\n});',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "predict-test-run",
        type: "predict",
        prompt:
          "This file defines `total` and three tests for it. Choose what the test run prints. Think about how decimals are stored.",
        mode: "console",
        starter: { "main.js": TOTALS },
        solution: { "main.js": TOTALS },
        answer:
          "✓ adds whole prices\n✗ adds tenths: Expected 0.30000000000000004 to be 0.3.\n✓ is 0 for no prices\n2 passed, 1 failed",
        answerMode: "choose",
        options: [
          "✓ adds whole prices\n✗ adds tenths: Expected 0.30000000000000004 to be 0.3.\n✓ is 0 for no prices\n2 passed, 1 failed",
          "✓ adds whole prices\n✓ adds tenths\n✓ is 0 for no prices\n3 passed, 0 failed",
          "✓ adds whole prices\n✗ adds tenths: Expected 0.30000000000000004 to be 0.3.",
          "✓ adds whole prices\n✗ adds tenths: Expected 0.3 to be 0.30000000000000004.\n✓ is 0 for no prices\n2 passed, 1 failed",
        ],
        wrongAnswer: "✓ adds whole prices\n✓ adds tenths\n✓ is 0 for no prices\n3 passed, 0 failed",
        hints: [
          "Work out what `0.1 + 0.2` really gives in JavaScript, and whether a failing test stops the run.",
          "Decimals carry tiny rounding errors, so `toBe(0.3)` fails; `toBeCloseTo(0.3)` would pass. A failing test is reported and the next test still runs. The message names the actual value first. See the section on good tests and [matcher](/reference/matcher).",
          "✓ adds whole prices\n✗ adds tenths: Expected 0.3000000000000000_ to be 0._.\n✓ is 0 for no prices\n_ passed, _ failed",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "fix-the-tests",
        type: "fix",
        prompt:
          "`bill.js` is correct: as its comment says, each share is rounded up to the next cent. Two of the three tests in `main.js` fail anyway, so this time the bugs are in the tests. Read each failure message, decide what the right expectation is, and fix the tests (not `bill.js`) until the run prints `3 passed, 0 failed`.",
        mode: "console",
        starter: { "main.js": billTests("3.33", "toBe"), "bill.js": BILL },
        solution: { "main.js": billTests("3.34", "toEqual"), "bill.js": BILL },
        checks: [
          {
            type: "helperCalls",
            helper: "hoist/test",
            sequence: [{ fn: "summary", args: [3, 0] }],
            message: "All three tests should pass against the correct `bill.js`.",
          },
          {
            type: "tests",
            implementation: { "bill.js": BILL },
            broken: [
              { "bill.js": bill("Math.floor", "share") },
              { "bill.js": bill("Math.ceil", "total") },
            ],
            brokenLabels: [
              "a bill that rounds shares down",
              "a bill where everyone pays the whole total",
            ],
            message:
              "Fixed tests should still catch a bill that rounds the wrong way or splits it wrongly.",
          },
        ],
        hints: [
          "One message gives a value worked out by the correct code. The other tells you which matcher to use.",
          "Rounding 3.333... up to the next cent gives 3.34. A list of objects needs `toEqual`, because `toBe` asks whether it is the very same array. See the section on good tests and [deep equality](/reference/deep-equality).",
          'expect(shareOf(10, 3)).toBe(____);\nexpect(splitBill(20, ["Ada", "Bo"]))._______([',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "test-the-edges",
        type: "code",
        prompt:
          "`shippingCost(weightKg)` in `shipping.js` follows these rules: a parcel up to and including 2 kg costs 5; up to and including 10 kg it costs 9; above 10 kg it costs 9 plus 1 for every started kg over 10, so 10.5 kg costs 10. A weight of 0 or less throws a RangeError. Write tests for the edges: exactly 2 kg, just over 2 kg, exactly 10 kg, just over 10 kg, and a weight of 0. Your tests are checked against versions with a bug at one of these edges.",
        mode: "console",
        starter: {
          "main.js": shippingTests("// Write your tests here."),
          "shipping.js": SHIPPING,
        },
        solution: { "main.js": SHIPPING_SOLUTION, "shipping.js": SHIPPING },
        wrongExample: {
          "main.js": shippingTests(
            'test("charges a light parcel", () => {',
            "  expect(shippingCost(1)).toBe(5);",
            "});",
            "",
            'test("charges a medium parcel", () => {',
            "  expect(shippingCost(5)).toBe(9);",
            "});",
            "",
            'test("charges a heavy parcel", () => {',
            "  expect(shippingCost(12)).toBe(11);",
            "  expect(shippingCost(20)).toBe(19);",
            "});",
          ),
          "shipping.js": SHIPPING,
        },
        checks: [
          {
            type: "structure",
            rule: "contains",
            construct: { is: "functionCall", name: "expect", minCount: 4 },
            message: "The tests should make at least four assertions with `expect`.",
          },
          {
            type: "tests",
            implementation: { "shipping.js": SHIPPING },
            broken: [
              { "shipping.js": shipping("weightKg < 2", "Math.ceil", "weightKg <= 0") },
              { "shipping.js": shipping("weightKg <= 2", "Math.floor", "weightKg <= 0") },
              { "shipping.js": shipping("weightKg <= 2", "Math.ceil", "weightKg < 0") },
            ],
            brokenLabels: [
              "a shippingCost that charges 9 for exactly 2 kg",
              "a shippingCost that ignores part of a started kg over 10",
              "a shippingCost that accepts a weight of 0",
            ],
            message:
              "Your tests should pass on the real `shippingCost` and fail on each version with a bug at an edge.",
          },
        ],
        hints: [
          "Write one test per edge. Ordinary weights such as 1 kg or 5 kg cannot tell the broken versions apart.",
          "Test the exact limit and a value just past it. For the error, pass a function: `expect(() => shippingCost(0)).toThrow()`. See the section on good tests and [edge case](/reference/edge-case).",
          'test("costs 5 up to and including 2 kg", () => {\n  expect(shippingCost(_)).toBe(_);\n});\ntest("refuses a weight of 0", () => {\n  expect(() => shippingCost(_)).______();\n});',
        ],
      },
    },
  ],
  quiz: [
    {
      id: "tests-why",
      prompt: "What does a test give you that a temporary `console.log` probe does not?",
      options: [
        {
          id: "a",
          text: "It checks the result for you, every time you run, long after you wrote it",
          explanation:
            "Right. A probe needs you to read its output; a test knows the expected value and reports a mismatch itself.",
        },
        {
          id: "b",
          text: "It makes the code run faster",
          explanation: "No. Tests check code; they do not change its speed.",
        },
        {
          id: "c",
          text: "It stops the program when something is wrong",
          explanation: "No. A failing test is reported, and the next test still runs.",
        },
        {
          id: "d",
          text: "It fixes bugs automatically",
          explanation: "No. A test tells you something is wrong; you still fix it.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "tests-toequal",
      prompt: "Which assertion passes?",
      options: [
        {
          id: "a",
          text: '`expect(["a", "b"]).toEqual(["a", "b"])`',
          explanation: "Right. toEqual compares the items of the two arrays.",
        },
        {
          id: "b",
          text: '`expect(["a", "b"]).toBe(["a", "b"])`',
          explanation: "No. These are two different arrays with the same items, so toBe fails.",
        },
        {
          id: "c",
          text: "`expect(0.1 + 0.2).toBe(0.3)`",
          explanation: "No. The sum is 0.30000000000000004. Use toBeCloseTo for decimals.",
        },
        {
          id: "d",
          text: '`expect("5").toBe(5)`',
          explanation: "No. Text and a number are different values.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "tests-aaa",
      prompt: "In arrange, act, assert, what does the act step do?",
      options: [
        {
          id: "a",
          text: "Calls the code under test once and keeps the result",
          explanation:
            "Right. Arrange prepares the input before it; assert checks the result after it.",
        },
        {
          id: "b",
          text: "Builds the input data",
          explanation: "No. That is arrange.",
        },
        {
          id: "c",
          text: "Checks the result with expect",
          explanation: "No. That is assert.",
        },
        {
          id: "d",
          text: "Prints the result with console.log",
          explanation: "No. A test checks the result; it does not need to print it.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "tests-edges",
      prompt:
        "A rule says: orders of 50 or more ship free. Which pair of tests best checks the edge of that rule?",
      options: [
        {
          id: "a",
          text: "An order of exactly 50 and one just below it, such as 49.99",
          explanation: "Right. Mistakes like > instead of >= show up only at the limit itself.",
        },
        {
          id: "b",
          text: "An order of 10 and one of 500",
          explanation: "No. Both are far from the limit, so a wrong comparison at 50 passes both.",
        },
        {
          id: "c",
          text: "Two orders of 100",
          explanation: "No. The same input twice tests the same thing twice.",
        },
        {
          id: "d",
          text: "No tests: the rule is too simple to break",
          explanation: "No. Simple limits are where off-by-one mistakes hide.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "tests-tothrow",
      prompt:
        'Why do you write `expect(() => parseQty("lots")).toThrow()` rather than `expect(parseQty("lots")).toThrow()`?',
      options: [
        {
          id: "a",
          text: "So that the runner calls the function itself and can catch the error",
          explanation:
            "Right. Without the arrow function, parseQty throws before expect even starts, and the test fails with that error.",
        },
        {
          id: "b",
          text: "Arrow functions run faster",
          explanation: "No. Speed has nothing to do with it.",
        },
        {
          id: "c",
          text: "toThrow only works with arrow functions, not other functions",
          explanation:
            "No. Any function works. The point is to hand toThrow a function to call, not a result.",
        },
        {
          id: "d",
          text: "There is no difference",
          explanation: "No. The second form throws before the assertion can check anything.",
        },
      ],
      correct: ["a"],
    },
  ],
});
