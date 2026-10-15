import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const FLAG_HEADER = [
  'import { size, setCell } from "hoist/grid";',
  "",
  'const flag = ["crimson", "orange", "gold", "seagreen", "royalblue", "purple"];',
  "size(6, 2);",
  "// Colour row 0 in order, then row 1 in reverse order.",
];

const FLAG_LEGEND = {
  A: "crimson",
  B: "orange",
  C: "gold",
  D: "seagreen",
  E: "royalblue",
  F: "purple",
};

const LAST_OF_TAIL = [
  "",
  'const days = ["Mon", "Tue", "Wed", "Thu", "Fri"];',
  'const colours = ["red", "green", "blue"];',
  "console.log(lastOf(days));",
  "console.log(lastOf(colours));",
];

const seats = (find: string, has: string) =>
  js(
    'const taken = ["A1", "A2", "C4", "D7"];',
    `const where = taken.${find}("C4");`,
    `const free = !taken.${has}("B2");`,
    "console.log(`C4 is at index ${where}`);",
    "console.log(`B2 is free: ${free}`);",
  );

const DAYS_PREDICT = js(
  'const days = ["Mon", "Tue", "Wed", "Thu", "Fri"];',
  "console.log(days[1]);",
  "console.log(days.length);",
  "console.log(days[days.length - 1]);",
  "console.log(days[5]);",
);

export default defineLesson({
  slug: "creating-arrays",
  track: "arrays-and-objects",
  title: "Creating and indexing arrays",
  summary:
    "Keep many values in one array: write array literals, split a string into an array and join it back, read items by index, use length to reach the last item, see why a missing index gives undefined, and paint a grid from a list of colours.",
  minutes: 25,
  access: "pro",
  concepts: ["arrays", "array-literals", "indexes", "array-length", "loops", "grids"],
  glossary: ["array", "array-literal", "string-split", "array-join", "console-table"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-a-list-in-one-value.mdx"),
      example: {
        files: {
          "main.js": js(
            'const planets = ["Mercury", "Venus", "Earth", "Mars"];',
            "const moons = [0, 0, 1, 2];",
            'const mixed = ["seven", 7, true];',
            "console.log(planets);",
            "console.log(moons);",
            "console.log(mixed);",
            "console.log(planets.length, moons.length);",
            "console.log([].length);",
            'const note = "tent, torch, rope";',
            'const items = note.split(", ");',
            "console.log(items, items.length);",
            'console.log(items.join(" | "));',
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "packing-list",
        type: "code",
        prompt:
          "Make an array called `packing` that holds these four strings, in this order: `tent`, `torch`, `rope` and `water`. Print how many items it holds, read from the array's `length`. Then print the items as one string with a comma and a space between them: `tent, torch, rope, water`.",
        mode: "console",
        starter: { "main.js": "// Make the packing array here.\n" },
        solution: {
          "main.js": js(
            "// Make the packing array here.",
            'const packing = ["tent", "torch", "rope", "water"];',
            "console.log(packing.length);",
            'console.log(packing.join(", "));',
          ),
        },
        wrongExample: {
          "main.js": js(
            'const packing = "tent, torch, rope, water";',
            "console.log(packing.length);",
            "console.log(packing);",
          ),
        },
        checks: [
          {
            type: "value",
            name: "packing",
            expected: ["tent", "torch", "rope", "water"],
            message:
              "packing should be an array of the four items, each a string, in the order given.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "4\ntent, torch, rope, water",
            message:
              "The console should show how many items packing holds, then the items on one line with a comma and a space between them.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "methodCall", name: "join" },
            message: "Make the second line with join, so it changes when the array changes.",
          },
        ],
        hints: [
          "Square brackets make an array. Put the four words inside, each one in quotes. One array method turns the items into a single string.",
          "Items in an array literal are separated by commas, the array's `length` tells you how many there are, and `join(separator)` glues the items into one string. See the section on a list in one value and [join](/reference/array-join).",
          'const packing = ["____", "_____", "____", "_____"];\nconsole.log(packing.______);\nconsole.log(packing.____(", "));',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-positions.mdx"),
      example: {
        files: {
          "main.js": js(
            'const days = ["Mon", "Tue", "Wed", "Thu", "Fri"];',
            "console.log(days[0], days[2]);",
            "console.log(days[days.length - 1]);",
            "console.log(days[5]);",
            'console.log(days.includes("Wed"), days.indexOf("Thu"), days.indexOf("Sun"));',
            "console.table(days);",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "days-predict",
        type: "predict",
        prompt:
          "Read the program and type the four lines it prints. Count the indexes from 0, and remember what a missing index gives. Then run it to check.",
        mode: "console",
        starter: { "main.js": DAYS_PREDICT },
        solution: { "main.js": DAYS_PREDICT },
        answer: "Tue\n5\nFri\nundefined",
        wrongAnswer: "Mon\n5\nThu\nFri",
        hints: [
          "Write the five days in a row and number them under each one, starting at 0.",
          "`days[1]` is the second item, the length counts every item, the last index is one less than the length, and an index past the end gives `undefined`. See the section on positions and [index](/reference/index).",
          "T__\n5\nF__\nu________",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "last-of",
        type: "fix",
        prompt:
          "`lastOf(list)` should give back the last item of any array. The program should print `Fri` and then `blue`, but it prints `undefined` twice. Fix the bug in `lastOf` so that it works for an array of any length.",
        mode: "console",
        starter: {
          "main.js": js(
            "function lastOf(list) {",
            "  return list[list.length];",
            "}",
            ...LAST_OF_TAIL,
          ),
        },
        solution: {
          "main.js": js(
            "function lastOf(list) {",
            "  return list[list.length - 1];",
            "}",
            ...LAST_OF_TAIL,
          ),
        },
        checks: [
          {
            type: "call",
            fn: "lastOf",
            args: [[4, 8, 15]],
            expected: 15,
            message: "lastOf should give back the last item of the array it is given.",
          },
          {
            type: "call",
            fn: "lastOf",
            args: [["solo"]],
            expected: "solo",
            message: "lastOf should work for an array with a single item too.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Fri\nblue",
            message: "The console should show the last day and then the last colour.",
          },
        ],
        hints: [
          "How many items does `days` have, and what is the index of its last item? Are those the same number?",
          "Indexes start at 0, so the last one is one less than the length. Reading the index equal to the length goes one past the end and gives `undefined`. See the section on positions and [index](/reference/index).",
          "return list[list.length _ _];",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-every-item.mdx"),
      example: {
        files: {
          "main.js": js(
            'import { size, setCell } from "hoist/grid";',
            "",
            'const stripes = ["teal", "gold", "coral"];',
            "size(9, 3);",
            "for (let i = 0; i < stripes.length; i++) {",
            "  setCell(i, 0, stripes[i]);",
            "}",
            "for (let x = 0; x < 9; x++) {",
            "  setCell(x, 2, stripes[x % stripes.length]);",
            "}",
          ),
        },
        mode: "canvas",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "flag-rows",
        type: "code",
        prompt:
          "The array `flag` holds six colours. Use a `for` loop over its indexes to colour the grid. Row 0 gets the colours in order: cell `(0, 0)` the first colour, cell `(1, 0)` the second, and so on. Row 1 gets the same colours in reverse order, so its first cell has the last colour. Use `flag.length` in your loop instead of the number 6.",
        mode: "canvas",
        starter: { "main.js": js(...FLAG_HEADER) },
        solution: {
          "main.js": js(
            ...FLAG_HEADER,
            "for (let i = 0; i < flag.length; i++) {",
            "  setCell(i, 0, flag[i]);",
            "  setCell(i, 1, flag[flag.length - 1 - i]);",
            "}",
          ),
        },
        wrongExample: {
          "main.js": js(
            ...FLAG_HEADER,
            "for (let i = 0; i < flag.length; i++) {",
            "  setCell(i, 0, flag[i]);",
            "  setCell(i, 1, flag[flag.length - i]);",
            "}",
          ),
        },
        checks: [
          {
            type: "helperCalls",
            helper: "hoist/grid",
            predicate: "gridHasPattern",
            args: [["ABCDEF"], FLAG_LEGEND],
            message: "Row 0 should show the six colours of flag in order, starting from the left.",
          },
          {
            type: "helperCalls",
            helper: "hoist/grid",
            predicate: "gridHasPattern",
            args: [["ABCDEF", "FEDCBA"], FLAG_LEGEND],
            message:
              "Row 1 should show the same six colours in reverse order, with the last colour on the left.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "loop", kind: "for" },
            message: "Colour the cells from inside a for loop.",
          },
        ],
        hints: [
          "One loop is enough: on each iteration, colour one cell in row 0 and one cell in row 1.",
          "`flag[i]` is the colour for column `i` in row 0. For the reversed row, count back from the last index, which is `flag.length - 1`. See the section on every item and [array](/reference/array).",
          "for (let i = 0; i < ____.______; i++) {\n  setCell(i, 0, flag[_]);\n  setCell(i, 1, flag[flag.length - _ - i]);\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "cinema-seats",
        type: "blanks",
        prompt:
          "A cinema keeps the seats that are already taken in an array. Fill in the two method names. `where` should hold the index of seat `C4` in the array, and `free` should be `true` when seat `B2` is **not** in the array. The `!` in front flips the answer of the method.",
        mode: "console",
        starter: { "main.js": seats("{{find}}", "{{has}}") },
        solution: { "main.js": seats("indexOf", "includes") },
        blanks: [
          { id: "find", answer: "indexOf" },
          { id: "has", answer: "includes" },
        ],
        wrongExample: { "main.js": seats("includes", "indexOf") },
        checks: [
          {
            type: "value",
            name: "where",
            expected: 2,
            message: "where should hold the position of C4 in taken, as a number.",
          },
          {
            type: "value",
            name: "free",
            expected: true,
            message: "free should be true, because B2 is not one of the taken seats.",
          },
        ],
        hints: [
          "One method answers 'where is it?' with a number. The other answers 'is it there?' with true or false.",
          "`indexOf(value)` gives a position (or -1), and `includes(value)` gives a boolean. Both work on arrays the way they work on strings. See the section on positions and [index](/reference/index).",
          'const where = taken.i______("C4");\nconst free = !taken.i_______("B2");',
        ],
      },
    },
  ],
  quiz: [
    {
      id: "creating-arrays-length",
      prompt: 'What is `["fig", "lime", "pear"].length`?',
      options: [
        {
          id: "a",
          text: "`3`",
          explanation: "Right. length counts the items, and there are three.",
        },
        {
          id: "b",
          text: "`2`",
          explanation:
            "No. 2 is the last index. length is the count, one more than the last index.",
        },
        {
          id: "c",
          text: "`11`",
          explanation: "No. That counts letters. An array's length counts items, not characters.",
        },
        {
          id: "d",
          text: '`"pear"`',
          explanation: "No. length is a number, not an item.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "creating-arrays-second",
      prompt: 'With `const pets = ["cat", "dog", "fish"];`, what is `pets[1]`?',
      options: [
        {
          id: "a",
          text: '`"cat"`',
          explanation: "No. That is pets[0]. Indexes start at 0.",
        },
        {
          id: "b",
          text: '`"dog"`',
          explanation: "Right. Index 1 is the second item.",
        },
        {
          id: "c",
          text: '`"fish"`',
          explanation: "No. fish is at index 2, the last index.",
        },
        {
          id: "d",
          text: "`undefined`",
          explanation: "No. Index 1 exists in a three-item array.",
        },
      ],
      correct: ["b"],
    },
    {
      id: "creating-arrays-last",
      prompt: "Which expression reads the last item of any array `list`?",
      options: [
        {
          id: "a",
          text: "`list[list.length]`",
          explanation: "No. That index is one past the end, so it gives undefined.",
        },
        {
          id: "b",
          text: "`list[list.length - 1]`",
          explanation: "Right. The last index is always one less than the length.",
        },
        {
          id: "c",
          text: "`list[-1]`",
          explanation: "No. Square brackets do not count from the end. list[-1] is undefined.",
        },
        {
          id: "d",
          text: "`list.length - 1`",
          explanation: "No. That is the last index, a number, not the item stored there.",
        },
      ],
      correct: ["b"],
    },
    {
      id: "creating-arrays-missing",
      prompt:
        'With `const pets = ["cat", "dog", "fish"];`, what happens on `console.log(pets[3]);`?',
      options: [
        {
          id: "a",
          text: "It prints `undefined`",
          explanation: "Right. A missing index gives undefined, and the program carries on.",
        },
        {
          id: "b",
          text: "It prints `fish`",
          explanation: "No. fish is at index 2. Index 3 is past the end.",
        },
        {
          id: "c",
          text: "The program stops with a RangeError",
          explanation: "No. Reading past the end is not an error in JavaScript. You get undefined.",
        },
        {
          id: "d",
          text: "It prints `cat`, wrapping around to the start",
          explanation: "No. Arrays never wrap around by themselves.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "creating-arrays-includes",
      prompt: 'What is `[4, 8, 15].includes("8")`?',
      options: [
        {
          id: "a",
          text: "`true`",
          explanation: 'No. The array holds the number 8, and "8" is a string.',
        },
        {
          id: "b",
          text: "`false`",
          explanation:
            "Right. includes uses strict equality, so the string never matches the number.",
        },
        {
          id: "c",
          text: "`1`",
          explanation:
            "No. includes answers true or false. indexOf is the one that gives a position.",
        },
        {
          id: "d",
          text: "`-1`",
          explanation:
            "No. -1 is what indexOf gives for a missing value. includes gives a boolean.",
        },
      ],
      correct: ["b"],
    },
  ],
});
