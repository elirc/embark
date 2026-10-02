import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "compare-function",
  title: "Compare function",
  definition:
    "A [callback](/reference/callback) passed to `sort` or `toSorted` that decides the order of two items `a` and `b`. It returns a negative number to put `a` first, a positive number to put `b` first, and `0` to keep their order. `(a, b) => a - b` sorts numbers from smallest to largest.",
  example: {
    files: {
      "main.js":
        "const times = [58, 102, 9, 75];\nconsole.log(times.toSorted((a, b) => a - b));\nconsole.log(times.toSorted((a, b) => b - a));\n",
    },
    mode: "console",
  },
  mistakes: [
    "Returning `true` or `false` instead of a number. Sorting needs a negative number, zero or a positive number.",
    "Mixing up `a - b` (smallest first) and `b - a` (largest first).",
  ],
  lessons: ["arrays-and-objects/sorting-and-searching"],
});
