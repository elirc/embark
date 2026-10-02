import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "array-reduce",
  title: "reduce (array method)",
  definition:
    "`list.reduce(callback, start)` boils an array down to one value. The [callback](/reference/callback) receives the [accumulator](/reference/accumulator) so far and the current item, and what it returns becomes the accumulator for the next item. `start` is the accumulator's first value.",
  example: {
    files: {
      "main.js":
        "const steps = [4, 10, 6];\nconst total = steps.reduce((sum, n) => sum + n, 0);\nconst biggest = steps.reduce((best, n) => (n > best ? n : best), steps[0]);\nconsole.log(total, biggest);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Leaving out the starting value. On an empty array that stops with `TypeError: Reduce of empty array with no initial value`.",
    "Forgetting to return the accumulator from a callback with braces, so it becomes `undefined`.",
  ],
  lessons: ["arrays-and-objects/reduce"],
});
