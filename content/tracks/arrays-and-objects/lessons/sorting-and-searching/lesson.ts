import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const LEADERBOARD = [
  "const scores = [340, 1200, 85, 990, 410, 1500];",
  "// Make ranked and top below. Leave scores in its original order.",
];

const leaderboard = (sortLine: string) =>
  js(...LEADERBOARD, sortLine, "const top = ranked.slice(0, 3);", "console.log(top);");

const AGES_PREDICT = js(
  "const ages = [9, 30, 100, 4];",
  "const sorted = ages.sort();",
  "console.log(sorted);",
  "console.log(ages);",
  "console.log(sorted === ages);",
);

const fastest = (compare: string) =>
  js(
    "const times = [58, 102, 61, 9, 75];",
    `const fastest = times.toSorted(${compare});`,
    "console.log(`Fastest: ${fastest[0]} seconds`);",
  );

const basket = (search: string, test: string) =>
  js(
    'const basket = ["apples", "soup", "bread"];',
    `const at = basket.${search}("soup");`,
    `if (at ${test} -1) {`,
    "  basket.splice(at, 1);",
    "}",
    'const gone = basket.indexOf("milk");',
    "if (gone !== -1) {",
    "  basket.splice(gone, 1);",
    "}",
    "console.log(basket);",
  );

const VISITORS_HEADER = [
  'import { bar } from "hoist/chart";',
  "",
  "const visitors = [120, 340, 90, 410, 260];",
  "// Make highestFirst below: a sorted copy of visitors, biggest first.",
];

const visitorsChart = (line: string) =>
  js(...VISITORS_HEADER, line, "", "bar(highestFirst);", "console.log(visitors);");

export default defineLesson({
  slug: "sorting-and-searching",
  track: "arrays-and-objects",
  title: "Sorting and searching",
  summary:
    "Sort numbers and words with sort and a compare function, sort a copy with toSorted so the original keeps its order, and choose the right search method for the question you are asking.",
  minutes: 25,
  access: "pro",
  concepts: ["arrays", "array-methods", "sorting", "compare-functions", "searching", "charts"],
  glossary: ["array-sort", "compare-function"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-sort.mdx"),
      example: {
        files: {
          "main.js": js(
            "const nums = [10, 9, 1, 100];",
            "console.log(nums.slice().sort());",
            "console.log(nums.toSorted((a, b) => a - b));",
            "console.log(nums.toSorted((a, b) => b - a));",
            'const names = ["mo", "Zoe", "ana"];',
            "console.log(names.toSorted());",
            "console.log(names.toSorted((a, b) => a.localeCompare(b)));",
            "console.log(nums);",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "leaderboard",
        type: "code",
        prompt:
          "Make `ranked`: the scores sorted from highest to lowest, without changing `scores` itself. Then make `top`, the first three scores of `ranked`, and print it.",
        mode: "console",
        starter: { "main.js": js(...LEADERBOARD) },
        solution: { "main.js": leaderboard("const ranked = scores.toSorted((a, b) => b - a);") },
        wrongExample: { "main.js": leaderboard("const ranked = scores.sort((a, b) => b - a);") },
        checks: [
          {
            type: "value",
            name: "ranked",
            expected: [1500, 1200, 990, 410, 340, 85],
            message: "ranked should hold every score, from highest to lowest, as numbers.",
          },
          {
            type: "value",
            name: "scores",
            expected: [340, 1200, 85, 990, 410, 1500],
            message: "scores should keep its original order: sort a copy, not the array itself.",
          },
          {
            type: "value",
            name: "top.length",
            expected: 3,
            message: "top should hold three scores.",
          },
          {
            type: "value",
            name: "top",
            expected: [1500, 1200, 990],
            message: "top should hold the three highest scores, highest first.",
          },
        ],
        hints: [
          "Two steps: a sorted copy, then the first three items of it.",
          "`toSorted((a, b) => b - a)` returns a new array from largest to smallest and leaves the original alone. `slice(0, 3)` copies the first three items. See the section on sort and [compare function](/reference/compare-function).",
          "const ranked = scores.________((a, b) => _ - _);\nconst top = ranked.slice(_, _);\nconsole.log(top);",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "text-sort-predict",
        type: "predict",
        prompt:
          "This program sorts numbers without a compare function. Read it and type the three lines it prints. Remember how `sort()` compares items when it is given no callback, and what it does to the array. Then run it to check.",
        mode: "console",
        starter: { "main.js": AGES_PREDICT },
        solution: { "main.js": AGES_PREDICT },
        answer: "[100, 30, 4, 9]\n[100, 30, 4, 9]\ntrue",
        wrongAnswer: "[4, 9, 30, 100]\n[9, 30, 100, 4]\nfalse",
        hints: [
          "Write the numbers as text and put them in dictionary order, first character first.",
          'With no compare function, `sort` compares items as strings, so `"100"` comes before `"30"`. It also sorts in place and returns the same array. See the section on sort and [sort](/reference/array-sort).',
          "[___, 30, 4, 9]\n[___, __, _, _]\nt___",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "fastest-lap",
        type: "fix",
        prompt:
          "This program should print the fastest lap time, `Fastest: 9 seconds`, but it prints `Fastest: 102 seconds`. `toSorted` is right, because `times` must keep its order, but the times are sorted as text. Fix the sorting.",
        mode: "console",
        starter: { "main.js": fastest("") },
        solution: { "main.js": fastest("(a, b) => a - b") },
        checks: [
          {
            type: "value",
            name: "fastest",
            expected: [9, 58, 61, 75, 102],
            message: "fastest should hold the lap times from smallest to largest.",
          },
          {
            type: "value",
            name: "times",
            expected: [58, 102, 61, 9, 75],
            message: "times should keep its original order.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Fastest: 9 seconds",
            message: "The console should show the smallest lap time.",
          },
        ],
        hints: [
          'As text, which comes first: `"102"` or `"9"`?',
          "Pass a compare function to `toSorted`. Returning `a - b` puts smaller numbers first. See the section on sort and [compare function](/reference/compare-function).",
          "const fastest = times.toSorted((a, b) => _ - _);",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-searching.mdx"),
      example: {
        files: {
          "main.js": js(
            "const prices = [35, 12, 48, 20, 27];",
            "console.log(prices.includes(48), prices.indexOf(99));",
            "console.log(prices.find((p) => p > 30), prices.findIndex((p) => p > 30));",
            "console.log(prices.some((p) => p < 15), prices.every((p) => p < 50));",
            "const atLeast20 = prices.toSorted((a, b) => a - b).find((p) => p >= 20);",
            "console.log(atLeast20);",
            'const basket = ["apples", "bread"];',
            'const at = basket.indexOf("milk");',
            "if (at !== -1) {",
            "  basket.splice(at, 1);",
            "}",
            "console.log(basket);",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "pick-a-search",
        type: "choice",
        prompt:
          "Think about what each method takes (a value or a test) and what it gives back before you choose.",
        question: {
          id: "pick-a-search",
          prompt:
            'With `const guests = ["Ana", "Ravi", "Mei"];`, you want to know whether any guest has a name longer than 3 letters. You need only a yes or no answer, as `true` or `false`. Which call fits best?',
          options: [
            {
              id: "a",
              text: "`guests.includes(4)`",
              explanation:
                "No. includes looks for the exact value 4 in the array. It does not look at the lengths of the names.",
            },
            {
              id: "b",
              text: "`guests.some((g) => g.length > 3)`",
              explanation:
                "Right. some runs the test on each name and answers true as soon as one passes.",
            },
            {
              id: "c",
              text: "`guests.find((g) => g.length > 3)`",
              explanation:
                'No. find gives back the matching name itself, "Ravi", not true or false.',
            },
            {
              id: "d",
              text: "`guests.indexOf((g) => g.length > 3)`",
              explanation:
                "No. indexOf compares values, so it searches for the function itself and gives -1.",
            },
          ],
          correct: ["b"],
        },
        hints: [
          "Two of the options take a test. Which of those two gives back a boolean?",
          "`includes` and `indexOf` take a value; `find`, `some` and the others take a test. Only `some` and `every` answer with `true` or `false`. See the section on searching and [find](/reference/array-find).",
          "The answer starts with `guests.s`.",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "remove-if-there",
        type: "blanks",
        prompt:
          'Fill in the blanks so the program removes `soup` from `basket`, but only when it is really there. The second search, for `milk`, already shows the safe pattern. The program should print `["apples", "bread"]`.',
        mode: "console",
        starter: { "main.js": basket("{{search}}", "{{test}}") },
        solution: { "main.js": basket("indexOf", "!==") },
        blanks: [
          { id: "search", answer: "indexOf" },
          { id: "test", answer: "!==", accept: [">"] },
        ],
        wrongExample: { "main.js": basket("indexOf", "===") },
        checks: [
          {
            type: "value",
            name: "at",
            expected: 1,
            message: "at should hold the position of soup in the basket.",
          },
          {
            type: "value",
            name: "basket",
            expected: ["apples", "bread"],
            message: "basket should no longer hold soup, and should keep the other items in order.",
          },
        ],
        hints: [
          "One blank searches by value and gives a position. The other decides whether that position is a real one.",
          "`indexOf` gives `-1` when the value is missing, and `splice(-1, 1)` would remove the last item. Only splice when the position is not `-1`. See the section on searching and [index](/reference/index).",
          'const at = basket.i______("soup");\nif (at !__ -1) {',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "ranked-chart",
        type: "code",
        prompt:
          "`visitors` holds the visitor counts of five days. Make `highestFirst`, a copy of the counts sorted from biggest to smallest, so that `bar(highestFirst)` at the bottom draws a ranked chart. The last line prints `visitors`, which must keep its original order.",
        mode: "canvas",
        starter: { "main.js": visitorsChart("") },
        solution: {
          "main.js": visitorsChart("const highestFirst = visitors.toSorted((a, b) => b - a);"),
        },
        wrongExample: {
          "main.js": visitorsChart("const highestFirst = visitors.sort((a, b) => b - a);"),
        },
        checks: [
          {
            type: "value",
            name: "highestFirst",
            expected: [410, 340, 260, 120, 90],
            message: "highestFirst should hold the five counts from biggest to smallest.",
          },
          {
            type: "value",
            name: "visitors",
            expected: [120, 340, 90, 410, 260],
            message: "visitors should keep its original order: sort a copy.",
          },
          {
            type: "helperCalls",
            helper: "hoist/chart",
            sequence: [{ fn: "bar", args: [[410, 340, 260, 120, 90]] }],
            message: "The chart should show the counts from biggest to smallest.",
          },
        ],
        hints: [
          "You need a sorted copy, biggest first. Which method sorts without touching the original?",
          "`toSorted` returns a new sorted array, and the compare function `(a, b) => b - a` puts bigger numbers first. `sort` would rearrange `visitors` itself. See the section on sort and [sort](/reference/array-sort).",
          "const highestFirst = visitors.________((a, b) => _ - _);",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "sorting-text-order",
      prompt: "What is `[10, 2, 33].sort()`?",
      options: [
        {
          id: "a",
          text: "`[10, 2, 33]`",
          explanation:
            'Right. As text, "10" comes before "2", which comes before "33", so the order happens to stay the same.',
        },
        {
          id: "b",
          text: "`[2, 10, 33]`",
          explanation:
            "No. That needs a compare function. With none, sort compares the items as text.",
        },
        {
          id: "c",
          text: "`[33, 10, 2]`",
          explanation: "No. sort puts items in increasing order, here increasing as text.",
        },
        {
          id: "d",
          text: "It stops with a TypeError, because these are numbers",
          explanation:
            "No. sort works on numbers, but without a compare function it treats them as text.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "sorting-compare",
      prompt: "Which call sorts the numbers in `nums` from smallest to largest?",
      options: [
        {
          id: "a",
          text: "`nums.sort((a, b) => a - b)`",
          explanation: "Right. A negative result puts a first, so smaller numbers come first.",
        },
        {
          id: "b",
          text: "`nums.sort((a, b) => b - a)`",
          explanation: "No. That puts the largest number first.",
        },
        {
          id: "c",
          text: "`nums.sort((a, b) => a < b)`",
          explanation: "No. A compare function must return a number, not true or false.",
        },
        {
          id: "d",
          text: "`nums.sort()`",
          explanation: "No. Without a compare function, 100 would come before 9.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "sorting-mutates",
      prompt: "`const sorted = list.toSorted();` What happens to `list`?",
      options: [
        {
          id: "a",
          text: "Nothing: `toSorted` returns a sorted copy",
          explanation: "Right. Use toSorted, or slice().sort(), when the original order matters.",
        },
        {
          id: "b",
          text: "It is sorted too, because `sorted` and `list` are the same array",
          explanation: "No. That is what list.sort() would do. toSorted makes a new array.",
        },
        {
          id: "c",
          text: "It becomes empty",
          explanation: "No. Nothing is removed from list.",
        },
        {
          id: "d",
          text: "It is reversed",
          explanation: "No. toSorted does not touch list at all.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "sorting-minus-one",
      prompt:
        'With `const at = list.indexOf("x");`, why check `at !== -1` before calling `list.splice(at, 1)`?',
      options: [
        {
          id: "a",
          text: 'When "x" is missing, `splice(-1, 1)` would remove the last item',
          explanation: "Right. -1 counts back from the end, so the wrong item would go.",
        },
        {
          id: "b",
          text: "`splice` stops with an error when given `-1`",
          explanation: "No. It does not stop. It quietly removes the last item, which is worse.",
        },
        {
          id: "c",
          text: "`indexOf` gives `undefined` when the value is missing",
          explanation: "No. indexOf gives -1. find is the one that gives undefined.",
        },
        {
          id: "d",
          text: "There is no need: `splice` ignores `-1`",
          explanation: "No. splice treats a negative start as counting from the end.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "sorting-first-match",
      prompt: "Which method gives back the first item that passes a test?",
      options: [
        {
          id: "a",
          text: "`find`",
          explanation: "Right. It returns the item itself, or undefined when none passes.",
        },
        {
          id: "b",
          text: "`findIndex`",
          explanation: "No. findIndex gives the position of that item, not the item.",
        },
        {
          id: "c",
          text: "`some`",
          explanation: "No. some only answers true or false.",
        },
        {
          id: "d",
          text: "`includes`",
          explanation: "No. includes takes a value, not a test, and answers true or false.",
        },
      ],
      correct: ["a"],
    },
  ],
});
