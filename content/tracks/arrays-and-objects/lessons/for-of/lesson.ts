import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const CREW = ['const crew = ["Rosa", "Kofi", "Lena", "Arjun"];', "// Greet each person below."];

const hotDays = (kw: string, test: string, count: string) =>
  js(
    "const temps = [18, 24, 31, 27, 16, 33];",
    "let hotDays = 0;",
    `for (const temp ${kw} temps) {`,
    `  if (${test}) {`,
    `    ${count};`,
    "  }",
    "}",
    "console.log(`Hot days: ${hotDays}`);",
  );

const SIZES_PREDICT = js(
  "const sizes = [2, 4, 6];",
  "let total = 0;",
  "for (let size of sizes) {",
  "  size = size + 1;",
  "  total += size;",
  "}",
  "console.log(total);",
  "console.log(sizes);",
);

const receipt = (kw: string) =>
  js(
    "const prices = [5, 12, 8];",
    "let total = 0;",
    `for (const price ${kw} prices) {`,
    "  total += price;",
    "}",
    "console.log(`Total: ${total}`);",
  );

const BARS_HEADER = [
  'import { size, setCell } from "hoist/grid";',
  "",
  "const heights = [3, 5, 2, 7, 4];",
  "size(5, 8);",
  "let x = 0;",
  "// Draw one bar per height below.",
];

const bars = (step: string) =>
  js(
    ...BARS_HEADER,
    "for (const height of heights) {",
    "  for (let i = 0; i < height; i++) {",
    '    setCell(x, 7 - i, "steelblue");',
    "  }",
    ...(step ? [`  ${step}`] : []),
    "}",
  );

export default defineLesson({
  slug: "for-of",
  track: "arrays-and-objects",
  title: "Looping with for...of",
  summary:
    "Visit every item of an array, or every character of a string, with for...of. Know when an index loop is still the better tool, build new arrays inside a loop, and draw a bar chart on the grid.",
  minutes: 25,
  access: "pro",
  concepts: ["arrays", "for-of-loops", "loops", "accumulators", "building-arrays", "grids"],
  glossary: ["for-of-loop"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-each-item.mdx"),
      example: {
        files: {
          "main.js": js(
            'const names = ["Ada", "Lin", "Sam"];',
            "for (const name of names) {",
            "  console.log(`Hello, ${name}!`);",
            "}",
            'for (const letter of "hoist") {',
            "  console.log(letter);",
            "}",
            "const prices = [4, 10, 6];",
            "let total = 0;",
            "for (const price of prices) {",
            "  total += price;",
            "}",
            "console.log(total);",
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "welcome-crew",
        type: "code",
        prompt:
          "Use a `for...of` loop to greet everyone in `crew`. For each name, print `Welcome aboard, ` followed by the name and `!`, one line per person, in the order of the array.",
        mode: "console",
        starter: { "main.js": js(...CREW) },
        solution: {
          "main.js": js(
            ...CREW,
            "for (const name of crew) {",
            "  console.log(`Welcome aboard, ${name}!`);",
            "}",
          ),
        },
        wrongExample: {
          "main.js": js(
            ...CREW,
            "for (const name in crew) {",
            "  console.log(`Welcome aboard, ${name}!`);",
            "}",
          ),
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected:
              "Welcome aboard, Rosa!\nWelcome aboard, Kofi!\nWelcome aboard, Lena!\nWelcome aboard, Arjun!",
            message:
              "The console should greet each member of the crew by name, one line each, in order.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "loop", kind: "for-of" },
            message: "Visit the names with a for...of loop.",
          },
        ],
        hints: [
          "The loop variable holds one name on each iteration. Print a greeting with it.",
          "`for (const name of crew)` gives you each item in turn. `in` would give you the positions instead. A template literal builds the line. See the section on each item and [for...of loop](/reference/for-of-loop).",
          "for (const ____ of ____) {\n  console.log(`Welcome aboard, ${____}!`);\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "hot-days",
        type: "blanks",
        prompt:
          "Fill in the blanks so the loop counts the days in `temps` that were warmer than 25 degrees, and the last line prints `Hot days: 3`.",
        mode: "console",
        starter: { "main.js": hotDays("{{kw}}", "{{test}}", "{{count}}") },
        solution: { "main.js": hotDays("of", "temp > 25", "hotDays++") },
        blanks: [
          { id: "kw", answer: "of" },
          { id: "test", answer: "temp > 25", accept: ["25 < temp"] },
          {
            id: "count",
            answer: "hotDays++",
            accept: ["hotDays += 1", "hotDays = hotDays + 1", "++hotDays"],
          },
        ],
        wrongExample: { "main.js": hotDays("in", "temp > 25", "hotDays++") },
        checks: [
          {
            type: "value",
            name: "hotDays",
            expected: 3,
            message: "hotDays should count the temperatures above 25, as a number.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Hot days: 3",
            message: "The console should show how many days were hot.",
          },
        ],
        hints: [
          "One blank picks the kind of loop, one is the test for a hot day, and one adds 1 to the count.",
          "`for (const temp of temps)` gives each temperature. Inside, compare it with 25 and grow the count when it is bigger. See the section on each item and [for...of loop](/reference/for-of-loop).",
          "for (const temp __ temps) {\n  if (____ > __) {\n    hotDays__;\n  }\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "order-longest-word",
        type: "order",
        prompt:
          "Arrange the lines into a program that finds the longest word in `words` and prints `banana`. It starts with an empty `longest` and replaces it whenever a word is longer. One line is not needed.",
        mode: "console",
        lines: [
          'const words = ["fig", "banana", "kiwi"];',
          'let longest = "";',
          "for (const word of words) {",
          "  if (word.length > longest.length) longest = word;",
          "}",
          "console.log(longest);",
          "for (const word in words) {",
        ],
        accepted: [
          [0, 1, 2, 3, 4, 5],
          [1, 0, 2, 3, 4, 5],
        ],
        wrongOrder: [0, 1, 6, 3, 4, 5],
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "banana",
            message: "The program should print the longest of the three words.",
          },
        ],
        hints: [
          "Set up the data and the starting value first, then the loop, then print once at the end.",
          "The loop that gives you the words themselves uses `of`. With `in` you would get the positions as strings. See the section on each item and [for...of loop](/reference/for-of-loop).",
          'const words = [...];\nlet longest = "";\nfor (const word __ words) {\n  if (...) longest = word;\n}\nconsole.log(_______);',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-when-you-need-the-index.mdx"),
      example: {
        files: {
          "main.js": js(
            "const marks = [3, 7, 5];",
            "for (let mark of marks) {",
            "  mark = mark * 10;",
            "}",
            "console.log(marks);",
            "for (let i = 0; i < marks.length; i++) {",
            "  marks[i] = marks[i] * 10;",
            "}",
            "console.log(marks);",
            "const labels = [];",
            "let place = 1;",
            "for (const mark of marks) {",
            "  labels.push(`#${place}: ${mark}`);",
            "  place++;",
            "}",
            "console.log(labels);",
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "loop-variable-predict",
        type: "predict",
        prompt:
          "The loop below changes `size` on every iteration. Read the program and type the two lines it prints. Think about what `size` is a copy of. Then run it to check.",
        mode: "console",
        starter: { "main.js": SIZES_PREDICT },
        solution: { "main.js": SIZES_PREDICT },
        answer: "15\n[2, 4, 6]",
        wrongAnswer: "15\n[3, 5, 7]",
        hints: [
          "Work out `total` one iteration at a time: each size plus one.",
          "The loop variable holds the value of one item. Giving it a new value changes the variable, not the array. See the section on when you need the index and [for...of loop](/reference/for-of-loop).",
          "1_\n[_, _, _]",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "receipt-total",
        type: "fix",
        prompt:
          "This receipt should print `Total: 25`, but it prints `Total: 0012`. The loop hands out the positions of the prices, as strings, instead of the prices themselves, and `+=` then joins text. Fix the loop by changing one word.",
        mode: "console",
        starter: { "main.js": receipt("in") },
        solution: { "main.js": receipt("of") },
        checks: [
          {
            type: "value",
            name: "total",
            expected: 25,
            message: "total should be the sum of the three prices, as a number.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Total: 25",
            message: "The console should show the total of the receipt.",
          },
        ],
        hints: [
          "Print `price` inside the loop. Is it a price, or something else?",
          '`for...in` gives positions as strings, and `0 + "0"` is the text `00`. `for...of` gives the items. See the section on each item and [for...of loop](/reference/for-of-loop).',
          "for (const price __ prices) {",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "grid-bars",
        type: "code",
        prompt:
          "Draw a bar chart on the grid. `heights` holds one number per column. For each height, colour that many cells in its column, `steelblue`, starting from the bottom row (row 7) and going up. Use a `for...of` loop over `heights`, and use the counter `x` for the column: add 1 to it after each bar.",
        mode: "canvas",
        starter: { "main.js": js(...BARS_HEADER) },
        solution: { "main.js": bars("x++;") },
        wrongExample: { "main.js": bars("") },
        checks: [
          {
            type: "helperCalls",
            helper: "hoist/grid",
            predicate: "gridHasPattern",
            args: [
              [".....", "...#.", "...#.", ".#.#.", ".#.##", "##.##", "#####", "#####"],
              { "#": "steelblue" },
            ],
            message:
              "Each column should have a steelblue bar as tall as its height in heights, standing on the bottom row.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "loop", kind: "for-of" },
            message: "Visit the heights with a for...of loop.",
          },
        ],
        hints: [
          "The outer loop takes one height at a time. Inside it, a counting loop colours that many cells, and then `x` moves on.",
          "Row 7 is the bottom, so the cells of one bar are rows `7`, `7 - 1`, `7 - 2` and so on. A `for...of` loop has no index, which is why you keep `x` yourself. See the section on when you need the index and [for...of loop](/reference/for-of-loop).",
          'for (const height of heights) {\n  for (let i = 0; i < ______; i++) {\n    setCell(x, 7 - _, "steelblue");\n  }\n  x__;\n}',
        ],
      },
    },
  ],
  quiz: [
    {
      id: "for-of-loop-variable",
      prompt: "In `for (const name of names) { ... }`, what does `name` hold?",
      options: [
        {
          id: "a",
          text: "Each item of `names`, one per iteration",
          explanation: "Right. for...of hands you the items in order.",
        },
        {
          id: "b",
          text: "The index of each item",
          explanation: "No. That is what for...in gives, as strings. for...of gives the items.",
        },
        {
          id: "c",
          text: "The whole array",
          explanation: "No. names is the whole array; name is one item at a time.",
        },
        {
          id: "d",
          text: "The last item only",
          explanation: "No. The body runs once for every item, not just the last one.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "for-of-string",
      prompt: 'What does `for (const ch of "ok") { console.log(ch); }` print?',
      options: [
        {
          id: "a",
          text: "`o` and then `k`, on two lines",
          explanation: "Right. for...of visits the characters of a string one at a time.",
        },
        {
          id: "b",
          text: "`ok` on one line",
          explanation: "No. The loop body runs once per character, so there are two lines.",
        },
        {
          id: "c",
          text: "`0` and then `1`",
          explanation: "No. Those would be the positions. for...of gives the characters.",
        },
        {
          id: "d",
          text: "Nothing: for...of only works on arrays",
          explanation: "No. for...of works on strings too.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "for-of-change-items",
      prompt:
        "You need to double every number **inside** the array `nums`, changing it in place. Which loop fits?",
      options: [
        {
          id: "a",
          text: "`for (let i = 0; i < nums.length; i++) { nums[i] = nums[i] * 2; }`",
          explanation: "Right. Assigning to nums[i] changes the array, and that needs the index.",
        },
        {
          id: "b",
          text: "`for (let n of nums) { n = n * 2; }`",
          explanation: "No. That only changes the loop variable. The array stays the same.",
        },
        {
          id: "c",
          text: "`for (const n of nums) { n * 2; }`",
          explanation: "No. The doubled value is worked out and thrown away.",
        },
        {
          id: "d",
          text: "`for (const n in nums) { n = n * 2; }`",
          explanation: "No. n is a const position, so assigning to it stops with a TypeError.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "for-of-build",
      prompt:
        '`const out = []; for (const w of ["a", "b"]) { out.push(w + w); }` What is `out` afterwards?',
      options: [
        {
          id: "a",
          text: '`["aa", "bb"]`',
          explanation: "Right. One pushed result per item, in the same order.",
        },
        {
          id: "b",
          text: "`[]`",
          explanation: "No. push adds to out on every iteration.",
        },
        {
          id: "c",
          text: '`["a", "b"]`',
          explanation: "No. Each pushed value is the word joined to itself.",
        },
        {
          id: "d",
          text: '`"aabb"`',
          explanation: "No. out is an array, and push adds separate items to it.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "for-of-in-trap",
      prompt: 'What does `x` hold on each iteration of `for (const x in ["red", "blue"])`?',
      options: [
        {
          id: "a",
          text: '`"0"` and then `"1"`',
          explanation: "Right. for...in gives the positions, as strings. Use of for the items.",
        },
        {
          id: "b",
          text: '`"red"` and then `"blue"`',
          explanation: "No. That is what for...of would give.",
        },
        {
          id: "c",
          text: "`0` and then `1`, as numbers",
          explanation: "No. They are the positions, but as strings, so adding them joins text.",
        },
        {
          id: "d",
          text: "It stops with a SyntaxError",
          explanation: "No. for...in is valid. It just gives something other than the items.",
        },
      ],
      correct: ["a"],
    },
  ],
});
