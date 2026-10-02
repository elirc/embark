import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "base-case",
  title: "Base case",
  definition:
    "The input a recursive function can answer straight away, without calling itself again. It is where the chain of calls stops, and it is usually the smallest input, such as `0`, `1` or a single digit.",
  example: {
    files: {
      "main.js":
        "function factorial(n) {\n  if (n === 1) {\n    return 1; // base case\n  }\n  return n * factorial(n - 1);\n}\nconsole.log(factorial(5));\n",
    },
    mode: "console",
  },
  mistakes: [
    "Putting the base case after the recursive call, so it is never checked in time.",
    "Choosing a base case the input can skip past, such as checking `n === 0` while counting down by 2 from an odd number.",
  ],
  lessons: ["functions/recursion"],
});
