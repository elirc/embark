import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const GUESTS = ['const guests = ["ana", "bo", "chidi"];', "// Make badges below."];

const SCORES = [
  "const scores = [72, 45, 50, 38, 91, 64];",
  "// Make passing below, then print the summary.",
];

const WORDS_PREDICT = js(
  'const words = ["sun", "moonlight", "star", "comet"];',
  "console.log(words.map((w) => w.length));",
  "console.log(words.filter((w) => w.length > 4));",
  "console.log(words.find((w) => w.length > 4));",
  'console.log(words.some((w) => w.includes("x")));',
);

const doubled = (body: string) =>
  js(
    "const prices = [3, 8, 5];",
    "const doubled = prices.map((price) => {",
    `  ${body};`,
    "});",
    "console.log(doubled);",
  );

const queue = (first: string, second: string) =>
  js(
    'const queue = ["Ola", "Priya", "Sam", "Pete"];',
    `const firstP = queue.${first}((name) => name[0] === "P");`,
    `const where = queue.${second}((name) => name[0] === "S");`,
    "console.log(firstP, where);",
  );

const STEPS_HEADER = [
  'import { bar } from "hoist/chart";',
  "",
  "const steps = [4200, 8100, 12000, 3000, 9500, 7000, 11000];",
  "// Make active and thousands below.",
];

const stepsChart = (test: string) =>
  js(
    ...STEPS_HEADER,
    `const active = steps.filter((n) => ${test});`,
    "const thousands = active.map((n) => n / 1000);",
    "",
    "bar(thousands);",
  );

export default defineLesson({
  slug: "map-filter-find",
  track: "arrays-and-objects",
  title: "map, filter, find",
  summary:
    "Replace hand-written loops with array methods that take a callback: map changes every item, filter keeps some, find and findIndex pick the first match, and some and every answer yes or no.",
  minutes: 30,
  access: "pro",
  concepts: [
    "arrays",
    "array-methods",
    "callbacks",
    "arrow-functions",
    "map",
    "filter",
    "find",
    "charts",
  ],
  glossary: ["array-map", "array-filter", "array-find"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-map.mdx"),
      example: {
        files: {
          "main.js": js(
            'import { bar } from "hoist/chart";',
            "",
            "const celsius = [5, 10, 20, 25, 15];",
            "const fahrenheit = celsius.map((c) => (c * 9) / 5 + 32);",
            "console.log(fahrenheit);",
            "console.log(celsius);",
            "bar(fahrenheit);",
          ),
        },
        mode: "canvas",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "guest-badges",
        type: "code",
        prompt:
          "Use `map` to make a new array called `badges` that holds every name in `guests` written in capital letters, in the same order. Leave `guests` as it is.",
        mode: "console",
        starter: { "main.js": js(...GUESTS, "", "console.log(badges);") },
        solution: {
          "main.js": js(
            ...GUESTS,
            "const badges = guests.map((guest) => guest.toUpperCase());",
            "console.log(badges);",
          ),
        },
        wrongExample: {
          "main.js": js(
            ...GUESTS,
            "const badges = [];",
            "for (const guest of guests) {",
            "  badges.push(guest.toUpperCase());",
            "}",
            "console.log(badges);",
          ),
        },
        checks: [
          {
            type: "value",
            name: "badges",
            expected: ["ANA", "BO", "CHIDI"],
            message: "badges should hold every guest's name in capitals, in the same order.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "methodCall", name: "map" },
            message: "Make badges with map instead of a loop.",
          },
        ],
        hints: [
          "Call `map` on `guests`. The callback receives one name and returns the badge for it.",
          "`list.map((item) => ...)` returns a new array of whatever the callback returns. The string method `toUpperCase()` gives the capitals. See the section on map and [map](/reference/array-map).",
          "const badges = guests.___((guest) => guest.___________());",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-filter-and-find.mdx"),
      example: {
        files: {
          "main.js": js(
            "const scores = [72, 45, 50, 38, 91];",
            "const passing = scores.filter((s) => s >= 50);",
            "console.log(passing);",
            "console.log(scores.find((s) => s > 80));",
            "console.log(scores.findIndex((s) => s < 40));",
            "console.log(scores.find((s) => s > 100));",
            "console.log(scores.some((s) => s === 100), scores.every((s) => s > 30));",
            "const bonus = scores.filter((s) => s >= 50).map((s) => s + 5);",
            "console.log(bonus);",
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "passing-scores",
        type: "code",
        prompt:
          "A score of 50 or more passes. Use `filter` to make `passing`, an array of the passing scores in their original order. Then print a summary like `4 of 6 passed`, reading both numbers from the `length` of the two arrays.",
        mode: "console",
        starter: { "main.js": js(...SCORES) },
        solution: {
          "main.js": js(
            ...SCORES,
            "const passing = scores.filter((score) => score >= 50);",
            "console.log(`${passing.length} of ${scores.length} passed`);",
          ),
        },
        wrongExample: {
          "main.js": js(
            ...SCORES,
            "const passing = scores.filter((score) => score > 50);",
            "console.log(`${passing.length} of ${scores.length} passed`);",
          ),
        },
        checks: [
          {
            type: "value",
            name: "passing",
            expected: [72, 50, 91, 64],
            message: "passing should hold every score of 50 or more, in the original order.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "methodCall", name: "filter" },
            message: "Keep the passing scores with filter.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "4 of 6 passed",
            message: "The console should show how many scores passed out of how many in all.",
          },
        ],
        hints: [
          "The test receives one score and answers whether it passes. Check the boundary: is exactly 50 a pass?",
          '`filter` keeps the items whose test returns `true`. "50 or more" is `>=`, not `>`. See the section on filter and find and [filter](/reference/array-filter).',
          "const passing = scores.______((score) => score __ 50);\nconsole.log(`${passing.______} of ${scores.______} passed`);",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "four-methods-predict",
        type: "predict",
        prompt:
          "Each line uses a different array method on `words`. Choose what the program prints. Think about what each method gives back: a new array, one item, or `true` or `false`.",
        mode: "console",
        starter: { "main.js": WORDS_PREDICT },
        solution: { "main.js": WORDS_PREDICT },
        answer: '[3, 9, 4, 5]\n["moonlight", "comet"]\nmoonlight\nfalse',
        answerMode: "choose",
        options: [
          '[3, 9, 4, 5]\n["moonlight", "comet"]\n["moonlight"]\nfalse',
          '[3, 9, 4, 5]\n["moonlight", "comet"]\nmoonlight\nfalse',
          '["sun", "moonlight", "star", "comet"]\n["moonlight", "comet"]\nmoonlight\nfalse',
          '[3, 9, 4, 5]\n["moonlight", "comet"]\ncomet\nfalse',
        ],
        wrongAnswer: '[3, 9, 4, 5]\n["moonlight", "comet"]\n["moonlight"]\nfalse',
        hints: [
          "Take one line at a time and ask: array, single item, or boolean?",
          "`map` gives an array of what the callback returns, `filter` an array of the items that pass, `find` the first passing item on its own, and `some` a boolean. See the section on filter and find and [find](/reference/array-find).",
          '[3, 9, 4, 5]\n["m________", "c____"]\nm________\nf____',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "doubled-undefined",
        type: "fix",
        prompt:
          "This program should print `[6, 16, 10]`, but it prints `[undefined, undefined, undefined]`. The callback works out the right number every time and then throws it away. Fix the callback.",
        mode: "console",
        starter: { "main.js": doubled("price * 2") },
        solution: { "main.js": doubled("return price * 2") },
        checks: [
          {
            type: "value",
            name: "doubled",
            expected: [6, 16, 10],
            message: "doubled should hold every price times two, as numbers.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "[6, 16, 10]",
            message: "The console should show the doubled prices.",
          },
        ],
        hints: [
          "What does the callback give back to `map`? Look at the braces.",
          "An arrow function with braces returns `undefined` unless it reaches a `return`. Either add `return`, or drop the braces so the expression is returned. See the section on map and [map](/reference/array-map).",
          "const doubled = prices.map((price) => {\n  ______ price * 2;\n});",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "first-in-queue",
        type: "blanks",
        prompt:
          "Fill in the two method names. `firstP` should hold the first name in the queue that starts with `P`, and `where` should hold the **index** of the first name that starts with `S`. The program should print `Priya 2`.",
        mode: "console",
        starter: { "main.js": queue("{{one}}", "{{position}}") },
        solution: { "main.js": queue("find", "findIndex") },
        blanks: [
          { id: "one", answer: "find" },
          { id: "position", answer: "findIndex" },
        ],
        wrongExample: { "main.js": queue("filter", "indexOf") },
        checks: [
          {
            type: "value",
            name: "firstP",
            expected: "Priya",
            message: "firstP should hold one name: the first in the queue that starts with P.",
          },
          {
            type: "value",
            name: "where",
            expected: 2,
            message: "where should hold the position of the first name that starts with S.",
          },
        ],
        hints: [
          "Both methods take a test. One gives back the item, the other its position.",
          "`find(test)` returns the first item that passes; `findIndex(test)` returns its index. `filter` would give an array, and `indexOf` looks for a value, not a test. See the section on filter and find and [find](/reference/array-find).",
          "const firstP = queue.f___(...);\nconst where = queue.f________(...);",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "active-days-chart",
        type: "code",
        prompt:
          "`steps` holds a week of step counts. Chain two methods to chart the active days. First make `active` with `filter`: only the days with 7000 steps or more. Then make `thousands` with `map`: each active count divided by 1000. The `bar(thousands)` line at the bottom draws the chart.",
        mode: "canvas",
        starter: { "main.js": js(...STEPS_HEADER, "", "bar(thousands);") },
        solution: { "main.js": stepsChart("n >= 7000") },
        wrongExample: { "main.js": stepsChart("n > 7000") },
        checks: [
          {
            type: "value",
            name: "active",
            expected: [8100, 12000, 9500, 7000, 11000],
            message: "active should hold the step counts of 7000 or more, in their original order.",
          },
          {
            type: "value",
            name: "thousands",
            expected: [8.1, 12, 9.5, 7, 11],
            tolerance: 1e-9,
            message: "thousands should hold each active count divided by 1000.",
          },
          {
            type: "helperCalls",
            helper: "hoist/chart",
            sequence: [{ fn: "bar", args: [[8.1, 12, 9.5, 7, 11]] }],
            message: "The chart should show one bar per active day, in thousands of steps.",
          },
        ],
        hints: [
          "Two steps: first keep some items, then change each kept item.",
          "`filter` keeps the counts whose test is `true` (7000 itself counts), and `map` turns each count into count / 1000. See the section on filter and find and [filter](/reference/array-filter).",
          "const active = steps.______((n) => n __ 7000);\nconst thousands = active.___((n) => n / ____);",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "map-filter-find-map",
      prompt: "What is `[1, 2, 3].map((n) => n * 2)`?",
      options: [
        {
          id: "a",
          text: "`[2, 4, 6]`",
          explanation: "Right. map returns a new array of what the callback returns for each item.",
        },
        {
          id: "b",
          text: "`12`",
          explanation: "No. map does not add anything up. It returns an array of the same length.",
        },
        {
          id: "c",
          text: "`[1, 2, 3]`",
          explanation: "No. That is the original. The new array holds the doubled values.",
        },
        {
          id: "d",
          text: "`[undefined, undefined, undefined]`",
          explanation: "No. The arrow has no braces, so it returns n * 2 by itself.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "map-filter-find-filter",
      prompt: "What does `filter` give back?",
      options: [
        {
          id: "a",
          text: "A new array with only the items whose test returned `true`",
          explanation: "Right. It may be shorter than the original, or empty.",
        },
        {
          id: "b",
          text: "The first item that passes the test",
          explanation: "No. That is find. filter keeps every passing item.",
        },
        {
          id: "c",
          text: "`true` or `false`",
          explanation: "No. That is some or every. filter returns an array.",
        },
        {
          id: "d",
          text: "The same array, with the failing items removed",
          explanation: "No. filter never changes the original. It builds a new array.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "map-filter-find-none",
      prompt: "What does `[4, 9].find((n) => n > 10)` give back?",
      options: [
        {
          id: "a",
          text: "`undefined`",
          explanation: "Right. When no item passes, find gives undefined.",
        },
        {
          id: "b",
          text: "`-1`",
          explanation: "No. -1 is what findIndex gives when nothing passes.",
        },
        {
          id: "c",
          text: "`[]`",
          explanation:
            "No. An empty array is what filter would give. find returns one item or undefined.",
        },
        {
          id: "d",
          text: "`9`",
          explanation: "No. 9 is not greater than 10, so it does not pass.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "map-filter-find-original",
      prompt: "After `const big = nums.map((n) => n * 100);`, what has happened to `nums`?",
      options: [
        {
          id: "a",
          text: "Nothing: `nums` is unchanged",
          explanation: "Right. map builds a new array and leaves the original alone.",
        },
        {
          id: "b",
          text: "Every item of `nums` is now 100 times bigger",
          explanation: "No. The bigger numbers are in big, a new array.",
        },
        {
          id: "c",
          text: "`nums` and `big` are now the same array",
          explanation: "No. They are two separate arrays.",
        },
        {
          id: "d",
          text: "`nums` is now empty",
          explanation: "No. map does not remove anything.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "map-filter-find-every",
      prompt: "What is `[3, 8, 12].every((n) => n > 5)`?",
      options: [
        {
          id: "a",
          text: "`false`",
          explanation: "Right. 3 fails the test, so not every item passes.",
        },
        {
          id: "b",
          text: "`true`",
          explanation: "No. That would be some: at least one item passes. every needs all of them.",
        },
        {
          id: "c",
          text: "`[8, 12]`",
          explanation: "No. That is what filter would give. every answers true or false.",
        },
        {
          id: "d",
          text: "`2`",
          explanation: "No. every does not count. It answers true or false.",
        },
      ],
      correct: ["a"],
    },
  ],
});
