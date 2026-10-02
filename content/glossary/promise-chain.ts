import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "promise-chain",
  title: "Promise chain",
  definition:
    "Several `.then`, `.catch` and `.finally` calls joined one after another. Each call returns a new promise. What a callback returns is passed to the next step; if it returns a promise, the chain waits for that promise and passes on its value. A rejection skips the remaining `.then` steps until it reaches a [`.catch`](/reference/promise-catch).",
  example: {
    files: {
      "main.js":
        'const wait = (ms, value) => new Promise((resolve) => setTimeout(() => resolve(value), ms));\n\nwait(100, 3)\n  .then((n) => n + 1)\n  .then((n) => wait(100, n * 10))\n  .then((n) => console.log("Finished with", n));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Forgetting `return` inside a `.then` with curly braces, so the next step receives `undefined`.",
    "Nesting `.then` inside `.then` instead of returning the inner promise and chaining on.",
  ],
  lessons: ["async/chaining-and-errors"],
});
