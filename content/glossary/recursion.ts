import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "recursion",
  title: "Recursion",
  definition:
    "Solving a problem with a function that calls itself on a smaller version of the same problem. Every recursive function needs a [base case](/reference/base-case) that stops the calls and a [recursive case](/reference/recursive-case) that moves towards it.",
  example: {
    files: {
      "main.js":
        'function countdown(n) {\n  if (n === 0) {\n    console.log("Lift off!");\n    return;\n  }\n  console.log(n);\n  countdown(n - 1);\n}\ncountdown(3);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Leaving out the base case, so the calls never stop and the program ends with a stack overflow.",
    "Calling the function again with an input that is not smaller, such as `n + 1`, so the base case is never reached.",
  ],
  lessons: ["functions/recursion"],
});
