import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "nested-callbacks",
  title: "Nested callbacks",
  definition:
    "[Callbacks](/reference/callback) written inside other callbacks so that asynchronous steps happen one after another. Each step adds a level of indentation, so long sequences drift to the right and become hard to read and to handle errors in. [Promises](/reference/promise) and named step functions keep the code flat.",
  example: {
    files: {
      "main.js":
        'setTimeout(() => {\n  console.log("1: wash");\n  setTimeout(() => {\n    console.log("2: rinse");\n    setTimeout(() => {\n      console.log("3: dry");\n    }, 100);\n  }, 100);\n}, 100);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Calling the steps one after another instead of nesting them. Each one starts at once, so they finish in order of their delays, not in the order you wrote them.",
    "Forgetting to call the next step's callback, so the sequence stops halfway with no error.",
  ],
  lessons: ["async/timers-and-callbacks"],
});
