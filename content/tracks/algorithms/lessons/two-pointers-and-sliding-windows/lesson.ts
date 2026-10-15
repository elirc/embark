import { defineLesson, mdx, text } from "@/lib/content/define";

const js = (name: string) => ({ "main.js": text(`code/${name}.js`) });
const metered = (name: string) => ({
  "main.js": text(`code/${name}.js`),
  "meter.js": text("code/meter.js"),
});

export default defineLesson({
  slug: "two-pointers-and-sliding-windows",
  track: "algorithms",
  title: "Two pointers and sliding windows",
  summary:
    "Replace nested loops with pointers that move by a rule: pair sums in sorted arrays, palindromes, in-place filtering with read and write pointers, and fixed or growing windows over arrays and strings.",
  minutes: 30,
  access: "pro",
  concepts: ["two-pointers", "sliding-window", "in-place", "palindromes", "big-o"],
  glossary: ["two-pointers", "palindrome", "sliding-window"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-two-pointers.mdx"),
      example: { files: js("example-pair"), mode: "console", visualize: true },
    },
    {
      kind: "exercise",
      exercise: {
        id: "trace-the-pointers",
        type: "predict",
        prompt:
          "The loop searches `[2, 4, 5, 8, 11]` for two numbers that add up to 12, and prints `left`, `right` and their sum at every step. Type every line it prints, then run it to check.",
        mode: "console",
        starter: js("predict"),
        solution: js("predict"),
        answer: "0 4 13\n0 3 10\n1 3 12",
        wrongAnswer: "0 4 13\n1 4 15\n1 3 12",
        hints: [
          "Start with `left` at index 0 and `right` at index 4. Print first, then decide which pointer moves.",
          "A sum that is too big moves `right` down one; a sum that is too small moves `left` up one. See the section on two pointers and [two-pointer technique](/reference/two-pointers).",
          "0 4 13\n0 _ 10\n_ 3 12",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "palindrome-pointers",
        type: "code",
        prompt:
          'Write `isPalindrome(text)` with two pointers. Ignore capitals and spaces, so `"Never odd or even"` is a palindrome. Compare characters from both ends and stop at the first mismatch. Do not build a reversed copy of the text. An empty string and a single letter count as palindromes.',
        mode: "console",
        starter: js("palindrome-starter"),
        solution: js("palindrome-solution"),
        wrongExample: js("palindrome-wrong"),
        checks: [
          {
            type: "call",
            fn: "isPalindrome",
            args: ["level"],
            expected: true,
            message: "A word that reads the same from both ends is a palindrome.",
          },
          {
            type: "call",
            fn: "isPalindrome",
            args: ["hoist"],
            expected: false,
            message: "A word whose ends do not match is not a palindrome.",
          },
          {
            type: "call",
            fn: "isPalindrome",
            args: ["Never odd or even"],
            expected: true,
            message: "Capitals and spaces should be ignored when comparing.",
          },
          {
            type: "call",
            fn: "isPalindrome",
            args: [""],
            expected: true,
            message: "An empty string reads the same from both ends, so it is a palindrome.",
          },
          {
            type: "call",
            fn: "isPalindrome",
            args: ["a"],
            expected: true,
            message: "A single letter is a palindrome.",
          },
          {
            type: "call",
            fn: "isPalindrome",
            args: ["racecars"],
            expected: false,
            message: "Every pair of characters must match, not only the middle ones.",
          },
          {
            type: "structure",
            rule: "lacks",
            construct: { is: "methodCall", name: "reverse" },
            message:
              "Compare characters with two pointers instead of reversing a copy of the text.",
          },
        ],
        hints: [
          "Tidy the text first: small letters, no spaces. Then put one index at each end.",
          'Loop while `left < right`. A mismatch means `false`; otherwise move both pointers inwards. `toLowerCase()` and `replaceAll(" ", "")` tidy the text. See the section on two pointers and [palindrome](/reference/palindrome).',
          'const clean = text.toLowerCase().replaceAll(" ", "");\nlet left = 0;\nlet right = clean.length - _;\nwhile (left < right) {\n  if (clean[left] !== clean[_____]) {\n    return false;\n  }\n  left++;\n  right__;\n}\nreturn ____;',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "sorted-pair",
        type: "code",
        prompt:
          "Write `findPair(sorted, target)` with two pointers. It gives back `[smaller, larger]` for two numbers at different positions that add up to `target`, or `null` when there is none. The speed test at the bottom counts how many items your function reads from a sorted list of 200 numbers. Checking every pair reads tens of thousands; two pointers read a few hundred.",
        mode: "console",
        starter: metered("pair-starter"),
        solution: metered("pair-solution"),
        wrongExample: metered("pair-wrong"),
        checks: [
          {
            type: "call",
            fn: "findPair",
            args: [[1, 3, 4, 6, 9, 11], 13],
            expected: [4, 9],
            message:
              "findPair should give back the two numbers that add up to the target, smaller first.",
          },
          {
            type: "call",
            fn: "findPair",
            args: [[-3, 0, 2, 7], -1],
            expected: [-3, 2],
            message: "Negative numbers and negative targets should work too.",
          },
          {
            type: "call",
            fn: "findPair",
            args: [[3, 3, 8], 6],
            expected: [3, 3],
            message: "Two equal numbers at different positions make a valid pair.",
          },
          {
            type: "call",
            fn: "findPair",
            args: [[1, 2, 4], 10],
            expected: null,
            message: "When no pair adds up to the target, findPair should give back null.",
          },
          {
            type: "call",
            fn: "findPair",
            args: [[5], 10],
            expected: null,
            message: "A single number cannot pair with itself, so the answer is null.",
          },
          {
            type: "call",
            fn: "findPair",
            args: [[], 5],
            expected: null,
            message: "An empty array has no pairs, so the answer is null.",
          },
          {
            type: "value",
            name: "fastEnough",
            expected: true,
            message:
              "On 200 sorted numbers, findPair should read at most 1,000 items, about one or two per step, not one for every pair. The console shows the count.",
          },
        ],
        hints: [
          "Start `left` at 0 and `right` at the last index, and loop while `left < right`.",
          "Compare the sum with the target: equal means found, too small moves `left` up, too big moves `right` down. See the section on two pointers and [two-pointer technique](/reference/two-pointers).",
          "let left = 0;\nlet right = sorted.length - 1;\nwhile (left < right) {\n  const sum = sorted[left] + sorted[right];\n  if (sum === target) {\n    return [sorted[____], sorted[_____]];\n  }\n  if (sum < target) {\n    ____++;\n  } else {\n    _____--;\n  }\n}\nreturn null;",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-read-and-write.mdx"),
      example: { files: js("example-evens"), mode: "console", visualize: true },
    },
    {
      kind: "exercise",
      exercise: {
        id: "remove-repeats",
        type: "fix",
        prompt:
          "`removeDuplicates(sorted)` should remove repeated numbers in place and give back how many are left. For the scores it prints `3` and `[4, 5, 9]`: the first score, 2, is lost. Fix the read and write pointers so every distinct number is kept.",
        mode: "console",
        starter: js("dedupe-starter"),
        solution: js("dedupe-solution"),
        wrongExample: js("dedupe-wrong"),
        checks: [
          {
            type: "value",
            name: "count",
            expected: 4,
            message: "count should be the number of distinct scores.",
          },
          {
            type: "value",
            name: "scores",
            expected: [2, 4, 5, 9],
            message:
              "After the call, the scores array itself should hold each distinct score once, in order, and nothing after them.",
          },
          {
            type: "call",
            fn: "removeDuplicates",
            args: [[1, 2, 3]],
            expected: 3,
            message: "With no repeats, every number should be kept.",
          },
          {
            type: "call",
            fn: "removeDuplicates",
            args: [[5, 5, 5]],
            expected: 1,
            message: "When all numbers are the same, one copy should be left.",
          },
          {
            type: "call",
            fn: "removeDuplicates",
            args: [[4]],
            expected: 1,
            message: "A single number should be kept.",
          },
          {
            type: "call",
            fn: "removeDuplicates",
            args: [[]],
            expected: 0,
            message: "An empty array has nothing to keep, so the count is 0.",
          },
        ],
        hints: [
          "The first number is always kept. Where does `write` point after keeping it?",
          "`write` is the number of items kept so far, and `sorted[write - 1]` is the last one kept. Since `sorted[0]` is kept before the loop starts, the count starts at 1. See the section on read and write pointers and [in-place](/reference/in-place).",
          "let write = _;",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-sliding-windows.mdx"),
      example: { files: js("example-window"), mode: "console", visualize: true },
    },
    {
      kind: "exercise",
      exercise: {
        id: "best-window",
        type: "code",
        prompt:
          "Write `maxWindowSum(nums, k)`: the largest sum of `k` numbers in a row, or `null` when there are fewer than `k` numbers. Use a sliding window: add up the first `k` numbers once, then for each step add the number that enters and subtract the one that leaves. The speed test uses windows of 100 numbers, so adding every window from scratch reads far too many items.",
        mode: "console",
        starter: metered("window-starter"),
        solution: metered("window-solution"),
        wrongExample: metered("window-wrong"),
        checks: [
          {
            type: "call",
            fn: "maxWindowSum",
            args: [[2, 1, 5, 1, 3, 2], 3],
            expected: 9,
            message: "maxWindowSum should find the largest sum of k numbers in a row.",
          },
          {
            type: "call",
            fn: "maxWindowSum",
            args: [[1, 2, 3], 3],
            expected: 6,
            message: "When k equals the length, the only window is the whole array.",
          },
          {
            type: "call",
            fn: "maxWindowSum",
            args: [[4, -1, 2], 1],
            expected: 4,
            message: "A window of 1 is a single number, so the answer is the largest number.",
          },
          {
            type: "call",
            fn: "maxWindowSum",
            args: [[-5, -2, -9, -1], 2],
            expected: -7,
            message: "When every sum is negative, the answer is the least negative one, not 0.",
          },
          {
            type: "call",
            fn: "maxWindowSum",
            args: [[5, 1], 3],
            expected: null,
            message: "With fewer than k numbers there is no window, so the answer is null.",
          },
          {
            type: "call",
            fn: "maxWindowSum",
            args: [[], 1],
            expected: null,
            message: "An empty array has no window, so the answer is null.",
          },
          {
            type: "value",
            name: "fastEnough",
            expected: true,
            message:
              "With 200 numbers and windows of 100, maxWindowSum should read at most 1,000 items: each number should enter and leave the window once. The console shows the count.",
          },
        ],
        hints: [
          "Get the sum of the first window with a loop. Keep it as both `sum` and `best`.",
          "When the window's right edge moves to index `right`, the number at `right` enters and the number at `right - k` leaves. See the section on sliding windows and [sliding window](/reference/sliding-window).",
          "if (nums.length < k) {\n  return null;\n}\nlet sum = 0;\nfor (let i = 0; i < k; i++) {\n  sum += nums[i];\n}\nlet best = sum;\nfor (let right = k; right < nums.length; right++) {\n  sum += nums[right] - nums[right - _];\n  best = Math.max(____, sum);\n}\nreturn best;",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "why-sorted",
      prompt: "Why does the two-pointer pair search need a sorted array?",
      options: [
        {
          id: "a",
          text: "Sorting is what tells you which pointer to move when the sum is too small or too big",
          explanation:
            "Right. Moving `left` only makes the sum bigger because every number to its right is bigger. Without order that promise is gone.",
        },
        {
          id: "b",
          text: "Because the loop cannot read an unsorted array",
          explanation: "No. The loop can read any array; it just may skip the answer.",
        },
        {
          id: "c",
          text: "Because sorted arrays have no repeated numbers",
          explanation: "No. Sorted arrays can hold repeats, and the method handles them.",
        },
        {
          id: "d",
          text: "It does not; any order works",
          explanation:
            "No. In `[9, 1, 4]` with target 5, moving a pointer by the rule can skip the pair 1 and 4.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "pointer-cost",
      prompt: "How many steps can the two-pointer pair search take on an array of n items?",
      options: [
        {
          id: "a",
          text: "At most about n, because every step rules out one number for good",
          explanation: "Right. That makes it O(n).",
        },
        {
          id: "b",
          text: "About n × n, like checking every pair",
          explanation: "No. That is the brute force the pointers replace.",
        },
        {
          id: "c",
          text: "Always exactly 1",
          explanation: "No. It stops early only when the first pair already matches.",
        },
        {
          id: "d",
          text: "About n × k, where k is the target",
          explanation:
            "No. The size of the target does not change how many steps the pointers take.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "write-pointer",
      prompt:
        "In an in-place filter with `read` and `write` pointers, what does `write` hold after the loop?",
      options: [
        {
          id: "a",
          text: "How many items were kept",
          explanation:
            "Right. It moved once per kept item, so it is also the length to cut the array to.",
        },
        {
          id: "b",
          text: "The length of the original array",
          explanation: "No. That is where `read` ends up; `write` only moves for kept items.",
        },
        {
          id: "c",
          text: "The index of the last item read",
          explanation: "No. `read` visited every item; `write` counts the kept ones.",
        },
        {
          id: "d",
          text: "A copy of the filtered array",
          explanation:
            "No. `write` is a number; the kept items are at the front of the same array.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "slide-update",
      prompt:
        "A window of 3 over `[4, 2, 7, 1]` has sum 13 for `[4, 2, 7]`. What is the sum after it slides one step to the right?",
      options: [
        {
          id: "a",
          text: "`10`: add 1, subtract 4",
          explanation:
            "Right. 13 + 1 - 4 = 10, the sum of 2, 7 and 1, without adding all three again.",
        },
        {
          id: "b",
          text: "`14`: add 1",
          explanation: "No. The 4 has left the window, so it must be subtracted.",
        },
        {
          id: "c",
          text: "`9`: subtract 4",
          explanation: "No. The 1 has entered the window, so it must be added.",
        },
        {
          id: "d",
          text: "`12`: add 1, subtract 2",
          explanation: "No. The number that leaves is the first one in the window, 4.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "growing-window",
      prompt:
        "In the longest-stretch-without-repeats window, what happens when the next character is already in the window?",
      options: [
        {
          id: "a",
          text: "`left` moves forward, removing characters, until the repeat is gone",
          explanation: "Right. The window shrinks from the left until the rule holds again.",
        },
        {
          id: "b",
          text: "Both pointers go back to the start",
          explanation:
            "No. Starting again would make it a brute force; pointers only move forward.",
        },
        {
          id: "c",
          text: "`right` moves back one step",
          explanation: "No. `right` only grows the window; shrinking happens at the left.",
        },
        {
          id: "d",
          text: "The function stops and gives back the current length",
          explanation: "No. A longer stretch may still come later, as `cbda` does in the example.",
        },
      ],
      correct: ["a"],
    },
  ],
});
