import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "brute-force",
  title: "Brute force",
  definition:
    "Solving a problem by trying every possibility, such as every pair of items with a [nested loop](/reference/nested-loop), and keeping what works. It is usually slow (often O(n²) or worse) but simple to trust, so it makes a good first version and a reference to test a faster one against.",
  example: {
    files: {
      "main.js":
        "// Is there a pair that adds up to the target? Try every pair.\nfunction hasPair(nums, target) {\n  for (let i = 0; i < nums.length; i++) {\n    for (let j = i + 1; j < nums.length; j++) {\n      if (nums[i] + nums[j] === target) return true;\n    }\n  }\n  return false;\n}\n\nconsole.log(hasPair([3, 8, 1, 5], 9));\nconsole.log(hasPair([3, 8, 1, 5], 20));\n",
    },
    mode: "console",
  },
  mistakes: [
    "Skipping the brute force and getting lost in a clever version you cannot check.",
    "Keeping the brute force for large inputs, where its quadratic work becomes far too slow.",
  ],
  lessons: ["algorithms/problem-solving-method"],
});
