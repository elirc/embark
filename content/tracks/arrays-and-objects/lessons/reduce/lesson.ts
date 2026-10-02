import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const KM = ["const km = [3, 5, 0, 8, 4, 6, 2];", "// Add up the week with reduce below."];

const TICKETS = [
  'const tickets = ["adult", "child", "adult", "senior", "child", "adult"];',
  "// Count the adult tickets with reduce below.",
];

const adults = (start: string) =>
  js(
    ...TICKETS,
    'const adults = tickets.reduce((count, t) => (t === "adult" ? count + 1 : count)' +
      start +
      ");",
    "console.log(`Adult tickets: ${adults}`);",
  );

const LETTERS_PREDICT = js(
  'const letters = ["h", "o", "i", "s", "t"];',
  'const word = letters.reduce((text, ch) => ch + text, "");',
  "console.log(word);",
  "const sizes = [3, 1, 4];",
  "console.log(sizes.reduce((a, b) => a * b, 1));",
  "console.log(sizes.reduce((a, b) => a + b, 10));",
);

const totalCost = (start: string) =>
  js(
    "function totalCost(prices) {",
    `  return prices.reduce((sum, price) => sum + price${start});`,
    "}",
    "",
    "console.log(totalCost([4, 9, 2]));",
    "console.log(totalCost([]));",
  );

const warmest = (cmp: string, start: string) =>
  js(
    "const temps = [14, 21, 9, 25, 18];",
    `const warmest = temps.reduce((best, t) => (t ${cmp} best ? t : best), ${start});`,
    "console.log(`Warmest: ${warmest}`);",
  );

const LONGEST_TAIL = ["", 'console.log(longestWord(["fig", "banana", "kiwi"]));'];

const longest = (cmp: string) =>
  js(
    "function longestWord(words) {",
    `  return words.reduce((best, word) => (word.length ${cmp} best.length ? word : best), "");`,
    "}",
    ...LONGEST_TAIL,
  );

export default defineLesson({
  slug: "reduce",
  track: "arrays-and-objects",
  title: "reduce",
  summary:
    "Boil an array down to one value with reduce: a total, the largest item, a count or a string. Trace the accumulator step by step, and always give it a starting value.",
  minutes: 25,
  access: "pro",
  concepts: ["arrays", "array-methods", "reduce", "accumulators", "callbacks"],
  glossary: ["array-reduce", "accumulator"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-one-value-from-many.mdx"),
      example: {
        files: {
          "main.js": js(
            "const steps = [4, 10, 6];",
            "const total = steps.reduce((sum, n) => {",
            "  const next = sum + n;",
            "  return next;",
            "}, 0);",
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
        id: "weekly-distance",
        type: "code",
        prompt:
          "`km` holds how far you walked on each day of a week. Use `reduce` with a starting value of `0` to add them up into a variable called `total`. Then print `Total: ` followed by the total and ` km`.",
        mode: "console",
        starter: { "main.js": js(...KM) },
        solution: {
          "main.js": js(
            ...KM,
            "const total = km.reduce((sum, day) => sum + day, 0);",
            "console.log(`Total: ${total} km`);",
          ),
        },
        wrongExample: {
          "main.js": js(
            ...KM,
            "let total = 0;",
            "for (const day of km) {",
            "  total += day;",
            "}",
            "console.log(`Total: ${total} km`);",
          ),
        },
        checks: [
          {
            type: "value",
            name: "total",
            expected: 28,
            message: "total should be the sum of every day in km, as a number.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "methodCall", name: "reduce" },
            message: "Add up the distances with reduce instead of a loop.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Total: 28 km",
            message: "The console should show the total with its label and unit.",
          },
        ],
        hints: [
          "The callback gets the running sum and one day's distance. What should it hand on to the next day?",
          "`list.reduce((sum, item) => sum + item, 0)` adds every item to a sum that starts at 0. See the section on one value from many and [reduce](/reference/array-reduce).",
          "const total = km.______((sum, day) => ___ + ___, _);\nconsole.log(`Total: ${total} km`);",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-many-shapes.mdx"),
      example: {
        files: {
          "main.js": js(
            "const scores = [42, 87, 65, 90, 13];",
            "const best = scores.reduce((top, s) => (s > top ? s : top), scores[0]);",
            "const high = scores.reduce((count, s) => (s >= 60 ? count + 1 : count), 0);",
            'const line = scores.reduce((text, s) => text + s + " ", "Scores: ");',
            "console.log(best, high);",
            "console.log(line);",
            "const nothing = [];",
            "console.log(nothing.reduce((sum, n) => sum + n, 0));",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "count-adults",
        type: "code",
        prompt:
          'Use `reduce` to count how many items of `tickets` are `"adult"`, and keep the count in `adults`. Start the count at `0`. Then print `Adult tickets: ` followed by the count.',
        mode: "console",
        starter: { "main.js": js(...TICKETS) },
        solution: { "main.js": adults(", 0") },
        wrongExample: { "main.js": adults("") },
        checks: [
          {
            type: "value",
            name: "adults",
            expected: 3,
            message: "adults should be the number of adult tickets, as a number.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "methodCall", name: "reduce" },
            message: "Count the tickets with reduce.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Adult tickets: 3",
            message: "The console should show the label and the count.",
          },
        ],
        hints: [
          "The accumulator is a count. It goes up by one for an adult ticket and stays the same otherwise.",
          'Return `count + 1` when the ticket is `"adult"` and `count` when it is not; the conditional operator does this in one line. Without the starting `0`, the first ticket becomes the starting count. See the section on many shapes and [accumulator](/reference/accumulator).',
          'const adults = tickets.reduce((count, t) => (t === "_____" ? count + 1 : _____), _);',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "reduce-predict",
        type: "predict",
        prompt:
          "Three `reduce` calls, three lines of output. For each one, find the starting value, then work through the items with a small table. Type what the program prints, then run it to check.",
        mode: "console",
        starter: { "main.js": LETTERS_PREDICT },
        solution: { "main.js": LETTERS_PREDICT },
        answer: "tsioh\n12\n18",
        wrongAnswer: "hoist\n12\n8",
        hints: [
          "In the first callback, look at the order: is the new letter added before or after the text so far?",
          'The starting value is the last argument: `""`, `1` and `10`. Each return value becomes the accumulator for the next item. See the section on one value from many and [reduce](/reference/array-reduce).',
          "t____\n__\n__",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "empty-basket",
        type: "fix",
        prompt:
          "`totalCost(prices)` should add up a list of prices, and an empty list should cost `0`. The first call prints `15`, but the second stops with `TypeError: Reduce of empty array with no initial value`. Fix `totalCost`.",
        mode: "console",
        starter: { "main.js": totalCost("") },
        solution: { "main.js": totalCost(", 0") },
        checks: [
          {
            type: "call",
            fn: "totalCost",
            args: [[]],
            expected: 0,
            message: "totalCost should give back 0 for an empty list of prices.",
          },
          {
            type: "call",
            fn: "totalCost",
            args: [[4, 9, 2]],
            expected: 15,
            message: "totalCost should still add up a list of prices.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "15\n0",
            message: "The console should show both totals.",
          },
        ],
        hints: [
          "With no items and no starting value, what could `reduce` possibly return?",
          "`reduce` takes a starting value after the callback. With one, an empty array simply returns it. See the section on many shapes and [reduce](/reference/array-reduce).",
          "return prices.reduce((sum, price) => sum + price, _);",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "warmest-day",
        type: "blanks",
        prompt:
          "Fill in the blanks so `reduce` finds the highest temperature in `temps`. The accumulator `best` should start as the first temperature, and be replaced by any temperature that beats it. The program should print `Warmest: 25`.",
        mode: "console",
        starter: { "main.js": warmest("{{cmp}}", "{{start}}") },
        solution: { "main.js": warmest(">", "temps[0]") },
        blanks: [
          { id: "cmp", answer: ">" },
          { id: "start", answer: "temps[0]" },
        ],
        wrongExample: { "main.js": warmest("<", "temps[0]") },
        checks: [
          {
            type: "value",
            name: "warmest",
            expected: 25,
            message: "warmest should be the highest of the temperatures.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Warmest: 25",
            message: "The console should show the warmest temperature with its label.",
          },
        ],
        hints: [
          "When should `t` take over from `best`: when it is bigger or smaller?",
          "Keep the best so far and return `t` only when it beats it. Starting from an item of the array means the answer is always one of the temperatures. See the section on many shapes and [reduce](/reference/array-reduce).",
          "(t _ best ? t : best), temps[_]",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "longest-word",
        type: "code",
        prompt:
          'Write `longestWord(words)`. It should use `reduce` to return the longest word in the array. When two words are equally long, keep the one that comes first. For an empty array it should return the empty string `""`.',
        mode: "console",
        starter: {
          "main.js": js(
            "function longestWord(words) {",
            "  // Use reduce here.",
            "}",
            ...LONGEST_TAIL,
          ),
        },
        solution: { "main.js": longest(">") },
        wrongExample: { "main.js": longest(">=") },
        checks: [
          {
            type: "call",
            fn: "longestWord",
            args: [["fig", "banana", "kiwi"]],
            expected: "banana",
            message: "longestWord should give back the longest word in the array.",
          },
          {
            type: "call",
            fn: "longestWord",
            args: [["cat", "dog", "ox"]],
            expected: "cat",
            message: "When two words are equally long, longestWord should keep the first one.",
          },
          {
            type: "call",
            fn: "longestWord",
            args: [[]],
            expected: "",
            message: "longestWord should give back an empty string for an empty array.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "methodCall", name: "reduce" },
            within: "longestWord",
            message: "Find the longest word with reduce inside longestWord.",
          },
        ],
        hints: [
          "The accumulator is the longest word so far. Which starting value also works as the answer for an empty array?",
          'Return the new word only when its `length` is strictly greater than the best so far; on a tie, keep `best`. A starting value of `""` has length 0, so any real word beats it. See the section on many shapes and [reduce](/reference/array-reduce).',
          'return words.reduce((best, word) => (word.length _ best.length ? ____ : ____), "");',
        ],
      },
    },
  ],
  quiz: [
    {
      id: "reduce-start",
      prompt: "In `nums.reduce((sum, n) => sum + n, 0)`, what is the `0`?",
      options: [
        {
          id: "a",
          text: "The starting value of the accumulator",
          explanation: "Right. sum is 0 when the callback runs for the first item.",
        },
        {
          id: "b",
          text: "The index to start from",
          explanation: "No. reduce always starts at the first item. The 0 is where sum starts.",
        },
        {
          id: "c",
          text: "The value returned for every item",
          explanation: "No. The callback decides what is returned for each item.",
        },
        {
          id: "d",
          text: "How many items to skip",
          explanation: "No. reduce does not skip items.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "reduce-sum",
      prompt: "What is `[2, 3, 4].reduce((a, n) => a + n, 0)`?",
      options: [
        {
          id: "a",
          text: "`9`",
          explanation: "Right. 0 + 2 is 2, then 5, then 9.",
        },
        {
          id: "b",
          text: "`[2, 5, 9]`",
          explanation: "No. reduce returns only the final accumulator, not each step.",
        },
        {
          id: "c",
          text: "`24`",
          explanation: "No. That would multiply. This callback adds.",
        },
        {
          id: "d",
          text: '`"0234"`',
          explanation: "No. All the values are numbers, so + adds them.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "reduce-return",
      prompt: "What happens to the value the callback returns?",
      options: [
        {
          id: "a",
          text: "It becomes the accumulator for the next item",
          explanation: "Right. After the last item, it is what reduce gives back.",
        },
        {
          id: "b",
          text: "It replaces the current item in the array",
          explanation: "No. reduce never changes the array.",
        },
        {
          id: "c",
          text: "It is pushed onto a new array",
          explanation: "No. That is closer to what map does.",
        },
        {
          id: "d",
          text: "It is thrown away",
          explanation: "No. The return value is the whole point: it carries the result forward.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "reduce-empty",
      prompt: "What happens on `[].reduce((a, b) => a + b)`?",
      options: [
        {
          id: "a",
          text: "It stops with a TypeError, because there is no starting value and no item",
          explanation: "Right. Give a starting value, such as 0, to make the empty case safe.",
        },
        {
          id: "b",
          text: "It gives `0`",
          explanation: "No. Only a starting value of 0 would give 0. Here there is none.",
        },
        {
          id: "c",
          text: "It gives `undefined`",
          explanation: "No. It does not get as far as returning anything.",
        },
        {
          id: "d",
          text: "It gives `[]`",
          explanation: "No. reduce never returns the array itself unless the callback does.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "reduce-string",
      prompt: 'What is `["a", "b", "c"].reduce((t, ch) => t + ch.toUpperCase(), "")`?',
      options: [
        {
          id: "a",
          text: '`"ABC"`',
          explanation: "Right. The text starts empty and gains one capital letter per item.",
        },
        {
          id: "b",
          text: '`"abc"`',
          explanation: "No. Each letter is turned to a capital before it is added.",
        },
        {
          id: "c",
          text: '`["A", "B", "C"]`',
          explanation: "No. The accumulator is a string, so the result is a string.",
        },
        {
          id: "d",
          text: '`"CBA"`',
          explanation: "No. Each letter is added after the text so far, so the order is kept.",
        },
      ],
      correct: ["a"],
    },
  ],
});
