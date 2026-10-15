import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const IMPORT = ['import { test, expect } from "hoist/test";', ""];
const LEAVE = "// Tests: leave these as they are.";

/** A check that every test in the file passed. */
const allPass = (count: number, message: string) => ({
  type: "helperCalls" as const,
  helper: "hoist/test" as const,
  sequence: [{ fn: "summary", args: [count, 0] }],
  message,
});

// --- extract lineTotal -------------------------------------------------------

const RECEIPT_TESTS = [
  "",
  LEAVE,
  'test("receiptTotal adds every line", () => {',
  "  expect(",
  "    receiptTotal([",
  "      { price: 2, quantity: 3 },",
  "      { price: 1.5, quantity: 2 },",
  "    ]),",
  "  ).toBe(9);",
  "});",
  'test("receiptTotal rounds each line to cents", () => {',
  "  expect(receiptTotal([{ price: 0.1, quantity: 3 }])).toBe(0.3);",
  "});",
  'test("mostExpensiveLine finds the biggest line", () => {',
  "  expect(",
  "    mostExpensiveLine([",
  "      { price: 2, quantity: 3 },",
  "      { price: 4.5, quantity: 1 },",
  "    ]),",
  "  ).toBe(6);",
  "});",
  'test("mostExpensiveLine is 0 for an empty list", () => {',
  "  expect(mostExpensiveLine([])).toBe(0);",
  "});",
];

const ROUNDED = "Math.round(item.price * item.quantity * 100) / 100";

const RECEIPT_STARTER = js(
  ...IMPORT,
  "function receiptTotal(items) {",
  "  let total = 0;",
  "  for (const item of items) {",
  `    total += ${ROUNDED};`,
  "  }",
  "  return total;",
  "}",
  "",
  "function mostExpensiveLine(items) {",
  "  let best = 0;",
  "  for (const item of items) {",
  `    const line = ${ROUNDED};`,
  "    if (line > best) {",
  "      best = line;",
  "    }",
  "  }",
  "  return best;",
  "}",
  ...RECEIPT_TESTS,
);

const receiptAfter = (body: string) =>
  js(
    ...IMPORT,
    "function lineTotal(item) {",
    `  return ${body};`,
    "}",
    "",
    "function receiptTotal(items) {",
    "  let total = 0;",
    "  for (const item of items) {",
    "    total += lineTotal(item);",
    "  }",
    "  return total;",
    "}",
    "",
    "function mostExpensiveLine(items) {",
    "  let best = 0;",
    "  for (const item of items) {",
    "    const line = lineTotal(item);",
    "    if (line > best) {",
    "      best = line;",
    "    }",
    "  }",
    "  return best;",
    "}",
    ...RECEIPT_TESTS,
  );

// --- lookup object -------------------------------------------------------------

const DAYS_TESTS = [
  "",
  LEAVE,
  'test("local parcels take 1 day", () => {',
  '  expect(deliveryDays("local")).toBe(1);',
  "});",
  'test("national parcels take 3 days", () => {',
  '  expect(deliveryDays("national")).toBe(3);',
  "});",
  'test("parcels to Europe take 5 days", () => {',
  '  expect(deliveryDays("europe")).toBe(5);',
  "});",
  'test("anywhere else takes 10 days", () => {',
  '  expect(deliveryDays("islands")).toBe(10);',
  "});",
];

const DAYS_STARTER = js(
  ...IMPORT,
  "function deliveryDays(zone) {",
  '  if (zone === "local") {',
  "    return 1;",
  '  } else if (zone === "national") {',
  "    return 3;",
  '  } else if (zone === "europe") {',
  "    return 5;",
  "  } else {",
  "    return 10;",
  "  }",
  "}",
  ...DAYS_TESTS,
);

const daysAfter = (body: string) =>
  js(
    ...IMPORT,
    "const DAYS_BY_ZONE = { local: 1, national: 3, europe: 5 };",
    "",
    "function deliveryDays(zone) {",
    `  return ${body};`,
    "}",
    ...DAYS_TESTS,
  );

// --- remove duplication (blanks) ----------------------------------------------

const labels = (param: string, call: string, letter = "F") =>
  js(
    ...IMPORT,
    `function temperatureLabel(value, ${param}) {`,
    "  return `${value.toFixed(1)} °${unit}`;",
    "}",
    "",
    "function celsiusLabel(value) {",
    '  return temperatureLabel(value, "C");',
    "}",
    "",
    "function fahrenheitLabel(value) {",
    `  return ${call}(value, "${letter}");`,
    "}",
    "",
    LEAVE,
    'test("celsius has one decimal and a C", () => {',
    '  expect(celsiusLabel(21)).toBe("21.0 °C");',
    "});",
    'test("fahrenheit has one decimal and an F", () => {',
    '  expect(fahrenheitLabel(69.84)).toBe("69.8 °F");',
    "});",
    'test("negative values keep their sign", () => {',
    '  expect(celsiusLabel(-3.25)).toBe("-3.3 °C");',
    "});",
  );

// --- predict --------------------------------------------------------------------

const SPLIT = js(
  ...IMPORT,
  "// After inlining a temporary variable",
  "function pricePerPerson(total, people, tip) {",
  "  return total + tip / people;",
  "}",
  "",
  'test("splits the bill and the tip evenly", () => {',
  "  expect(pricePerPerson(30, 3, 6)).toBe(12);",
  "});",
  'test("one person pays everything", () => {',
  "  expect(pricePerPerson(20, 1, 4)).toBe(24);",
  "});",
);

// --- fix ------------------------------------------------------------------------

const vat = (name: string) =>
  js(
    ...IMPORT,
    "const VAT_RATE = 0.2;",
    "",
    "// Extracted from basketTotal and lineLabel in the last refactoring step.",
    "function withVat(amount) {",
    `  return Math.round(${name} * (1 + VAT_RATE) * 100) / 100;`,
    "}",
    "",
    "function basketTotal(prices) {",
    "  let total = 0;",
    "  for (const price of prices) {",
    "    total += withVat(price);",
    "  }",
    "  return total;",
    "}",
    "",
    "function lineLabel(name, price) {",
    "  return `${name}: ${withVat(price).toFixed(2)}`;",
    "}",
    "",
    LEAVE,
    'test("basketTotal adds VAT to every price", () => {',
    "  expect(basketTotal([10, 5])).toBe(18);",
    "});",
    'test("lineLabel shows the price with VAT", () => {',
    '  expect(lineLabel("Lamp", 12.5)).toBe("Lamp: 15.00");',
    "});",
    'test("an empty basket costs 0", () => {',
    "  expect(basketTotal([])).toBe(0);",
    "});",
  );

export default defineLesson({
  slug: "refactoring",
  track: "debugging-and-testing",
  title: "Refactoring safely",
  summary:
    "Improve code without changing what it does: keep a test suite green, take one small step at a time, and use named refactorings such as extract function, replace a conditional with a lookup, remove duplication and inline a variable.",
  minutes: 30,
  access: "pro",
  concepts: [
    "refactoring",
    "testing",
    "extract-function",
    "lookup-objects",
    "duplication",
    "regressions",
  ],
  glossary: ["refactoring", "regression", "extract-function", "lookup-object"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-a-safety-net-first.mdx"),
      example: {
        files: {
          "main.js": js(
            ...IMPORT,
            "function orderTotal(items) {",
            "  let t = 0;",
            "  for (const item of items) {",
            "    t += item.price * item.quantity;",
            "  }",
            "  return t;",
            "}",
            "",
            'test("adds price times quantity for every item", () => {',
            "  expect(",
            "    orderTotal([",
            "      { price: 3, quantity: 2 },",
            "      { price: 5, quantity: 1 },",
            "    ]),",
            "  ).toBe(11);",
            "});",
            'test("an empty order costs 0", () => {',
            "  expect(orderTotal([])).toBe(0);",
            "});",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "extract-line-total",
        type: "code",
        prompt:
          "Both functions work out a rounded line total with the same expression. Extract it into a function `lineTotal(item)` that returns the rounded total for one item, and call `lineTotal` from both `receiptTotal` and `mostExpensiveLine`. Run the tests before you start and after every change: all four must stay green. Do not edit the tests.",
        mode: "console",
        starter: { "main.js": RECEIPT_STARTER },
        solution: { "main.js": receiptAfter(ROUNDED) },
        wrongExample: { "main.js": receiptAfter("item.price * item.quantity") },
        checks: [
          allPass(4, "All four tests should still pass after the refactor."),
          {
            type: "call",
            fn: "lineTotal",
            args: [{ price: 1.15, quantity: 3 }],
            expected: 3.45,
            message:
              "lineTotal should return one item's price times its quantity, rounded to cents.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "functionCall", name: "lineTotal" },
            within: "receiptTotal",
            message: "receiptTotal should call lineTotal instead of working out the line itself.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "functionCall", name: "lineTotal" },
            within: "mostExpensiveLine",
            message:
              "mostExpensiveLine should call lineTotal too, so only one copy of the calculation is left.",
          },
        ],
        hints: [
          "Write `lineTotal` first and run the tests (still green: nothing calls it yet). Then replace one copy, run again, and replace the other.",
          "[Extract function](/reference/extract-function) moves code without changing it: copy the expression exactly, rounding included. See the section on a safety net first.",
          "function lineTotal(item) {\n  return Math.round(item.price * item.________ * 100) / ___;\n}\n\n// in receiptTotal:      total += _________(item);\n// in mostExpensiveLine: const line = lineTotal(____);",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-safe-moves.mdx"),
      example: {
        files: {
          "main.js": js(
            ...IMPORT,
            'const SIZE_LABELS = { s: "Small", m: "Medium", l: "Large" };',
            "",
            "function sizeLabel(code) {",
            '  return SIZE_LABELS[code] ?? "Unknown size";',
            "}",
            "",
            'test("knows every size code", () => {',
            '  expect(sizeLabel("s")).toBe("Small");',
            '  expect(sizeLabel("m")).toBe("Medium");',
            '  expect(sizeLabel("l")).toBe("Large");',
            "});",
            'test("falls back for an unknown code", () => {',
            '  expect(sizeLabel("xl")).toBe("Unknown size");',
            "});",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "lookup-delivery-days",
        type: "code",
        prompt:
          "Replace the `if...else` chain in `deliveryDays` with a lookup. Declare `const DAYS_BY_ZONE = { local: 1, national: 3, europe: 5 };` above the function, and make `deliveryDays` return the value for `zone` from it, with `10` for any zone that is not in the object. Keep all four tests green, and do not edit them.",
        mode: "console",
        starter: { "main.js": DAYS_STARTER },
        solution: { "main.js": daysAfter("DAYS_BY_ZONE[zone] ?? 10") },
        wrongExample: { "main.js": daysAfter("DAYS_BY_ZONE[zone]") },
        checks: [
          allPass(4, "All four tests should still pass after the refactor."),
          {
            type: "value",
            name: "DAYS_BY_ZONE",
            expected: { local: 1, national: 3, europe: 5 },
            message: "DAYS_BY_ZONE should pair each of the three zones with its number of days.",
          },
          {
            type: "structure",
            rule: "lacks",
            construct: { is: "keyword", name: "if" },
            within: "deliveryDays",
            message:
              "deliveryDays should read the answer from DAYS_BY_ZONE instead of testing each zone with if.",
          },
        ],
        hints: [
          "The object's keys are the zone names and its values are the days. Then one line reads the right value.",
          "Read a property whose name is in a variable with square brackets: `DAYS_BY_ZONE[zone]`. A missing key gives `undefined`, which `??` can replace. See the section on safe moves and [lookup object](/reference/lookup-object).",
          "const DAYS_BY_ZONE = { local: 1, national: 3, europe: 5 };\n\nfunction deliveryDays(zone) {\n  return DAYS_BY_ZONE[____] __ 10;\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "one-label-function",
        type: "blanks",
        prompt:
          "`celsiusLabel` and `fahrenheitLabel` used to be two copies of the same line with one letter changed. They now share `temperatureLabel`. Fill in the two blanks: the parameter that carries the letter, and the call in `fahrenheitLabel`. All three tests must pass.",
        mode: "console",
        starter: { "main.js": labels("{{param}}", "{{call}}") },
        solution: { "main.js": labels("unit", "temperatureLabel") },
        blanks: [
          { id: "param", answer: "unit" },
          { id: "call", answer: "temperatureLabel" },
        ],
        wrongExample: { "main.js": labels("unit", "temperatureLabel", "C") },
        checks: [
          allPass(3, "All three tests should pass."),
          {
            type: "structure",
            rule: "contains",
            construct: { is: "functionCall", name: "temperatureLabel", minCount: 2 },
            message:
              "Both label functions should call temperatureLabel, so the formatting lives in one place.",
          },
        ],
        hints: [
          "The body of `temperatureLabel` already uses a name for the letter. Which one?",
          "To remove duplication, the detail that differed becomes a parameter, and each old function passes its own value. See the section on safe moves.",
          'function temperatureLabel(value, ____) { ... }\nfunction fahrenheitLabel(value) {\n  return ________________(value, "F");\n}',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "red-after-inline",
        type: "predict",
        prompt:
          "Someone inlined a temporary variable in `pricePerPerson`. Before, it worked out `const share = (total + tip) / people;`. Read the tests and choose what the console shows when they run.",
        mode: "console",
        starter: { "main.js": SPLIT },
        solution: { "main.js": SPLIT },
        answerMode: "choose",
        answer:
          "✗ splits the bill and the tip evenly: Expected 32 to be 12.\n✓ one person pays everything\n1 passed, 1 failed",
        options: [
          "✓ splits the bill and the tip evenly\n✓ one person pays everything\n2 passed, 0 failed",
          "✗ splits the bill and the tip evenly: Expected 32 to be 12.\n✓ one person pays everything\n1 passed, 1 failed",
          "✗ splits the bill and the tip evenly: Expected 12 to be 32.\n✓ one person pays everything\n1 passed, 1 failed",
          "✗ splits the bill and the tip evenly: Expected 32 to be 12.\n✗ one person pays everything: Expected 21 to be 24.\n0 passed, 2 failed",
        ],
        wrongAnswer:
          "✓ splits the bill and the tip evenly\n✓ one person pays everything\n2 passed, 0 failed",
        hints: [
          "Work out `30 + 6 / 3` and `20 + 4 / 1` by hand. Division happens before addition.",
          "A failing `toBe` says `Expected <what the code gave> to be <what the test wanted>.` Without the brackets, only the tip is divided, which is a [regression](/reference/regression). See the section on safe moves.",
          "The first test fails with 32 instead of 12. The second still passes, because dividing by 1 changes nothing.",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "fix-extracted-helper",
        type: "fix",
        prompt:
          "The last refactoring step extracted `withVat` from two functions, and now two of the three tests are red. Run the tests, read the failure messages, and fix the helper so all three pass. Do not edit the tests.",
        mode: "console",
        starter: { "main.js": vat("price") },
        solution: { "main.js": vat("amount") },
        checks: [
          allPass(3, "All three tests should pass again."),
          {
            type: "call",
            fn: "withVat",
            args: [10],
            expected: 12,
            message: "withVat(10) should add 20% VAT to the amount it is given.",
          },
        ],
        hints: [
          "Read the message after the ✗. Which name does it say is missing, and what is the helper's parameter called?",
          "An extracted function can only use its own parameters and names declared outside every function. `price` only existed inside the loops it came from. See the section on a safety net first and [extract function](/reference/extract-function).",
          "function withVat(amount) {\n  return Math.round(______ * (1 + VAT_RATE) * 100) / 100;\n}",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "refactor-definition",
      prompt: "Which change is a refactoring?",
      options: [
        {
          id: "a",
          text: "Renaming `calc` to `calculateRefund` everywhere it appears",
          explanation: "Right. The code reads better and every answer stays the same.",
        },
        {
          id: "b",
          text: "Making `calculateRefund` also refund the delivery fee",
          explanation: "No. That changes what the function returns, so it is a new feature.",
        },
        {
          id: "c",
          text: "Fixing a function that returned the wrong total",
          explanation: "No. A bug fix changes behaviour on purpose. Do it as a separate step.",
        },
        {
          id: "d",
          text: "Deleting a test that keeps failing",
          explanation: "No. That removes your safety net instead of improving the code.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "refactor-before",
      prompt: "What should you do before you start refactoring a function?",
      options: [
        {
          id: "a",
          text: "Run its tests and make sure they all pass",
          explanation:
            "Right. Green tests at the start mean any red test afterwards was caused by your change.",
        },
        {
          id: "b",
          text: "Delete its tests, since the code is about to change",
          explanation: "No. The behaviour is not meant to change, so the tests should not either.",
        },
        {
          id: "c",
          text: "Plan every change and make them all at once",
          explanation: "No. One small step at a time makes a failure easy to trace.",
        },
        {
          id: "d",
          text: "Add the new feature first",
          explanation: "No. Refactor and add features in separate steps.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "refactor-red",
      prompt: "You made one small change and a test turned red. What is the quickest safe move?",
      options: [
        {
          id: "a",
          text: "Undo the change and try a smaller step",
          explanation:
            "Right. You go back to green at once, and you know which change was the problem.",
        },
        {
          id: "b",
          text: "Change the test's expected value to match",
          explanation: "No. The test describes the behaviour you promised to keep.",
        },
        {
          id: "c",
          text: "Keep refactoring and come back to it later",
          explanation: "No. More changes on top of a red test make the cause harder to find.",
        },
        {
          id: "d",
          text: "Skip running the tests until the end",
          explanation: "No. Then a failure could come from any of your changes.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "refactor-lookup",
      prompt:
        '`const CODES = { uk: 44, fr: 33 };` replaces an if chain. What does `CODES["de"] ?? 0` give?',
      options: [
        {
          id: "a",
          text: "`0`",
          explanation:
            "Right. A missing key gives `undefined`, and `??` replaces it with the fallback.",
        },
        {
          id: "b",
          text: "`undefined`",
          explanation: 'No. That is what `CODES["de"]` alone gives; `??` replaces it.',
        },
        {
          id: "c",
          text: "An error",
          explanation: "No. Reading a missing key of an object is allowed and gives `undefined`.",
        },
        {
          id: "d",
          text: "`44`",
          explanation: "No. A lookup only finds the key you ask for.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "refactor-commit",
      prompt: "Which is the best-sized refactoring commit?",
      options: [
        {
          id: "a",
          text: '"Extract formatPrice from receipt and invoice"',
          explanation:
            "Right. One change, described in one short sentence, made with the tests green.",
        },
        {
          id: "b",
          text: '"Tidy everything and add discounts"',
          explanation:
            "No. It mixes many refactors with a new feature, so a failure is hard to trace.",
        },
        {
          id: "c",
          text: '"Changes"',
          explanation: "No. It does not say what changed, so nobody can tell what to undo.",
        },
        {
          id: "d",
          text: "One commit at the end of the week with all the work",
          explanation: "No. A broken step would be buried among dozens of others.",
        },
      ],
      correct: ["a"],
    },
  ],
});
