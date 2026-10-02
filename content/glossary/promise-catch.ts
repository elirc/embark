import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "promise-catch",
  title: "catch (promise method)",
  definition:
    "`promise.catch(callback)` registers a callback that runs with the error when the promise is rejected, or when anything earlier in the [promise chain](/reference/promise-chain) fails. Whatever the callback returns fulfils the promise that `catch` returns, so the chain can carry on.",
  example: {
    files: {
      "main.js":
        'Promise.reject(new Error("The shop is closed"))\n  .then(() => console.log("skipped"))\n  .catch((error) => console.log("Problem:", error.message));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Putting `.catch` in the middle of a chain and expecting it to catch errors from the steps after it. It only covers the steps before it.",
    "Leaving `.catch` off altogether, which turns a failure into an [unhandled rejection](/reference/unhandled-rejection).",
  ],
  lessons: ["async/promises", "async/chaining-and-errors"],
});
