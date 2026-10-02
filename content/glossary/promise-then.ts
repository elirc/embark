import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "promise-then",
  title: "then (promise method)",
  definition:
    "`promise.then(callback)` registers a [callback](/reference/callback) that runs with the promise's value once it is fulfilled. The callback always runs later, from the [microtask queue](/reference/microtask-queue), even when the promise is already settled. `then` returns a new promise, which is what makes a [promise chain](/reference/promise-chain) possible.",
  example: {
    files: {
      "main.js":
        'Promise.resolve(21)\n  .then((n) => n * 2)\n  .then((n) => console.log("The answer is", n));\nconsole.log("This line prints first");\n',
    },
    mode: "console",
  },
  mistakes: [
    'Calling a function instead of passing it: `.then(console.log("done"))` prints at once and passes `undefined` to `then`.',
    "Expecting the value on the next line after `.then`. Use it inside the callback.",
  ],
  lessons: ["async/promises", "async/chaining-and-errors"],
});
