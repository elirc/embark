import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "edge-case",
  title: "Edge case",
  definition:
    "An input at the limits of what a problem allows, where code most often breaks: an empty array or string, a single item, all items the same, negative numbers or zero, items already in order, or the answer at the very start or end. List them before you code and test each one.",
  example: {
    files: {
      "main.js":
        "function average(nums) {\n  if (nums.length === 0) return 0; // edge case: nothing to divide\n  let total = 0;\n  for (const n of nums) total += n;\n  return total / nums.length;\n}\n\nconsole.log(average([2, 4, 9]));\nconsole.log(average([7]));\nconsole.log(average([]));\n",
    },
    mode: "console",
  },
  mistakes: [
    "Testing only the example from the problem statement, which is almost never an edge case.",
    "Starting a running minimum or maximum at 0, which breaks when every value is above or below zero.",
  ],
  lessons: ["debugging-and-testing/first-tests", "algorithms/problem-solving-method"],
});
