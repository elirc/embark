import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const HEADER = [
  'import { test, expect } from "hoist/test";',
  'import { fare } from "./fare.js";',
  "",
];

const EXPORT_LINE = [
  "export { fare }; // Hoist's checks call fare through this line. Leave it.",
  "",
];

const testCase = (name: string, call: string, expected: string) => [
  `test("${name}", () => {`,
  `  expect(${call}).toBe(${expected});`,
  "});",
  "",
];

const fareBody = (...body: string[]) => js("export function fare(zones, age) {", ...body, "}");

const STUB = js(
  "export function fare(zones) {",
  "  // Not written yet: TDD starts with a test.",
  "}",
);
const PER_ZONE = js("export function fare(zones) {", "  return zones * 2;", "}");

const childFare = (test: string, half: string) =>
  fareBody(
    "  const full = zones * 2;",
    `  if (${test}) {`,
    `    return ${half};`,
    "  }",
    "  return full;",
  );

const CHILD_FARE = childFare("age < 12", "full / 2");

const ADULT_TESTS = [
  ...testCase("one zone costs 2", "fare(1, 30)", "2"),
  ...testCase("three zones cost 6", "fare(3, 30)", "6"),
];

const CHILD_TESTS = [
  ...testCase("children under 12 pay half", "fare(3, 11)", "3"),
  ...testCase("a 12-year-old pays the full fare", "fare(3, 12)", "6"),
];

const childMain = (...extra: string[]) =>
  js(...HEADER, ...EXPORT_LINE, ...ADULT_TESTS, ...extra).replace(/\n\n$/, "\n");

const SENIORS = js(
  'import { test, expect } from "hoist/test";',
  "",
  "function fare(zones, age) {",
  "  const full = zones * 2;",
  "  return age < 12 ? full / 2 : full;",
  "}",
  "",
  ...testCase("one zone costs 2", "fare(1, 30)", "2"),
  ...testCase("children under 12 pay half", "fare(3, 10)", "3"),
  ...testCase("seniors travel free", "fare(3, 70)", "0"),
  ...testCase("a 12-year-old pays the full fare", "fare(3, 12)", "6"),
).replace(/\n\n$/, "\n");

const capped = (test: string) =>
  js(
    "const PRICE_PER_ZONE = 2;",
    "const MAX_FARE = 10;",
    "const CHILD_AGE_LIMIT = 12;",
    "",
    "export function fare(zones, age) {",
    "  const full = Math.min(zones * PRICE_PER_ZONE, MAX_FARE);",
    `  if (${test}) {`,
    "    return full / 2;",
    "  }",
    "  return full;",
    "}",
  );

const CAPPED_TESTS = js(
  ...HEADER,
  ...EXPORT_LINE,
  ...testCase("one zone costs 2", "fare(1, 30)", "2"),
  ...testCase("children under 12 pay half", "fare(3, 11)", "3"),
  ...testCase("a 12-year-old pays the full fare", "fare(3, 12)", "6"),
  ...testCase("no fare costs more than 10", "fare(8, 30)", "10"),
  ...testCase("a child's long trip costs half the limit", "fare(8, 9)", "5"),
).replace(/\n\n$/, "\n");

export default defineLesson({
  slug: "test-driven-development",
  track: "debugging-and-testing",
  title: "Test-driven development",
  summary:
    "Write a failing test first, make it pass with the simplest code, then refactor on green: build a fare calculator test by test, and let the tests catch a refactor that changed behaviour.",
  minutes: 30,
  access: "pro",
  concepts: ["testing", "test-driven-development", "refactoring", "edge-cases"],
  glossary: [
    "test-driven-development",
    "red-green-refactor",
    "refactoring",
    "code-kata",
    "triangulation",
  ],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-red-green-refactor.mdx"),
      example: {
        files: {
          "main.js": js(
            ...HEADER,
            "// Test list: one zone costs 2. Children under 12 pay half. No ticket costs more than 10.",
            "",
            ...testCase("one zone costs 2", "fare(1)", "2"),
            ...testCase("three zones cost 6", "fare(3)", "6"),
          ).replace(/\n\n$/, "\n"),
          "fare.js": PER_ZONE,
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "red-first",
        type: "code",
        prompt:
          "Start the kata the TDD way. `fare.js` has a `fare` function with nothing inside yet. The first item on the test list is: one zone costs 2. In `main.js`, write that one test, run it, and watch it fail. Leave `fare.js` as it is: this step is only red.",
        mode: "console",
        starter: {
          "main.js": js(
            ...HEADER,
            "// Test list: one zone costs 2.",
            "// Red: write that test here.",
          ),
          "fare.js": STUB,
        },
        solution: {
          "main.js": js(
            ...HEADER,
            "// Test list: one zone costs 2.",
            "// Red: write that test here.",
            ...testCase("one zone costs 2", "fare(1)", "2"),
          ).replace(/\n\n$/, "\n"),
          "fare.js": STUB,
        },
        wrongExample: {
          "main.js": js(
            ...HEADER,
            'test("one zone costs 2", () => {',
            "  expect(fare(1)).toBeUndefined();",
            "});",
          ),
          "fare.js": STUB,
        },
        checks: [
          {
            type: "structure",
            rule: "contains",
            construct: { is: "functionCall", name: "test", minCount: 1 },
            message: "`main.js` should register a test with `test(...)`.",
          },
          {
            type: "helperCalls",
            helper: "hoist/test",
            sequence: [{ fn: "summary", args: [0, 1] }],
            message: "The run should show exactly one test, and it should fail: that is red.",
          },
          {
            type: "tests",
            implementation: { "fare.js": PER_ZONE },
            broken: [
              { "fare.js": js("export function fare(zones) {", "  return zones;", "}") },
              { "fare.js": js("export function fare(zones) {", "  return 0;", "}") },
            ],
            brokenLabels: ["a fare that charges 1 per zone", "a fare that is always free"],
            message:
              "Your test should pass once `fare` is written correctly, and fail for a fare with the wrong price.",
          },
        ],
        hints: [
          "The test describes what `fare` _should_ do, not what it does now.",
          "Call `fare(1)` and expect 2 with `toBe`. An empty function returns `undefined`, so the test fails: good. See the section on red, green, refactor and [red, green, refactor](/reference/red-green-refactor).",
          'test("one zone costs 2", () => {\n  expect(fare(_)).toBe(_);\n});',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "green-simplest",
        type: "code",
        prompt:
          "Two tests are red now: one zone costs 2, and three zones cost 6. Go green: write `fare(zones)` in `fare.js` with the simplest code that makes both tests pass. Do not change the tests.",
        mode: "console",
        starter: {
          "main.js": js(
            ...HEADER,
            ...EXPORT_LINE,
            ...testCase("one zone costs 2", "fare(1)", "2"),
            ...testCase("three zones cost 6", "fare(3)", "6"),
          ).replace(/\n\n$/, "\n"),
          "fare.js": STUB,
        },
        solution: {
          "main.js": js(
            ...HEADER,
            ...EXPORT_LINE,
            ...testCase("one zone costs 2", "fare(1)", "2"),
            ...testCase("three zones cost 6", "fare(3)", "6"),
          ).replace(/\n\n$/, "\n"),
          "fare.js": PER_ZONE,
        },
        wrongExample: {
          "main.js": js(
            ...HEADER,
            ...EXPORT_LINE,
            ...testCase("one zone costs 2", "fare(1)", "2"),
            ...testCase("three zones cost 6", "fare(3)", "6"),
          ).replace(/\n\n$/, "\n"),
          "fare.js": js("export function fare(zones) {", "  return 2;", "}"),
        },
        checks: [
          {
            type: "output",
            mode: "contains",
            expected: "2 passed, 0 failed",
            message: "Both tests should pass: that is green.",
          },
          {
            type: "call",
            fn: "fare",
            args: [5],
            expected: 10,
            message: "`fare` should work for any number of zones, not only the two in the tests.",
          },
        ],
        hints: [
          "`return 2;` makes the first test pass. Which code makes both pass?",
          "Each zone costs 2, so the fare grows with `zones`. The second test is there to force general code: [triangulation](/reference/triangulation). See the section on red, green, refactor.",
          "export function fare(zones) {\n  return _____ * _;\n}",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/04-small-steps.mdx"),
      example: {
        files: {
          "main.js": js(...HEADER, ...ADULT_TESTS, ...CHILD_TESTS).replace(/\n\n$/, "\n"),
          "fare.js": js(
            "const PRICE_PER_ZONE = 2;",
            "const CHILD_AGE_LIMIT = 12;",
            "",
            "export function fare(zones, age) {",
            "  const full = zones * PRICE_PER_ZONE;",
            "  if (age < CHILD_AGE_LIMIT) {",
            "    return full / 2;",
            "  }",
            "  return full;",
            "}",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "child-fares",
        type: "code",
        prompt:
          "`fare` now takes `fare(zones, age)`, and the next rule is: children under 12 pay half. Do one full cycle. Red: in `main.js`, add a test for an 11-year-old travelling 3 zones and a test for a 12-year-old travelling 3 zones, and run them. Green: change `fare.js` until every test passes.",
        mode: "console",
        starter: {
          "main.js": childMain("// Red: add a test for an 11-year-old and one for a 12-year-old."),
          "fare.js": fareBody("  return zones * 2;"),
        },
        solution: {
          "main.js": childMain(
            "// Red: add a test for an 11-year-old and one for a 12-year-old.",
            ...CHILD_TESTS,
          ),
          "fare.js": CHILD_FARE,
        },
        wrongExample: {
          "main.js": childMain(
            "// Red: add a test for an 11-year-old and one for a 12-year-old.",
            ...CHILD_TESTS,
          ),
          "fare.js": childFare("age <= 12", "full / 2"),
        },
        checks: [
          {
            type: "tests",
            implementation: { "fare.js": CHILD_FARE },
            broken: [
              { "fare.js": fareBody("  return zones * 2;") },
              { "fare.js": childFare("age <= 12", "full / 2") },
              { "fare.js": childFare("age < 12", "0") },
            ],
            brokenLabels: [
              "a fare where children pay the full price",
              "a fare where 12-year-olds also pay half",
              "a fare where children travel free",
            ],
            message: "Your tests should pass on a correct `fare` and catch each broken child rule.",
          },
          {
            type: "output",
            mode: "matches",
            expected: "\\d+ passed, 0 failed$",
            message: "Every test should pass on your own `fare.js`: finish on green.",
          },
          {
            type: "call",
            fn: "fare",
            args: [4, 7],
            expected: 4,
            message: "A child under 12 should pay half the fare.",
          },
          {
            type: "call",
            fn: "fare",
            args: [4, 12],
            expected: 8,
            message: "A 12-year-old is not under 12, so pays the full fare.",
          },
        ],
        hints: [
          "Write the two tests first and run: at least one should be red. Then add one `if` to `fare`.",
          "Under 12 means `age < 12`. The test for exactly 12 is the one that catches `<=`. See the section on small steps and [edge case](/reference/edge-case).",
          'test("children under 12 pay half", () => {\n  expect(fare(3, 11)).toBe(_);\n});\n\nconst full = zones * 2;\nif (age _ 12) {\n  return full / _;\n}\nreturn full;',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "seniors-red",
        type: "predict",
        prompt:
          "A new rule is on the test list: seniors travel free. Its test has been written, but `fare` has not changed yet. Choose what the test run prints.",
        mode: "console",
        starter: { "main.js": SENIORS },
        solution: { "main.js": SENIORS },
        answer:
          "✓ one zone costs 2\n✓ children under 12 pay half\n✗ seniors travel free: Expected 6 to be 0.\n✓ a 12-year-old pays the full fare\n3 passed, 1 failed",
        answerMode: "choose",
        options: [
          "✓ one zone costs 2\n✓ children under 12 pay half\n✗ seniors travel free: Expected 6 to be 0.\n✓ a 12-year-old pays the full fare\n3 passed, 1 failed",
          "✓ one zone costs 2\n✓ children under 12 pay half\n✗ seniors travel free: Expected 0 to be 6.\n✓ a 12-year-old pays the full fare\n3 passed, 1 failed",
          "✓ one zone costs 2\n✓ children under 12 pay half\n✗ seniors travel free: Expected 6 to be 0.\n2 passed, 1 failed",
          "✓ one zone costs 2\n✓ children under 12 pay half\n✓ seniors travel free\n✓ a 12-year-old pays the full fare\n4 passed, 0 failed",
        ],
        wrongAnswer:
          "✓ one zone costs 2\n✓ children under 12 pay half\n✗ seniors travel free: Expected 6 to be 0.\n2 passed, 1 failed",
        hints: [
          "Work out `fare(3, 70)` with the code as it is. Then remember what happens after a test fails.",
          "A failing test does not stop the run: the next test still runs. The message names what `fare` returned first, then what the test expected. See the section on red, green, refactor and [test runner](/reference/test-runner).",
          "✓ one zone costs 2\n✓ children under 12 pay half\n✗ seniors travel free: Expected _ to be _.\n✓ a 12-year-old pays the full fare\n_ passed, _ failed",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "refactor-broke-it",
        type: "fix",
        prompt:
          "The kata now has the limit of 10, and someone refactored `fare.js`: they replaced the plain numbers with constants that have clear names. Before the refactor every test passed; now one is red. A refactor must never change behaviour. Read the failing test's name and message, find the change that broke it, and fix `fare.js` so all five tests pass again.",
        mode: "console",
        starter: { "main.js": CAPPED_TESTS, "fare.js": capped("age <= CHILD_AGE_LIMIT") },
        solution: { "main.js": CAPPED_TESTS, "fare.js": capped("age < CHILD_AGE_LIMIT") },
        checks: [
          {
            type: "output",
            mode: "contains",
            expected: "5 passed, 0 failed",
            message: "All five tests should pass again.",
          },
          {
            type: "call",
            fn: "fare",
            args: [3, 12],
            expected: 6,
            message: "A 12-year-old should pay the full fare, as before the refactor.",
          },
          {
            type: "call",
            fn: "fare",
            args: [7, 40],
            expected: 10,
            message: "Long trips should still stop at the limit of 10.",
          },
        ],
        hints: [
          "The red test is about a 12-year-old. Which line in `fare.js` decides who pays half?",
          '"Under 12" means 12 itself is not included. Compare the comparison operator with the rule. See the section on small steps and [refactoring](/reference/refactoring).',
          "if (age _ CHILD_AGE_LIMIT) {",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "next-step",
        type: "choice",
        prompt:
          'You have just written the test "seniors travel free" and run it. It fails with `Expected 6 to be 0.`, and every other test passes. Choose the next step in the cycle.',
        question: {
          id: "next-step",
          prompt: "What do you do next?",
          options: [
            {
              id: "a",
              text: "Write the simplest change to `fare` that makes the new test pass, then run all the tests",
              explanation:
                "Right. That is the green step. Once everything passes, you may refactor.",
            },
            {
              id: "b",
              text: "Write tests for every other rule on the list first",
              explanation:
                "No. One red test at a time keeps each step small. Make this one green first.",
            },
            {
              id: "c",
              text: "Change the test to expect 6, so the run is green",
              explanation:
                "No. The test describes the rule you want. Changing it to match the current code throws the rule away.",
            },
            {
              id: "d",
              text: "Refactor `fare` before making the test pass",
              explanation:
                "No. Refactor only on green, so the tests can tell you the refactor changed nothing.",
            },
          ],
          correct: ["a"],
        },
        hints: [
          "Which colour comes after red?",
          "Red, then green, then refactor. Green means the smallest change that passes every test. See the section on red, green, refactor and [test-driven development](/reference/test-driven-development).",
          "Pick the option that makes the red test pass.",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "tdd-why-red",
      prompt: "Why do you run a new test and watch it fail before writing the code?",
      options: [
        {
          id: "a",
          text: "To see that the test can fail, so it really checks the new behaviour",
          explanation:
            "Right. A test that passes before the code exists is not testing anything new.",
        },
        {
          id: "b",
          text: "Because the test runner needs a failure first",
          explanation: "No. The runner does not care about order; this is about trusting the test.",
        },
        {
          id: "c",
          text: "To make the code run faster",
          explanation: "No. It has nothing to do with speed.",
        },
        {
          id: "d",
          text: "There is no reason; it is just a habit",
          explanation: "No. Seeing red proves the test can catch the missing behaviour.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "tdd-green",
      prompt: "In the green step, what code should you write?",
      options: [
        {
          id: "a",
          text: "The simplest code that makes every test pass",
          explanation:
            "Right. More general code comes when a new test asks for it, or in the refactor step.",
        },
        {
          id: "b",
          text: "The complete solution for every rule on the test list",
          explanation:
            "No. Code that no test asks for is untested code. Write it when its test comes.",
        },
        {
          id: "c",
          text: "Code that passes only the newest test",
          explanation: "No. Every test must pass, the old ones too.",
        },
        {
          id: "d",
          text: "No code: the green step is for tidying up",
          explanation: "No. Tidying up is the refactor step, after green.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "tdd-refactor",
      prompt: "Which statement about the refactor step is true?",
      options: [
        {
          id: "a",
          text: "It changes how the code is written, not what it does, and the tests stay green",
          explanation:
            "Right. If a test goes red during a refactor, the refactor changed behaviour: undo it.",
        },
        {
          id: "b",
          text: "It is where you add the next feature",
          explanation: "No. A new feature starts with a new red test.",
        },
        {
          id: "c",
          text: "It happens while a test is red",
          explanation: "No. Refactor only on green.",
        },
        {
          id: "d",
          text: "You can skip running the tests during it",
          explanation:
            "No. Run them after every small change; that is what makes refactoring safe.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "tdd-triangulate",
      prompt:
        "Your only test says one zone costs 2, and `return 2;` makes it pass. What is the usual next move?",
      options: [
        {
          id: "a",
          text: "Add a test with another number of zones, which `return 2;` cannot pass",
          explanation: "Right. A second example forces the general code. This is triangulation.",
        },
        {
          id: "b",
          text: "Keep `return 2;`: the tests pass, so the code is done",
          explanation: "No. The tests do not describe the rule yet; add an example that does.",
        },
        {
          id: "c",
          text: "Delete the test",
          explanation: "No. The test is right; it just is not enough on its own.",
        },
        {
          id: "d",
          text: "Write the general code without any new test",
          explanation:
            "Allowed when the general code is obvious, but then no test proves it. A second example does.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "tdd-instant-green",
      prompt:
        "You write a new test and it passes straight away, before you change any code. What does that tell you?",
      options: [
        {
          id: "a",
          text: "The behaviour already exists, or the test does not check what you think",
          explanation:
            "Right. Read the test again: does it really describe something new? If so, it may be asserting the wrong thing.",
        },
        {
          id: "b",
          text: "TDD is working perfectly",
          explanation: "No. In TDD a new test should start red.",
        },
        {
          id: "c",
          text: "The test runner is broken",
          explanation: "No. Far more likely, the test or the behaviour is not what you expected.",
        },
        {
          id: "d",
          text: "You can skip the green step",
          explanation:
            "Not yet. First find out why it passed; a test that cannot fail protects nothing.",
        },
      ],
      correct: ["a"],
    },
  ],
});
