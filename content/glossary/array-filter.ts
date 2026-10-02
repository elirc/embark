import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "array-filter",
  title: "filter (array method)",
  definition:
    "`list.filter(test)` returns a new array holding only the items for which the test [callback](/reference/callback) returns `true` (or a truthy value). The new array may be shorter, or empty. The original is not changed.",
  example: {
    files: {
      "main.js":
        "const scores = [72, 45, 50, 38, 91];\nconst passing = scores.filter((s) => s >= 50);\nconsole.log(passing);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Using braces in the test without `return`, so the test gives `undefined` and every item is dropped.",
    "Expecting one item back. `filter` always returns an array; use `find` for the first match.",
  ],
  lessons: ["arrays-and-objects/map-filter-find"],
});
