import { defineLesson, mdx, text } from "@/lib/content/define";

const js = (name: string) => ({ "main.js": text(`code/${name}.js`) });

export default defineLesson({
  slug: "string-and-array-patterns",
  track: "algorithms",
  title: "String and array patterns",
  summary:
    "Recognise the small patterns inside most array and string problems: build results with push and join, make arrays with Array.from, swap and rotate in place, count with a frequency object, and answer range questions with prefix sums.",
  minutes: 25,
  access: "pro",
  concepts: ["arrays", "strings", "in-place", "frequency-count", "prefix-sums", "array-from"],
  glossary: ["array-from", "in-place", "frequency-count", "prefix-sum", "anagram"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-building-results.mdx"),
      example: { files: js("example-build"), mode: "console" },
    },
    {
      kind: "exercise",
      exercise: {
        id: "compress-runs",
        type: "code",
        prompt:
          'Write `compress(text)`, which replaces each run of the same letter with the letter and the length of the run: `"aaabcc"` becomes `"a3b1c2"`. Collect the pieces in an array and `join` them at the end. Check your edge cases: an empty string gives an empty string, and the last run must not be forgotten.',
        mode: "console",
        starter: js("compress-starter"),
        solution: js("compress-solution"),
        wrongExample: js("compress-wrong"),
        checks: [
          {
            type: "call",
            fn: "compress",
            args: ["aaabcc"],
            expected: "a3b1c2",
            message: "compress should write each letter followed by the length of its run.",
          },
          {
            type: "call",
            fn: "compress",
            args: ["zzzz"],
            expected: "z4",
            message: "A string of one repeated letter is a single run.",
          },
          {
            type: "call",
            fn: "compress",
            args: ["a"],
            expected: "a1",
            message: "A single letter is a run of length 1.",
          },
          {
            type: "call",
            fn: "compress",
            args: [""],
            expected: "",
            message: "An empty string has no runs, so compress should give back an empty string.",
          },
          {
            type: "call",
            fn: "compress",
            args: ["aabbbaa"],
            expected: "a2b3a2",
            message: "A letter that comes back later starts a new run.",
          },
        ],
        hints: [
          "Count the current run as you go. A run ends when the next character is different, or when there is no next character.",
          "`text[i + 1]` is `undefined` after the last character, so comparing with it also closes the last run. Push `${letter}${count}` and reset the count. See the section on building results and [Array.from](/reference/array-from).",
          "const parts = [];\nlet run = 0;\nfor (let i = 0; i < text.length; i++) {\n  run++;\n  if (text[i] !== text[i + _]) {\n    parts.push(`${text[i]}${___}`);\n    run = _;\n  }\n}\nreturn parts.join(__);",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-in-place.mdx"),
      example: { files: js("example-in-place"), mode: "console", visualize: true },
    },
    {
      kind: "exercise",
      exercise: {
        id: "swap-bug",
        type: "fix",
        prompt:
          "`reverseInPlace(list)` should reverse the array it is given, in place. Instead, the shelf comes out holding sage, ivy, ivy, sage: half the plants are lost. Find the bug in the swap and fix it. The original array must change.",
        mode: "console",
        starter: js("reverse-starter"),
        solution: js("reverse-solution"),
        wrongExample: js("reverse-wrong"),
        checks: [
          {
            type: "value",
            name: "shelf",
            expected: ["sage", "ivy", "moss", "fern"],
            message:
              "After the call, the shelf array itself should hold the plants in reverse order.",
          },
          {
            type: "call",
            fn: "reverseInPlace",
            args: [[1, 2, 3, 4, 5]],
            expected: [5, 4, 3, 2, 1],
            message: "With an odd number of items, the middle one stays put and the rest swap.",
          },
          {
            type: "call",
            fn: "reverseInPlace",
            args: [[]],
            expected: [],
            message: "An empty array should stay empty.",
          },
          {
            type: "call",
            fn: "reverseInPlace",
            args: [[9]],
            expected: [9],
            message: "A single item should stay as it is.",
          },
        ],
        hints: [
          "After `list[i] = list[j]`, what value is left in `list[i]` for the next line to copy?",
          "A swap needs both old values at once: keep one in a temporary variable, or swap with destructuring. See the section on in-place algorithms and [in-place](/reference/in-place).",
          "[list[i], list[j]] = [list[_], list[_]];",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-counting-and-totals.mdx"),
      example: { files: js("example-counting"), mode: "console" },
    },
    {
      kind: "exercise",
      exercise: {
        id: "spell-with-tiles",
        type: "code",
        prompt:
          'Write `canSpell(word, tiles)`, which gives back `true` when `word` can be spelled with the letters in `tiles`, each tile used at most once. `canSpell("tea", "eat")` is `true`, but `canSpell("tee", "eat")` is `false`, because there is only one `e` tile. Count the tiles first, then use them up.',
        mode: "console",
        starter: js("spell-starter"),
        solution: js("spell-solution"),
        wrongExample: js("spell-wrong"),
        checks: [
          {
            type: "call",
            fn: "canSpell",
            args: ["tea", "eat"],
            expected: true,
            message: "canSpell should be true when the tiles hold every letter of the word.",
          },
          {
            type: "call",
            fn: "canSpell",
            args: ["tee", "eat"],
            expected: false,
            message: "A letter needed twice needs two tiles: each tile can be used only once.",
          },
          {
            type: "call",
            fn: "canSpell",
            args: ["moon", "nomoo"],
            expected: true,
            message: "Repeated letters are fine when there are enough tiles for them.",
          },
          {
            type: "call",
            fn: "canSpell",
            args: ["", "abc"],
            expected: true,
            message: "The empty word needs no tiles, so it can always be spelled.",
          },
          {
            type: "call",
            fn: "canSpell",
            args: ["hi", ""],
            expected: false,
            message: "With no tiles, a word with letters cannot be spelled.",
          },
        ],
        hints: [
          "First count how many of each letter the tiles have. Then walk the word and take one tile for each letter.",
          "A frequency count is an object of letter to count: `counts[ch] = (counts[ch] ?? 0) + 1`. When a letter's count is missing or 0, the word cannot be spelled. See the section on counting and [frequency count](/reference/frequency-count).",
          "const counts = {};\nfor (const ch of tiles) {\n  counts[ch] = (counts[ch] ?? 0) + _;\n}\nfor (const ch of word) {\n  if (!counts[ch]) {\n    return _____;\n  }\n  counts[ch]--;\n}\nreturn ____;",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "range-of-rain",
        type: "blanks",
        prompt:
          "Complete the prefix sum. `buildPrefix` adds each number to the running total, and `rangeSum` gives the total from index `from` to index `to`, both included, with one subtraction. For the rainfall below, days 1 to 3 had 7 mm.",
        mode: "console",
        starter: js("prefix-blanks"),
        solution: js("prefix-solution"),
        blanks: [
          { id: "add", answer: "n" },
          { id: "end", answer: "to + 1" },
          { id: "start", answer: "from" },
        ],
        wrongExample: js("prefix-wrong"),
        checks: [
          {
            type: "call",
            fn: "buildPrefix",
            args: [[3, 0, 5, 2, 6]],
            expected: [0, 3, 3, 8, 10, 16],
            message: "buildPrefix should start at 0 and add each number to the running total.",
          },
          {
            type: "call",
            fn: "buildPrefix",
            args: [[]],
            expected: [0],
            message: "With no numbers, the prefix array holds only the starting 0.",
          },
          {
            type: "call",
            fn: "rangeSum",
            args: [[0, 3, 3, 8, 10, 16], 1, 3],
            expected: 7,
            message: "rangeSum should include both the day at `from` and the day at `to`.",
          },
          {
            type: "call",
            fn: "rangeSum",
            args: [[0, 3, 3, 8, 10, 16], 0, 4],
            expected: 16,
            message: "The range from the first day to the last should give the total of every day.",
          },
          {
            type: "call",
            fn: "rangeSum",
            args: [[0, 3, 3, 8, 10, 16], 2, 2],
            expected: 5,
            message: "A range of one day should give that day's rainfall.",
          },
        ],
        hints: [
          "The new running total is the last total plus the current number. For the range, think about which prefix holds everything up to and including `to`.",
          "`prefix[i]` is the total of the first `i` numbers, so the total up to and including index `to` is `prefix[to + 1]`. Subtract everything before `from`. See the section on counting and running totals and [prefix sum](/reference/prefix-sum).",
          "prefix.push(prefix[prefix.length - 1] + _);\nreturn prefix[__ + 1] - prefix[____];",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "patterns-output",
        type: "predict",
        prompt:
          "This program uses three patterns from the lesson: `Array.from`, a rotation with `%`, and a prefix sum. Type the four lines it prints, then run it to check.",
        mode: "console",
        starter: js("predict"),
        solution: js("predict"),
        answer: "0 3 6 9\n2\nThu Fri Mon Tue Wed\n0 4 5 8",
        wrongAnswer: "3 6 9 12\n2\nWed Thu Fri Mon Tue\n4 5 8",
        hints: [
          "Work line by line. `Array.from` passes each index from 0; `7 % 5` is the remainder after dividing.",
          "Rotating right by 2 brings the last two items to the front. The prefix array starts with 0, so it is one item longer than the input. See the sections on rotating and [prefix sum](/reference/prefix-sum).",
          "0 3 _ _\n_\nThu Fri ___ ___ ___\n0 4 _ _",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "array-from-result",
      prompt: "What does `Array.from({ length: 3 }, (_, i) => i * 2)` give back?",
      options: [
        {
          id: "a",
          text: "`[0, 2, 4]`",
          explanation: "Right. The function runs once per index, 0, 1 and 2, and keeps `i * 2`.",
        },
        {
          id: "b",
          text: "`[2, 4, 6]`",
          explanation: "No. Indexes start at 0, so the first item is `0 * 2`.",
        },
        {
          id: "c",
          text: "`[undefined, undefined, undefined]`",
          explanation:
            "No. The items of `{ length: 3 }` are undefined, but the function's return values replace them.",
        },
        {
          id: "d",
          text: "`[3, 3, 3]`",
          explanation: "No. The length sets how many items there are, not their values.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "meaning-of-in-place",
      prompt: "What does it mean to reverse an array in place?",
      options: [
        {
          id: "a",
          text: "Rearrange the items inside the original array instead of building a new one",
          explanation:
            "Right. Every variable that refers to the array sees the change, and no second array is needed.",
        },
        {
          id: "b",
          text: "Build a reversed copy and leave the original alone",
          explanation: "No. That is the opposite: a new array, with the original unchanged.",
        },
        {
          id: "c",
          text: "Reverse it without using a loop",
          explanation: "No. In place is about where the items end up, not about loops.",
        },
        {
          id: "d",
          text: "Print the items in reverse order",
          explanation: "No. Printing does not change the array at all.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "rotate-by-ten",
      prompt: "Rotating an array of 4 items right by 10 gives the same result as rotating it by:",
      options: [
        {
          id: "a",
          text: "2",
          explanation: "Right. Every 4 steps bring the items back home, and `10 % 4` is 2.",
        },
        {
          id: "b",
          text: "10",
          explanation:
            "No. Only the remainder after full turns matters, and a slice with 10 would run past the end.",
        },
        {
          id: "c",
          text: "6",
          explanation: "No. 6 is still more than one full turn of 4; take the remainder.",
        },
        {
          id: "d",
          text: "0",
          explanation: "No. That would be true for 8 or 12, which are multiples of 4.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "frequency-start",
      prompt: "Why does `counts[ch] = (counts[ch] ?? 0) + 1` need the `?? 0`?",
      options: [
        {
          id: "a",
          text: "A letter seen for the first time has no count yet, and `undefined + 1` is `NaN`",
          explanation: "Right. `?? 0` gives a missing key a starting count of zero.",
        },
        {
          id: "b",
          text: "To stop counting after the first letter",
          explanation: "No. `??` only supplies a value when the left side is missing.",
        },
        {
          id: "c",
          text: "To turn the letter into a number",
          explanation: "No. The letter stays the key; only the count is a number.",
        },
        {
          id: "d",
          text: "It is not needed; objects start every key at 0",
          explanation: "No. A key that was never set reads as `undefined`.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "prefix-range",
      prompt:
        "For `nums = [2, 3, 4]` the prefix array is `[0, 2, 5, 9]`. Which expression gives `nums[1] + nums[2]`?",
      options: [
        {
          id: "a",
          text: "`prefix[3] - prefix[1]`",
          explanation:
            "Right. 9 is the total of all three, minus 2 for the item before index 1: 7.",
        },
        {
          id: "b",
          text: "`prefix[2] - prefix[1]`",
          explanation: "No. That is 5 - 2 = 3, only `nums[1]`. The end index needs + 1.",
        },
        {
          id: "c",
          text: "`prefix[3] - prefix[2]`",
          explanation: "No. That is 9 - 5 = 4, only `nums[2]`.",
        },
        {
          id: "d",
          text: "`prefix[2] + prefix[3]`",
          explanation: "No. Prefix sums are subtracted to cut off the part before the range.",
        },
      ],
      correct: ["a"],
    },
  ],
});
