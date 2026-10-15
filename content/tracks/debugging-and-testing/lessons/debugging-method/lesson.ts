import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const readings = (keep: string) =>
  js(
    "function splitReadings(text) {",
    '  return text.split(",");',
    "}",
    "",
    "function tidy(parts) {",
    "  return parts.map((part) => part.trim());",
    "}",
    "",
    "function dropBlanks(parts) {",
    `  return parts.filter((part) => part !== ${keep});`,
    "}",
    "",
    "function toNumbers(parts) {",
    "  return parts.map((part) => Number(part));",
    "}",
    "",
    "function average(numbers) {",
    "  let sum = 0;",
    "  for (const n of numbers) {",
    "    sum += n;",
    "  }",
    "  return sum / numbers.length;",
    "}",
    "",
    "function averageReading(text) {",
    "  const parts = splitReadings(text);",
    "  const tidied = tidy(parts);",
    "  const kept = dropBlanks(tidied);",
    "  const numbers = toNumbers(kept);",
    "  return average(numbers);",
    "}",
    "",
    'console.log(averageReading("12, 15, , 9"));',
  );

const SENSORS = (show: string, check: string, op: string) =>
  js(
    "const readings = [",
    '  { sensor: "north", celsius: 18 },',
    '  { sensor: "south", celsius: -300 },',
    '  { sensor: "east", celsius: 21 },',
    "];",
    "",
    `console.${show}(readings);`,
    "for (const reading of readings) {",
    `  console.${check}(reading.celsius ${op} -90, reading.sensor, "reads", reading.celsius);`,
    "}",
  );

const COUPON = js(
  "function applyCoupon(price, coupon) {",
  '  console.log("applyCoupon got", price, coupon);',
  '  if (coupon === "HALF") {',
  "    return price / 2;",
  "  }",
  "  return price;",
  "}",
  "",
  'const code = "half";',
  'console.log("code is", code);',
  "const result = applyCoupon(20, code);",
  'console.log("result", result);',
);

const CHECK_TAIL = [
  "",
  'checkEqual("two plus two", 2 + 2, 4);',
  'checkEqual("joined text", "1" + 1, 2);',
];

const checkEqual = (op: string) =>
  js(
    "function checkEqual(label, actual, expected) {",
    `  if (actual ${op} expected) {`,
    '    console.log("ok", label);',
    "    return true;",
    "  }",
    '  console.log("MISMATCH", label, "expected", expected, "got", actual);',
    "  return false;",
    "}",
    ...CHECK_TAIL,
  );

const STEPS_TAIL = [
  "",
  "const steps = [",
  '  { name: "splitReadings", got: 4, want: 4 },',
  '  { name: "tidy", got: 4, want: 4 },',
  '  { name: "dropBlanks", got: 4, want: 3 },',
  '  { name: "average", got: 9, want: 12 },',
  "];",
  "console.log(firstWrongStep(steps));",
];

export default defineLesson({
  slug: "debugging-method",
  track: "debugging-and-testing",
  title: "A method for debugging",
  summary:
    "Reproduce a bug, isolate it with labelled probes, test one hypothesis at a time, bisect long programs, and use console.table, console.assert and the error card to find the first wrong value.",
  minutes: 25,
  access: "pro",
  concepts: ["debugging", "print-debugging", "bisection", "assertions", "console-methods"],
  glossary: [
    "minimal-reproduction",
    "print-debugging",
    "bisection",
    "console-table",
    "assertion",
    "breakpoint",
    "rubber-duck-debugging",
  ],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-a-method.mdx"),
      example: {
        files: {
          "main.js": js(
            "// The receipt should total 12. Read the probe lines to see where it goes wrong.",
            'const prices = [3, "4", 5];',
            "",
            "let total = 0;",
            "for (const price of prices) {",
            "  total = total + price;",
            '  console.log("added", price, "total is now", total, typeof total);',
            "}",
            'console.log("Total:", total);',
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "pick-the-experiment",
        type: "choice",
        prompt:
          "A shop's checkout prints `Total: 72` for a cart that should cost 80 after a 10% discount. You form a hypothesis: the discount is applied twice. Choose the experiment that tests this hypothesis most directly.",
        question: {
          id: "pick-the-experiment",
          prompt: "Which experiment tests the hypothesis that the discount runs twice?",
          options: [
            {
              id: "a",
              text: "Add a labelled `console.log` inside the discount function and count how many lines it prints for one checkout",
              explanation:
                "Right. If the hypothesis is true you will see two lines; if you see one, the hypothesis is wrong and you have learned something too.",
            },
            {
              id: "b",
              text: "Rewrite the discount function from scratch",
              explanation:
                "No. That changes many things at once and tells you nothing about the cause. The same mistake may come back.",
            },
            {
              id: "c",
              text: "Run the checkout again with the same cart",
              explanation:
                "No. Running again only confirms the bug reproduces. It does not say whether the discount runs twice.",
            },
            {
              id: "d",
              text: "Wrap the checkout in try...catch",
              explanation:
                "No. Nothing is thrown here: the program runs and gives a wrong number. try...catch only handles errors.",
            },
          ],
          correct: ["a"],
        },
        hints: [
          "A good experiment gives a different, predictable result depending on whether the hypothesis is true.",
          "A labelled probe shows each time a line runs. Count the lines it prints. See the section on a method and [print debugging](/reference/print-debugging).",
          "Pick the option that _counts_ how often the discount runs.",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-more-tools.mdx"),
      example: {
        files: {
          "main.js": js(
            "const orders = [",
            '  { id: 1, item: "Tea", qty: 2 },',
            '  { id: 2, item: "Mugs", qty: 1.5 },',
            '  { id: 3, item: "Honey", qty: 1 },',
            "];",
            "",
            "console.table(orders);",
            "",
            "// Silent while true; speaks up only for the odd order.",
            "for (const order of orders) {",
            '  console.assert(Number.isInteger(order.qty), "order", order.id, "has qty", order.qty);',
            "}",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "table-and-assert",
        type: "blanks",
        prompt:
          "One weather sensor sends impossible readings. Fill in the blanks so the program shows all the readings as a table, then asserts that every reading is above -90 degrees. Only the broken sensor should produce an `Assertion failed:` line.",
        mode: "console",
        starter: { "main.js": SENSORS("{{show}}", "{{check}}", "{{op}}") },
        solution: { "main.js": SENSORS("table", "assert", ">") },
        blanks: [
          { id: "show", answer: "table" },
          { id: "check", answer: "assert" },
          { id: "op", answer: ">", accept: [">="] },
        ],
        wrongExample: { "main.js": SENSORS("table", "assert", "<") },
        checks: [
          {
            type: "output",
            mode: "matches",
            expected: "\\(index\\)\\s*\\|\\s*sensor\\s*\\|\\s*celsius",
            message:
              "The console should show the readings as a table with sensor and celsius columns.",
          },
          {
            type: "output",
            mode: "contains",
            expected: "Assertion failed: south reads -300",
            message:
              "The broken sensor should produce an `Assertion failed:` line with its details.",
          },
          {
            type: "output",
            mode: "matches",
            expected: "^(?![\\s\\S]*Assertion failed: (north|east))",
            message: "Sensors with believable readings should stay silent.",
          },
        ],
        hints: [
          "One console method draws rows and columns; another stays silent while its condition is true.",
          "`console.assert(condition, ...details)` prints only when `condition` is false, so the condition must describe a _good_ reading. See the section on more tools and [assertion](/reference/assertion).",
          'console._____(readings);\nconsole.______(reading.celsius _ -90, reading.sensor, "reads", reading.celsius);',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "coupon-probes",
        type: "predict",
        prompt:
          "A customer types the coupon `half`, but the price stays at 20. Someone added probes to find out why. Predict every line the console shows, then run it. Which probe line explains the bug?",
        mode: "console",
        starter: { "main.js": COUPON },
        solution: { "main.js": COUPON },
        answer: "code is half\napplyCoupon got 20 half\nresult 20",
        wrongAnswer: "code is half\napplyCoupon got 20 half\nresult 10",
        hints: [
          "Follow the order the lines run in: the top-level probe first, then the call, then the last line.",
          'Strings compare letter by letter, capitals included, so `"half" === "HALF"` is false. Top-level strings print without quotes. See the section on a method and [strict equality](/reference/strict-equality).',
          "code is ____\napplyCoupon got __ ____\nresult __",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "bisect-the-readings",
        type: "fix",
        prompt:
          '`averageReading` should average the numbers in a line of text and skip empty gaps, so `"12, 15, , 9"` gives `12`. It prints `9`. `splitReadings` uses `text.split(",")`, which cuts the text into an array of pieces at every comma. Bisect it: add a probe after `const kept` that prints `kept`, run, then probe before or after that point until you find the first step whose value is wrong. Fix that step, and delete your probes.',
        mode: "console",
        starter: { "main.js": readings('" "') },
        solution: { "main.js": readings('""') },
        checks: [
          {
            type: "call",
            fn: "averageReading",
            args: ["12, 15, , 9"],
            expected: 12,
            message: "An empty gap between commas should be skipped, not counted as 0.",
          },
          {
            type: "call",
            fn: "averageReading",
            args: ["4,,8"],
            expected: 6,
            message: "A gap with no spaces at all should be skipped too.",
          },
          {
            type: "call",
            fn: "averageReading",
            args: ["10, 20"],
            expected: 15,
            message: "Text without gaps should still average as before.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "12",
            message: "Once the probes are gone, the console should show only the average.",
          },
        ],
        hints: [
          "Print `kept` first. Does it still contain an item that is not a number?",
          "`tidy` runs before `dropBlanks`, so by then every gap has been trimmed. What does a trimmed gap look like? See the section on a method and [bisecting](/reference/bisection).",
          "return parts.filter((part) => part !== __);",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "check-equal",
        type: "code",
        prompt:
          "Probes need you to read every line. A check reads them for you. Write `checkEqual(label, actual, expected)`. When `actual` is strictly equal to `expected`, it logs `ok` and the label and returns `true`. Otherwise it logs `MISMATCH`, the label, `expected`, the expected value, `got` and the actual value, and returns `false`. The two calls at the bottom should print `ok two plus two`, then `MISMATCH joined text expected 2 got 11`.",
        mode: "console",
        starter: {
          "main.js": js(
            "function checkEqual(label, actual, expected) {",
            "  // Log ok or MISMATCH, and return true or false.",
            "}",
            ...CHECK_TAIL,
          ),
        },
        solution: { "main.js": checkEqual("===") },
        wrongExample: { "main.js": checkEqual("==") },
        checks: [
          {
            type: "call",
            fn: "checkEqual",
            args: ["same", 3, 3],
            expected: true,
            message: "Equal values should make checkEqual return true.",
          },
          {
            type: "call",
            fn: "checkEqual",
            args: ["text and number", "3", 3],
            expected: false,
            message:
              'The text "3" and the number 3 are different values, so checkEqual should return false: use strict equality.',
          },
          {
            type: "output",
            mode: "equals",
            expected: "ok two plus two\nMISMATCH joined text expected 2 got 11",
            message:
              "The two calls at the bottom should print one ok line and one MISMATCH line, as in the task.",
          },
        ],
        hints: [
          "One `if` decides between the two outcomes. Each branch logs one line and returns.",
          'Strict equality, `===`, never converts types, so `"3" === 3` is false. Pass each piece to `console.log` as its own argument and it adds the spaces. See the section on more tools and [assertion](/reference/assertion).',
          'if (actual ___ expected) {\n  console.log("ok", _____);\n  return ____;\n}\nconsole.log("MISMATCH", label, "expected", ________, "got", ______);\nreturn _____;',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "first-wrong-step",
        type: "code",
        prompt:
          "When you probe every step of a program, the bug sits at the first step whose value is wrong. Write `firstWrongStep(steps)`. Each step is an object with a `name`, the value it `got` and the value you `want`. Return the name of the first step where `got` is not strictly equal to `want`, or the text `all steps match` when every step is right. For the steps given, it prints `dropBlanks`.",
        mode: "console",
        starter: {
          "main.js": js(
            "function firstWrongStep(steps) {",
            "  // Return the name of the first step that went wrong.",
            "}",
            ...STEPS_TAIL,
          ),
        },
        solution: {
          "main.js": js(
            "function firstWrongStep(steps) {",
            "  for (const step of steps) {",
            "    if (step.got !== step.want) {",
            "      return step.name;",
            "    }",
            "  }",
            '  return "all steps match";',
            "}",
            ...STEPS_TAIL,
          ),
        },
        wrongExample: {
          "main.js": js(
            "function firstWrongStep(steps) {",
            '  let wrong = "all steps match";',
            "  for (const step of steps) {",
            "    if (step.got !== step.want) {",
            "      wrong = step.name;",
            "    }",
            "  }",
            "  return wrong;",
            "}",
            ...STEPS_TAIL,
          ),
        },
        checks: [
          {
            type: "call",
            fn: "firstWrongStep",
            args: [
              [
                { name: "split", got: 4, want: 4 },
                { name: "trim", got: "a", want: "b" },
                { name: "sum", got: 9, want: 12 },
              ],
            ],
            expected: "trim",
            message:
              "When several steps are wrong, the first wrong one is the answer: later steps only inherit its mistake.",
          },
          {
            type: "call",
            fn: "firstWrongStep",
            args: [
              [
                { name: "split", got: 2, want: 2 },
                { name: "sum", got: 5, want: 5 },
              ],
            ],
            expected: "all steps match",
            message: "When every step is right, the function should say so.",
          },
          {
            type: "call",
            fn: "firstWrongStep",
            args: [[{ name: "parse", got: "7", want: 7 }]],
            expected: "parse",
            message: "Text and a number that look alike are still different values.",
          },
        ],
        hints: [
          "Loop over the steps and stop as soon as one is wrong.",
          "A `return` inside a `for...of` loop leaves the function at once, so the first wrong step wins. If the loop finishes, nothing was wrong. See the section on a method and [bisecting](/reference/bisection).",
          'for (const step of _____) {\n  if (step.got ___ step.want) {\n    return step.____;\n  }\n}\nreturn "all steps match";',
        ],
      },
    },
  ],
  quiz: [
    {
      id: "debug-minimal",
      prompt: "What is a minimal reproduction of a bug?",
      options: [
        {
          id: "a",
          text: "The smallest program and data that still show the bug every time",
          explanation:
            "Right. With less code and data around it, the bug has fewer places to hide.",
        },
        {
          id: "b",
          text: "The fix with the fewest characters",
          explanation: "No. A reproduction shows the bug; it comes before any fix.",
        },
        {
          id: "c",
          text: "Running the program once and seeing it fail",
          explanation:
            "No. That is a start, but a reproduction must fail every time and be as small as you can make it.",
        },
        {
          id: "d",
          text: "A copy of the whole program with the bug removed",
          explanation: "No. A reproduction keeps the bug, and keeps as little else as possible.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "debug-bisect",
      prompt:
        "A program has 8 steps and gives a wrong result. A probe shows that the value after step 4 is right. Where is the bug?",
      options: [
        {
          id: "a",
          text: "In steps 5 to 8",
          explanation: "Right. Everything up to step 4 was right, so probe step 6 next.",
        },
        {
          id: "b",
          text: "In steps 1 to 4",
          explanation: "No. Those steps produced a right value, so the mistake comes later.",
        },
        {
          id: "c",
          text: "In step 4",
          explanation: "No. Step 4's value was right.",
        },
        {
          id: "d",
          text: "Anywhere: one probe tells you nothing",
          explanation: "No. One probe halves the search. That is the point of bisecting.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "debug-label",
      prompt: 'Why write `console.log("total after tax", total)` rather than `console.log(total)`?',
      options: [
        {
          id: "a",
          text: "The label tells you which probe printed the line",
          explanation: "Right. With several probes, unlabelled numbers are easy to mix up.",
        },
        {
          id: "b",
          text: "console.log needs at least two arguments",
          explanation: "No. One argument is fine.",
        },
        {
          id: "c",
          text: "The label changes the value of total",
          explanation: "No. Logging never changes a value.",
        },
        {
          id: "d",
          text: "Without a label, the line is not printed",
          explanation: "No. The value prints either way.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "debug-assert",
      prompt: 'What does `console.assert(count > 0, "count is", count)` print when `count` is 5?',
      options: [
        {
          id: "a",
          text: "Nothing",
          explanation: "Right. An assertion stays silent while its condition is true.",
        },
        {
          id: "b",
          text: "`count is 5`",
          explanation: "No. The details are printed only when the condition is false.",
        },
        {
          id: "c",
          text: "`Assertion failed: count is 5`",
          explanation: "No. 5 > 0 is true, so the assertion passes silently.",
        },
        {
          id: "d",
          text: "`true`",
          explanation: "No. console.assert never prints the result of the condition.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "debug-after-fix",
      prompt:
        "You have changed one line and the reproduction now gives the right answer. What next?",
      options: [
        {
          id: "a",
          text: "Run the cases that worked before too, remove the probes, and keep a check for this bug",
          explanation:
            "Right. Confirm the fix did not break anything else, and keep a check so the bug cannot return unnoticed.",
        },
        {
          id: "b",
          text: "Nothing: the bug is fixed",
          explanation:
            "No. A fix can break other cases, and the same bug can return later without a check.",
        },
        {
          id: "c",
          text: "Change a few more lines in case there are other bugs",
          explanation: "No. Change one thing at a time, and only with a reason.",
        },
        {
          id: "d",
          text: "Keep every probe in the code for next time",
          explanation:
            "No. Probes clutter the output. A lasting check, such as a test, does the job better.",
        },
      ],
      correct: ["a"],
    },
  ],
});
