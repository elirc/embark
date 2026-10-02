import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "throw-statement",
  title: "throw statement",
  definition:
    '`throw new Error("message")` stops the current function and raises an [error](/reference/error) with that message. In ordinary code the error stops the program unless something catches it. Inside a `.then` callback, a thrown error rejects the promise that `.then` returns, so the next [`.catch`](/reference/promise-catch) receives it.',
  example: {
    files: {
      "main.js":
        'Promise.resolve(-5)\n  .then((amount) => {\n    if (amount < 0) {\n      throw new Error("The amount cannot be negative");\n    }\n    return amount;\n  })\n  .catch((error) => console.log("Caught:", error.message));\n',
    },
    mode: "console",
  },
  mistakes: [
    'Throwing a plain string, as in `throw "oops"`. Throw `new Error(...)` so the error has a name, a message and a line number.',
    "Writing code after `throw` in the same block and expecting it to run. It never does.",
  ],
  lessons: ["async/chaining-and-errors", "modern-javascript/error-types"],
});
