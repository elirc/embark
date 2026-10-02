import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "return-statement",
  title: "Return statement",
  definition:
    "A statement inside a function body made of the keyword `return` and a value. It ends the call at once and hands that value back, so the call is replaced by its [return value](/reference/return-value). A function that never reaches a `return` gives back `undefined`.",
  example: {
    files: {
      "main.js":
        "function double(n) {\n  return n * 2;\n}\n\nconst big = double(50);\nconsole.log(big);\nconsole.log(double(3) + 1);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Printing the result with `console.log` instead of returning it. The caller then receives `undefined`.",
    "Writing lines after a `return` and expecting them to run. The function has already ended.",
  ],
  lessons: ["functions/parameters-and-return"],
});
