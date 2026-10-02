import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "recursive-case",
  title: "Recursive case",
  definition:
    "The part of a recursive function that does a little of the work and calls the function again with an input closer to the [base case](/reference/base-case).",
  example: {
    files: {
      "main.js":
        "function sumTo(n) {\n  if (n === 1) {\n    return 1;\n  }\n  return n + sumTo(n - 1); // recursive case\n}\nconsole.log(sumTo(4));\n",
    },
    mode: "console",
  },
  mistakes: [
    "Forgetting to `return` the result of the recursive call, so the answer is lost and the function returns `undefined`.",
    "Calling the function with the same input again, which never gets closer to the base case.",
  ],
  lessons: ["functions/recursion"],
});
