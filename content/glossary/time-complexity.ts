import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "time-complexity",
  title: "Time complexity",
  definition:
    "How the number of steps a piece of code takes grows with the size of its input, usually written in [Big-O notation](/reference/big-o-notation). It lets you compare two approaches without a stopwatch, because it does not depend on how fast the computer is.",
  example: {
    files: {
      "main.js":
        "let checks = 0;\nfunction contains(list, target) {\n  for (const item of list) {\n    checks += 1;\n    if (item === target) {\n      return true;\n    }\n  }\n  return false;\n}\n\ncontains([4, 8, 15, 16, 23, 42], 99);\nconsole.log(`Not found after ${checks} checks: one per item, so O(n).`);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Judging code by one quick timing on a tiny input, where every approach looks instant.",
  ],
  lessons: ["debugging-and-testing/performance-and-big-o"],
});
