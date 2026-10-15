import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

/** A plain binary search; `condition` is the loop test (the fix exercise breaks it). */
const search = (name: string, condition: string, trace = false) => [
  `function ${name}(items, target) {`,
  "  let lo = 0;",
  "  let hi = items.length - 1;",
  `  while (${condition}) {`,
  "    const mid = Math.floor((lo + hi) / 2);",
  ...(trace ? ["    console.log(lo, mid, hi);"] : []),
  "    if (items[mid] === target) {",
  "      return mid;",
  "    } else if (items[mid] < target) {",
  "      lo = mid + 1;",
  "    } else {",
  "      hi = mid - 1;",
  "    }",
  "  }",
  "  return -1;",
  "}",
];

const TRACE = js(
  ...search("search", "lo <= hi", true),
  "",
  "console.log(search([3, 6, 9, 12, 15, 18, 21], 10));",
);

const FIX_USE = [
  "",
  "console.log(binarySearch([2, 4, 6, 8, 10], 6));",
  "console.log(binarySearch([2, 4, 6, 8, 10], 10));",
  "console.log(binarySearch([7], 7));",
];

const GUESS_USE = ["", "console.log(countGuesses(1, 100));"];

const FIRST_USE = ["", "console.log(firstIndex([1, 2, 2, 2, 3], 2));"];

const lastIndex = (record: string, move: string) =>
  js(
    "function lastIndex(items, target) {",
    "  let lo = 0;",
    "  let hi = items.length - 1;",
    "  let found = -1;",
    "  while (lo <= hi) {",
    "    const mid = Math.floor((lo + hi) / 2);",
    "    if (items[mid] === target) {",
    `      found = ${record};`,
    `      ${move};`,
    "    } else if (items[mid] < target) {",
    "      lo = mid + 1;",
    "    } else {",
    "      hi = mid - 1;",
    "    }",
    "  }",
    "  return found;",
    "}",
    "",
    "console.log(lastIndex([1, 2, 2, 2, 3], 2));",
  );

const LIST = [2, 4, 6, 8, 10];

export default defineLesson({
  slug: "binary-search",
  track: "algorithms",
  title: "Binary search",
  summary:
    "Find a value in a sorted array by halving the search each step: lo, mid and hi, the off-by-one traps, the sorted precondition, and variants that find the first or last copy.",
  minutes: 30,
  access: "pro",
  concepts: ["binary-search", "searching", "off-by-one", "loops", "logarithmic-time"],
  glossary: ["binary-search"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-halving-the-search.mdx"),
      example: {
        files: {
          "main.js": js(
            ...search("binarySearch", "lo <= hi"),
            "",
            "const sorted = [2, 5, 8, 12, 16, 23, 38, 56, 72, 91];",
            "console.log(binarySearch(sorted, 23));",
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "trace-the-bounds",
        type: "predict",
        prompt:
          "This search prints `lo`, `mid` and `hi` at the start of every step, then the result. The target, 10, is not in the array. Trace it by hand and type the four lines it prints. Then run it to check.",
        mode: "console",
        starter: { "main.js": TRACE },
        solution: { "main.js": TRACE },
        answer: "0 3 6\n0 1 2\n2 2 2\n-1",
        wrongAnswer: "0 3 6\n0 1 2\n-1",
        hints: [
          "Start with `lo = 0` and `hi = 6`. Which item is at `mid`, and is it bigger or smaller than 10?",
          "When `lo` and `hi` are equal, the loop still runs once more, because the condition is `lo <= hi`. It stops only when `lo` passes `hi`. See the section on halving the search and [binary search](/reference/binary-search).",
          "0 3 6\n0 1 2\n_ _ _\n-1",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "assemble-binary-search",
        type: "order",
        prompt:
          "Put the lines of `binarySearch` in order, with the right indentation, so the last line prints `4`, the index of 9. Indent a line with Tab and outdent it with Shift+Tab. One line is not needed.",
        mode: "console",
        lines: [
          "function binarySearch(items, target) {",
          "  let lo = 0;",
          "  let hi = items.length - 1;",
          "  while (lo <= hi) {",
          "    const mid = Math.floor((lo + hi) / 2);",
          "    if (items[mid] === target) {",
          "      return mid;",
          "    } else if (items[mid] < target) {",
          "      lo = mid + 1;",
          "    } else {",
          "      hi = mid - 1;",
          "    } // end if",
          "  } // end while",
          "  return -1;",
          "}",
          "console.log(binarySearch([1, 3, 5, 7, 9, 11], 9));",
          "  while (lo < hi) {",
        ],
        accepted: [
          [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
          [0, 2, 1, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
        ],
        checkIndent: true,
        wrongOrder: [0, 1, 2, 3, 4, 5, 6, 7, 10, 9, 8, 11, 12, 13, 14, 15],
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "4",
            message: "The program should print the index of 9 in the array.",
          },
        ],
        hints: [
          "Set up `lo` and `hi` first, then the loop. Inside the loop, `mid` comes before anything that uses it.",
          "When the middle item is too small, the target is to the right, so `lo` moves up; when it is too big, `hi` moves down. The loop keeps going while at least one candidate is left. See the section on halving the search and [binary search](/reference/binary-search).",
          "while (lo __ hi) {\n  const mid = ...;\n  if (items[mid] === target) {\n    return mid;\n  } else if (items[mid] < target) {\n    __ = mid + 1;\n  } else {\n    __ = mid - 1;\n  }\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "missed-the-last",
        type: "fix",
        prompt:
          "This binary search finds 6, but it misses 10, the last item, and it cannot even find 7 in `[7]`. Both problems come from one off-by-one mistake. Find it and fix it.",
        mode: "console",
        starter: { "main.js": js(...search("binarySearch", "lo < hi"), ...FIX_USE) },
        solution: { "main.js": js(...search("binarySearch", "lo <= hi"), ...FIX_USE) },
        checks: [
          {
            type: "call",
            fn: "binarySearch",
            args: [LIST, 6],
            expected: 2,
            message: "binarySearch should still find a value in the middle.",
          },
          {
            type: "call",
            fn: "binarySearch",
            args: [LIST, 10],
            expected: 4,
            message: "binarySearch should find the last item of the array.",
          },
          {
            type: "call",
            fn: "binarySearch",
            args: [[7], 7],
            expected: 0,
            message: "binarySearch should find the only item of a one-item array.",
          },
          {
            type: "call",
            fn: "binarySearch",
            args: [LIST, 5],
            expected: -1,
            message: "A value that is not in the array should still give -1.",
          },
          {
            type: "call",
            fn: "binarySearch",
            args: [[], 3],
            expected: -1,
            message: "Searching an empty array should give -1.",
          },
        ],
        hints: [
          "Trace `binarySearch([7], 7)`: what are `lo` and `hi` before the loop, and does the loop run at all?",
          "When `lo` and `hi` are equal, one candidate is still left and it must be checked. The loop condition has to allow that. See the section on traps and variants and [off-by-one error](/reference/off-by-one-error).",
          "while (lo __ hi) {",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "count-guesses",
        type: "code",
        prompt:
          "A guessing game: someone picks a whole number from 1 to `max`, and answers each guess with higher, lower or correct. Write `countGuesses(secret, max)`, which plays the game with binary search and returns how many guesses it takes, counting the correct one. Each guess is the middle of the numbers still possible, rounded down, so the first guess for `max` 100 is 50.",
        mode: "console",
        starter: {
          "main.js": js(
            "function countGuesses(secret, max) {",
            "  // your code here",
            "}",
            ...GUESS_USE,
          ),
        },
        solution: {
          "main.js": js(
            "function countGuesses(secret, max) {",
            "  let lo = 1;",
            "  let hi = max;",
            "  let guesses = 0;",
            "  while (lo <= hi) {",
            "    const guess = Math.floor((lo + hi) / 2);",
            "    guesses++;",
            "    if (guess === secret) {",
            "      return guesses;",
            "    } else if (guess < secret) {",
            "      lo = guess + 1;",
            "    } else {",
            "      hi = guess - 1;",
            "    }",
            "  }",
            "  return guesses;",
            "}",
            ...GUESS_USE,
          ),
        },
        wrongExample: {
          "main.js": js(
            "function countGuesses(secret, max) {",
            "  let lo = 1;",
            "  let hi = max;",
            "  let guesses = 0;",
            "  while (lo <= hi) {",
            "    const guess = Math.floor((lo + hi) / 2);",
            "    if (guess === secret) {",
            "      return guesses;",
            "    } else if (guess < secret) {",
            "      lo = guess + 1;",
            "    } else {",
            "      hi = guess - 1;",
            "    }",
            "    guesses++;",
            "  }",
            "  return guesses;",
            "}",
            ...GUESS_USE,
          ),
        },
        checks: [
          {
            type: "call",
            fn: "countGuesses",
            args: [50, 100],
            expected: 1,
            message: "When the first guess is right, that counts as one guess.",
          },
          {
            type: "call",
            fn: "countGuesses",
            args: [1, 100],
            expected: 6,
            message:
              "Finding 1 between 1 and 100 should count every halving guess, including the last.",
          },
          {
            type: "call",
            fn: "countGuesses",
            args: [100, 100],
            expected: 7,
            message: "Finding the largest number should work too.",
          },
          {
            type: "call",
            fn: "countGuesses",
            args: [777777, 1000000],
            expected: 17,
            message:
              "A secret between 1 and a million should be found in at most 20 guesses, with each guess rounded down.",
          },
        ],
        hints: [
          "This is binary search over the numbers `lo` to `hi` instead of over an array. What are `lo` and `hi` at the start?",
          "Start with `lo = 1` and `hi = max`. Count every guess before you compare it, so the correct guess is counted too. Then move `lo` or `hi` past the guess. See the section on halving the search and [binary search](/reference/binary-search).",
          "while (lo <= hi) {\n  const guess = Math.floor((lo + hi) / 2);\n  guesses++;\n  if (guess === secret) {\n    return _______;\n  } else if (guess < secret) {\n    lo = _____ + 1;\n  } else {\n    hi = _____ - 1;\n  }\n}",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/06-traps-and-variants.mdx"),
      example: {
        files: {
          "main.js": js(
            ...search("binarySearch", "lo <= hi"),
            "",
            "const scores = [42, 7, 93, 15, 61];",
            "console.log(binarySearch(scores, 15)); // -1, though 15 is there",
            "console.log(scores.includes(15));",
            "",
            "const sorted = scores.toSorted((a, b) => a - b);",
            "console.log(binarySearch(sorted, 15));",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "first-index",
        type: "code",
        prompt:
          "Write `firstIndex(items, target)`, which uses binary search on a sorted array to return the index of the **first** copy of `target`, or `-1` if it is not there. `firstIndex([1, 2, 2, 2, 3], 2)` is `1`. Do not use `indexOf` or `findIndex`.",
        mode: "console",
        starter: {
          "main.js": js(
            "function firstIndex(items, target) {",
            "  // your code here",
            "}",
            ...FIRST_USE,
          ),
        },
        solution: {
          "main.js": js(
            "function firstIndex(items, target) {",
            "  let lo = 0;",
            "  let hi = items.length - 1;",
            "  let found = -1;",
            "  while (lo <= hi) {",
            "    const mid = Math.floor((lo + hi) / 2);",
            "    if (items[mid] === target) {",
            "      found = mid;",
            "      hi = mid - 1;",
            "    } else if (items[mid] < target) {",
            "      lo = mid + 1;",
            "    } else {",
            "      hi = mid - 1;",
            "    }",
            "  }",
            "  return found;",
            "}",
            ...FIRST_USE,
          ),
        },
        wrongExample: {
          "main.js": js(...search("firstIndex", "lo <= hi"), ...FIRST_USE),
        },
        checks: [
          {
            type: "call",
            fn: "firstIndex",
            args: [[1, 2, 2, 2, 3], 2],
            expected: 1,
            message:
              "With several copies of the target, the index of the first copy should come back.",
          },
          {
            type: "call",
            fn: "firstIndex",
            args: [[4, 4, 4, 4], 4],
            expected: 0,
            message: "When every item is the target, the answer should be the very first index.",
          },
          {
            type: "call",
            fn: "firstIndex",
            args: [[1, 3, 5], 4],
            expected: -1,
            message: "A target that is not in the array should give -1.",
          },
          {
            type: "call",
            fn: "firstIndex",
            args: [[1, 2, 3], 3],
            expected: 2,
            message: "A single copy at the end should be found.",
          },
          {
            type: "structure",
            rule: "lacks",
            construct: { is: "methodCall", name: "indexOf" },
            message: "Find the index with binary search rather than indexOf.",
          },
          {
            type: "structure",
            rule: "lacks",
            construct: { is: "methodCall", name: "findIndex" },
            message: "Find the index with binary search rather than findIndex.",
          },
        ],
        hints: [
          "Start from the plain binary search. Only the case where `items[mid] === target` changes.",
          "When you find the target, remember `mid` in a variable and keep looking to the left by moving `hi` below `mid`. Return the remembered index after the loop, or -1 if nothing was found. See the section on traps and variants and [binary search](/reference/binary-search).",
          "let found = -1;\nwhile (lo <= hi) {\n  const mid = Math.floor((lo + hi) / 2);\n  if (items[mid] === target) {\n    found = ___;\n    hi = ___ - 1;\n  } else if ...\n}\nreturn found;",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "last-index",
        type: "blanks",
        prompt:
          "Now the mirror image. Fill in the blanks so `lastIndex(items, target)` returns the index of the **last** copy of `target` in a sorted array, or `-1`. The program should print `3`.",
        mode: "console",
        starter: { "main.js": lastIndex("{{record}}", "{{move}}") },
        solution: { "main.js": lastIndex("mid", "lo = mid + 1") },
        blanks: [
          { id: "record", answer: "mid" },
          { id: "move", answer: "lo = mid + 1" },
        ],
        wrongExample: { "main.js": lastIndex("mid", "hi = mid - 1") },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "3",
            message: "The program should print the index of the last 2.",
          },
          {
            type: "call",
            fn: "lastIndex",
            args: [[4, 4, 4, 4], 4],
            expected: 3,
            message: "When every item is the target, the answer should be the last index.",
          },
          {
            type: "call",
            fn: "lastIndex",
            args: [[1, 3, 5], 4],
            expected: -1,
            message: "A target that is not in the array should give -1.",
          },
        ],
        hints: [
          "After finding a copy, which side could still hold a later copy?",
          "Record where you found the target, then keep searching to the right by moving `lo` past `mid`. See the section on traps and variants and [binary search](/reference/binary-search).",
          "found = ___;\nlo = ___ + 1;",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "binary-search-precondition",
      prompt: "What must be true of an array before binary search gives correct answers?",
      options: [
        {
          id: "a",
          text: "It must be sorted, in the order the comparisons assume",
          explanation:
            "Right. Throwing away half the items is only safe when the order tells you where the target can be.",
        },
        {
          id: "b",
          text: "Its length must be a power of two",
          explanation: "No. `Math.floor` picks a middle for any length.",
        },
        {
          id: "c",
          text: "It must not contain repeated values",
          explanation: "No. Repeats are fine; the first and last index variants handle them.",
        },
        {
          id: "d",
          text: "It must contain only numbers",
          explanation: "No. Sorted strings work too, since `<` compares them.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "binary-search-steps",
      prompt: "At most how many comparisons does binary search need for 1,000,000 sorted items?",
      options: [
        {
          id: "a",
          text: "About 20",
          explanation: "Right. A million halves down to one item in about 20 steps.",
        },
        {
          id: "b",
          text: "About 1,000",
          explanation: "No. That is the square root; halving is much faster.",
        },
        {
          id: "c",
          text: "About 500,000",
          explanation: "No. That is checking half the items one by one.",
        },
        {
          id: "d",
          text: "Exactly 1",
          explanation: "No. Only when the target happens to be in the middle.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "binary-search-condition",
      prompt: "Why does the loop run while `lo <= hi` rather than `lo < hi`?",
      options: [
        {
          id: "a",
          text: "When `lo` equals `hi`, one candidate is still left and must be checked",
          explanation: "Right. With `<`, that last candidate is skipped.",
        },
        {
          id: "b",
          text: "So that the loop runs forever on a missing target",
          explanation: "No. The loop stops once `lo` passes `hi`.",
        },
        {
          id: "c",
          text: "Because `mid` could be negative",
          explanation: "No. `mid` lies between `lo` and `hi`, so it is never negative.",
        },
        {
          id: "d",
          text: "It makes no difference",
          explanation: "No. The fix exercise showed the last item being missed.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "binary-search-stuck",
      prompt: "What can happen if you write `lo = mid` instead of `lo = mid + 1`?",
      options: [
        {
          id: "a",
          text: "The loop can get stuck with `mid` equal to `lo`, and never end",
          explanation:
            "Right. When `lo` and `hi` are neighbours, `mid` rounds down to `lo` every time.",
        },
        {
          id: "b",
          text: "The search becomes faster",
          explanation: "No. The range shrinks by less, or not at all.",
        },
        {
          id: "c",
          text: "Nothing changes",
          explanation: "No. The range must shrink on every step for the loop to end.",
        },
        {
          id: "d",
          text: "It finds the last copy instead of any copy",
          explanation: "No. That needs a recorded answer and `lo = mid + 1` after a match.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "binary-search-first",
      prompt:
        "You are looking for the first copy of a target. What should happen when `items[mid] === target`?",
      options: [
        {
          id: "a",
          text: "Remember `mid`, then keep searching to the left with `hi = mid - 1`",
          explanation: "Right. An earlier copy can only be on the left.",
        },
        {
          id: "b",
          text: "Return `mid` straight away",
          explanation: "No. That may be any of the copies, not the first.",
        },
        {
          id: "c",
          text: "Keep searching to the right with `lo = mid + 1`",
          explanation: "No. That finds the last copy.",
        },
        {
          id: "d",
          text: "Walk left one index at a time until the value changes",
          explanation:
            "No. That works, but it can take as many steps as there are copies, losing the speed of halving.",
        },
      ],
      correct: ["a"],
    },
  ],
});
