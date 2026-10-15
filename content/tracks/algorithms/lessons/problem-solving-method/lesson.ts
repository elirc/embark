import { defineLesson, mdx, text } from "@/lib/content/define";

const js = (name: string) => ({ "main.js": text(`code/${name}.js`) });

export default defineLesson({
  slug: "problem-solving-method",
  track: "algorithms",
  title: "A problem-solving method",
  summary:
    "Solve unfamiliar problems with a repeatable method: restate the problem, write examples and edge cases, start with brute force, optimise by removing repeated work, then code and test.",
  minutes: 25,
  access: "pro",
  concepts: ["problem-solving", "algorithms", "edge-cases", "brute-force", "big-o-notation"],
  glossary: ["algorithm", "edge-case", "brute-force", "big-o-notation"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-the-method.mdx"),
      example: { files: js("example-restate"), mode: "console" },
    },
    {
      kind: "exercise",
      exercise: {
        id: "restate-the-shelf",
        type: "choice",
        prompt:
          'Here is a problem statement: *"Given the heights of books on a shelf, from left to right, report how many books are taller than every book to their left."* Before writing any code, pick the restatement that matches it exactly.',
        question: {
          id: "restate-the-shelf",
          prompt: "Which restatement is accurate?",
          options: [
            {
              id: "a",
              text: "Input: an array of heights. Output: a count. A book counts when it is taller than all the books before it, so the first book always counts.",
              explanation:
                "Right. It names the input, the output and the rule, and it answers the awkward question about the first book, which has nothing to its left.",
            },
            {
              id: "b",
              text: "Input: an array of heights. Output: the height of the tallest book.",
              explanation:
                "No. That is the largest value, not a count. The statement asks how many books pass a test.",
            },
            {
              id: "c",
              text: "Input: an array of heights. Output: a count of books that are taller than the book just before them.",
              explanation:
                "No. That compares each book with one neighbour only. A book must beat every book to its left, so in 5, 2, 4 the 4 does not count.",
            },
            {
              id: "d",
              text: "Input: an array of heights. Output: the positions of the books that are taller than every book to their left.",
              explanation:
                "No. The rule is right, but the statement asks how many books, which is a number, not a list of positions.",
            },
          ],
          correct: ["a"],
        },
        hints: [
          "Check three things in each option: the input, the output, and the rule for when a book counts.",
          "A restatement names the input, the output and every rule, including what happens at the edges. See the section on the method and [edge case](/reference/edge-case).",
          "The right option gives a count, compares with all earlier books, and says what happens to the first ____.",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-brute-force-to-fast.mdx"),
      example: { files: js("example-climb"), mode: "console" },
    },
    {
      kind: "exercise",
      exercise: {
        id: "count-peaks",
        type: "code",
        prompt:
          "Write `countPeaks(heights)`, which gives back how many items are **peaks**: strictly bigger than the item before *and* the item after. The first and last items are never peaks. Before you code, list the edge cases: an empty array, one item, all items equal, and a flat top such as `[1, 3, 3, 1]`, which has no peak.",
        mode: "console",
        starter: js("peaks-starter"),
        solution: js("peaks-solution"),
        wrongExample: js("peaks-wrong"),
        checks: [
          {
            type: "call",
            fn: "countPeaks",
            args: [[1, 3, 2, 5, 4]],
            expected: 2,
            message: "countPeaks should count every item that beats both of its neighbours.",
          },
          {
            type: "call",
            fn: "countPeaks",
            args: [[]],
            expected: 0,
            message: "An empty array has no peaks, so countPeaks should give back 0.",
          },
          {
            type: "call",
            fn: "countPeaks",
            args: [[7]],
            expected: 0,
            message: "A single item has no neighbours, so it is not a peak.",
          },
          {
            type: "call",
            fn: "countPeaks",
            args: [[4, 4, 4, 4]],
            expected: 0,
            message: "When all items are equal, none of them is bigger than its neighbours.",
          },
          {
            type: "call",
            fn: "countPeaks",
            args: [[1, 3, 3, 1]],
            expected: 0,
            message:
              "A flat top is not a peak: an item must be strictly bigger than both neighbours.",
          },
          {
            type: "call",
            fn: "countPeaks",
            args: [[9, 1, 2, 1, 9]],
            expected: 1,
            message: "The first and last items should never count, even when they are the largest.",
          },
        ],
        hints: [
          "Loop over the items that have two neighbours: from the second item to the one before the last.",
          "For index `i`, the neighbours are at `i - 1` and `i + 1`. Strictly bigger means `>`, not `>=`. See the section on examples and edge cases and [edge case](/reference/edge-case).",
          "let peaks = 0;\nfor (let i = 1; i < heights.length - _; i++) {\n  if (heights[i] > heights[i - 1] && heights[i] _ heights[i + 1]) {\n    peaks++;\n  }\n}\nreturn peaks;",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "how-work-grows",
        type: "predict",
        prompt:
          "This function counts how many comparisons a brute force makes when it checks every pair of `n` items once. Choose what the program prints, then run it. Notice what happens to the count when `n` doubles.",
        mode: "console",
        starter: js("pairs-count"),
        solution: js("pairs-count"),
        answer: "6\n28",
        answerMode: "choose",
        options: ["6\n28", "16\n64", "6\n12", "4\n8"],
        wrongAnswer: "6\n12",
        hints: [
          "Write out the pairs for 4 items: (0,1), (0,2), and so on. The inner loop starts at `i + 1`.",
          "Each pair is counted once, so for `n` items there are `n × (n - 1) / 2` comparisons. That is quadratic growth. See the section on brute force and [Big-O notation](/reference/big-o-notation).",
          "For 4 items: 3 + 2 + 1 = _. For 8 items: 7 + 6 + 5 + 4 + 3 + 2 + 1 = __.",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "longest-flat",
        type: "blanks",
        prompt:
          "`longestFlat(readings)` gives back the length of the longest run of equal readings in a row, in one pass, the way `longestClimb` does. Fill in the blanks: which reading to compare with, how the run grows, and which of `best` and `run` to keep.",
        mode: "console",
        starter: js("flat-blanks"),
        solution: js("flat-solution"),
        blanks: [
          { id: "previous", answer: "i - 1" },
          { id: "grow", answer: "run + 1" },
          { id: "keep", answer: "max" },
        ],
        wrongExample: js("flat-wrong"),
        checks: [
          {
            type: "call",
            fn: "longestFlat",
            args: [[4, 4, 9, 9, 9, 2]],
            expected: 3,
            message: "longestFlat should find the longest run of equal readings in a row.",
          },
          {
            type: "call",
            fn: "longestFlat",
            args: [[1, 2, 3]],
            expected: 1,
            message: "When no two readings in a row are equal, every run has length 1.",
          },
          {
            type: "call",
            fn: "longestFlat",
            args: [[5, 5, 5, 5]],
            expected: 4,
            message: "When all readings are equal, the run covers the whole array.",
          },
          {
            type: "call",
            fn: "longestFlat",
            args: [[2, 2, 7, 3, 3, 3, 3]],
            expected: 4,
            message: "A run at the very end of the array should count too.",
          },
        ],
        hints: [
          "Each reading is compared with the one just before it.",
          "`run` is the length of the run ending at `i`: it grows by one or starts again at 1. `best` keeps the larger of itself and `run`. Compare the one-pass `longestClimb` in the section on brute force and optimising, and see [algorithm](/reference/algorithm).",
          "run = readings[i] === readings[i - _] ? ___ + 1 : 1;\nbest = Math.___(best, run);",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "coldest-day",
        type: "fix",
        prompt:
          "`coldest(temps)` should give back the lowest temperature in the list, or `null` for an empty list. It works for the first example but prints `0` for the second and third. Test it against the edge cases in your head, find why, and fix it.",
        mode: "console",
        starter: js("coldest-starter"),
        solution: js("coldest-solution"),
        wrongExample: js("coldest-wrong"),
        checks: [
          {
            type: "call",
            fn: "coldest",
            args: [[-3, 2, -8, 5]],
            expected: -8,
            message: "coldest should still find the lowest of a mixed list.",
          },
          {
            type: "call",
            fn: "coldest",
            args: [[14, 9, 11]],
            expected: 9,
            message:
              "When every temperature is above zero, coldest should give back the lowest one.",
          },
          {
            type: "call",
            fn: "coldest",
            args: [[12]],
            expected: 12,
            message: "With a single temperature, that temperature is the coldest.",
          },
          {
            type: "call",
            fn: "coldest",
            args: [[]],
            expected: null,
            message: "An empty list has no coldest temperature, so coldest should give back null.",
          },
        ],
        hints: [
          "What is `lowest` before the loop starts, and can any temperature in `[14, 9, 11]` beat it?",
          "Start the search from a real item of the list, such as the first one, and deal with the empty list before the loop. See the section on examples and [edge case](/reference/edge-case).",
          "if (temps.length === 0) return ____;\nlet lowest = temps[_];",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "max-pair-sum",
        type: "code",
        prompt:
          "Write `maxPairSum(nums)`: the largest sum of two items at different positions, or `null` when there are fewer than two items. The brute force tries every pair. Do better: walk the array once and keep the two largest numbers seen so far. Make sure negative numbers and repeated numbers work.",
        mode: "console",
        starter: js("pair-starter"),
        solution: js("pair-solution"),
        wrongExample: js("pair-wrong"),
        checks: [
          {
            type: "call",
            fn: "maxPairSum",
            args: [[5, 1, 9, 3]],
            expected: 14,
            message: "maxPairSum should add the two largest numbers.",
          },
          {
            type: "call",
            fn: "maxPairSum",
            args: [[3, 3, 3]],
            expected: 6,
            message: "Equal numbers at different positions make a pair, so repeats should count.",
          },
          {
            type: "call",
            fn: "maxPairSum",
            args: [[-4, -1, -7]],
            expected: -5,
            message:
              "When every number is negative, the answer is still the sum of the two largest.",
          },
          {
            type: "call",
            fn: "maxPairSum",
            args: [[2, 8]],
            expected: 10,
            message: "Two items make exactly one pair.",
          },
          {
            type: "call",
            fn: "maxPairSum",
            args: [[7]],
            expected: null,
            message: "One item cannot make a pair, so maxPairSum should give back null.",
          },
          {
            type: "call",
            fn: "maxPairSum",
            args: [[]],
            expected: null,
            message: "An empty array cannot make a pair, so maxPairSum should give back null.",
          },
        ],
        hints: [
          "Keep two variables, `first` and `second`. A new number can beat `first`, beat only `second`, or neither.",
          "Start both at `-Infinity`, not 0, so negative numbers can replace them. When a number beats `first`, the old `first` moves down to `second`. See the section on optimising and [brute force](/reference/brute-force).",
          "if (nums.length < 2) return null;\nlet first = -Infinity;\nlet second = -Infinity;\nfor (const n of nums) {\n  if (n > first) {\n    second = _____;\n    first = n;\n  } else if (n > ______) {\n    second = n;\n  }\n}\nreturn first + second;",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "what-is-an-algorithm",
      prompt: "What makes a list of steps an algorithm?",
      options: [
        {
          id: "a",
          text: "It solves the problem for every valid input, not only one example",
          explanation:
            "Right. An algorithm is precise and general: any valid input gets a correct answer.",
        },
        {
          id: "b",
          text: "It uses at least one loop",
          explanation:
            "No. Many algorithms loop, but a few steps without a loop can be an algorithm too.",
        },
        {
          id: "c",
          text: "It runs in O(n) time",
          explanation: "No. A slow algorithm is still an algorithm; speed is a separate question.",
        },
        {
          id: "d",
          text: "It is written in JavaScript",
          explanation:
            "No. An algorithm is the idea. You can write it in any language, or on paper.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "why-restate",
      prompt: "Why restate a problem in your own words before coding?",
      options: [
        {
          id: "a",
          text: "To decide the input, the output and the awkward cases before they surprise you",
          explanation:
            "Right. Each question you answer up front is a decision you would otherwise make by accident in the code.",
        },
        {
          id: "b",
          text: "Because the computer reads the comment",
          explanation:
            "No. Comments are ignored when the program runs; the restatement is for you.",
        },
        {
          id: "c",
          text: "To make the program run faster",
          explanation: "No. A restatement changes your understanding, not the speed of the code.",
        },
        {
          id: "d",
          text: "It is only useful for very long problems",
          explanation:
            "No. Short statements hide questions too, such as whether an equal day ends a climb.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "pick-the-edge-case",
      prompt: "For `average(nums)`, which input is an edge case worth testing first?",
      options: [
        {
          id: "a",
          text: "`[]`",
          explanation:
            "Right. Dividing by a length of 0 is where an average breaks, so decide what it should give back.",
        },
        {
          id: "b",
          text: "`[2, 4, 6]`",
          explanation: "No. That is an ordinary case; test it too, but it is not at the limits.",
        },
        {
          id: "c",
          text: "`[10, 20]`",
          explanation: "No. Two ordinary numbers are a normal example, not an edge case.",
        },
        {
          id: "d",
          text: "`[3, 5, 7, 9]`",
          explanation: "No. A longer list of ordinary numbers is still an ordinary case.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "why-brute-force",
      prompt: "Why write a brute force solution before optimising?",
      options: [
        {
          id: "a",
          text: "It is simple enough to trust, and the faster version can be tested against it",
          explanation:
            "Right. A correct slow answer gives you expected values and shows which work repeats.",
        },
        {
          id: "b",
          text: "Because brute force is always fast enough",
          explanation:
            "No. Brute force is often quadratic or worse, which is too slow for large inputs.",
        },
        {
          id: "c",
          text: "Because the optimised version cannot be written without nested loops",
          explanation: "No. Optimising usually removes nested loops.",
        },
        {
          id: "d",
          text: "So that you never need examples",
          explanation: "No. You still need examples to check both versions.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "doubling-quadratic",
      prompt: "An O(n²) function takes 1 second for 1,000 items. About how long for 2,000 items?",
      options: [
        {
          id: "a",
          text: "About 4 seconds",
          explanation:
            "Right. Quadratic work grows with the square: twice the input, four times the work.",
        },
        {
          id: "b",
          text: "About 2 seconds",
          explanation: "No. That is linear growth, O(n).",
        },
        {
          id: "c",
          text: "About 1 second",
          explanation: "No. The work depends on the input size, so more items take longer.",
        },
        {
          id: "d",
          text: "About 1,000 seconds",
          explanation:
            "No. Squaring 2 gives 4, so the time grows by about four times, not a thousand.",
        },
      ],
      correct: ["a"],
    },
  ],
});
