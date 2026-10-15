import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "two-pointers",
  title: "Two-pointer technique",
  definition:
    "Walking through an array or string with two index variables (pointers) that move by a rule, instead of checking every pair with a nested loop. They can start at both ends and close in (pair sums in a sorted array, palindromes) or move in the same direction (a `read` and a `write` pointer for in-place filtering). Each step moves a pointer forward for good, so the work is O(n).",
  example: {
    files: {
      "main.js":
        "const sorted = [2, 5, 6, 9, 12];\nconst target = 14;\nlet left = 0;\nlet right = sorted.length - 1;\nwhile (left < right) {\n  const sum = sorted[left] + sorted[right];\n  if (sum === target) break;\n  if (sum < target) left++;\n  else right--;\n}\nconsole.log(sorted[left], sorted[right]);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Using the opposite-ends pair search on an unsorted array, where moving a pointer can skip the answer.",
    "Looping while `left <= right`, which lets both pointers land on the same item and pair it with itself.",
  ],
  lessons: ["algorithms/two-pointers-and-sliding-windows"],
});
