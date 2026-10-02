import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "unhandled-rejection",
  title: "Unhandled rejection",
  definition:
    'A [promise](/reference/promise) that was rejected with nothing to handle the error: no [`.catch`](/reference/promise-catch) on its chain. Hoist explains it as "A promise failed and nothing caught it", and browser consoles show `Uncaught (in promise)` before the error. Fix it by ending every chain with `.catch`, or by returning the promise to code that catches.',
  example: {
    files: {
      "main.js":
        '// This chain ends with .catch, so the failure is handled.\n// Delete the .catch line and run again to see an unhandled rejection.\nPromise.reject(new Error("Network down"))\n  .catch((error) => console.log("Handled:", error.message));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Ending a chain with `.then` and assuming errors will be logged somewhere useful.",
    "Adding `.catch` to a different promise than the one that fails, such as the first promise instead of the end of the chain.",
  ],
  lessons: ["async/chaining-and-errors"],
});
