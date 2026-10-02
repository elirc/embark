import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "promise-all",
  title: "Promise.all",
  definition:
    "`Promise.all(promises)` takes an array of [promises](/reference/promise) and returns one promise. It fulfils with an array of their values in the same order as the input, once every promise has fulfilled. As soon as one rejects, it rejects with that error. Pair it with `map` to run a request per item at the same time.",
  example: {
    files: {
      "main.js":
        'function later(value, ms) {\n  return new Promise((resolve) => setTimeout(() => resolve(value), ms));\n}\n\nconst values = await Promise.all([later("slow", 300), later("fast", 100)]);\nconsole.log(values); // input order, not arrival order\n',
    },
    mode: "console",
  },
  mistakes: [
    "Passing the promises as separate arguments, `Promise.all(a, b)`, instead of one array, `Promise.all([a, b])`.",
    "Using it when one failure should not hide the other results. Use [Promise.allSettled](/reference/promise-all-settled) then.",
    "Mapping with a callback that awaits in a `for` loop instead, so the requests run one after another.",
  ],
  lessons: ["async/promise-combinators"],
});
