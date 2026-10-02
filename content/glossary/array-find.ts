import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "array-find",
  title: "find (array method)",
  definition:
    "`list.find(test)` returns the first item for which the test [callback](/reference/callback) returns `true`, or `undefined` when no item passes. Its partner `findIndex` returns that item's index, or `-1`.",
  example: {
    files: {
      "main.js":
        'const queue = ["Ola", "Priya", "Sam"];\nconsole.log(queue.find((name) => name.length > 3));\nconsole.log(queue.findIndex((name) => name === "Sam"));\nconsole.log(queue.find((name) => name === "Zed"));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Expecting every match. `find` stops at the first one; use `filter` for all of them.",
    "Using the result without checking for `undefined` when nothing might match.",
  ],
  lessons: ["arrays-and-objects/map-filter-find"],
});
