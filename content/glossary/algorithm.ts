import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "algorithm",
  title: "Algorithm",
  definition:
    "A precise list of steps that solves a problem for every valid input, not just one example. The same algorithm can be written in any language. Two algorithms for the same problem can differ a lot in how their work grows with the input ([Big-O notation](/reference/big-o-notation)).",
  example: {
    files: {
      "main.js":
        "// Find the largest number: keep the best so far, compare each item once.\nfunction largest(nums) {\n  let best = nums[0];\n  for (const n of nums) {\n    if (n > best) best = n;\n  }\n  return best;\n}\n\nconsole.log(largest([4, 17, 9]));\nconsole.log(largest([-5, -2, -9]));\n",
    },
    mode: "console",
  },
  mistakes: [
    "Writing steps that only work for the example in front of you, such as starting the largest value at 0, which fails when every number is negative.",
    "Starting to code before you can say the input, the output and the rule in your own words.",
  ],
  lessons: ["algorithms/problem-solving-method"],
});
