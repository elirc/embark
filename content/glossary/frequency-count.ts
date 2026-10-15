import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "frequency-count",
  title: "Frequency count",
  definition:
    "A record of how often each value appears, built in one pass: an object or a [Map](/reference/map-collection) whose keys are the values and whose values are the counts. It answers anagram, duplicate and most-common questions without searching the input again.",
  example: {
    files: {
      "main.js":
        'const counts = {};\nfor (const fruit of ["fig", "kiwi", "fig", "plum", "fig"]) {\n  counts[fruit] = (counts[fruit] ?? 0) + 1;\n}\nconsole.log(counts);\nconsole.log(counts.fig);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Writing `counts[x]++` for a key that does not exist yet, which gives `NaN`. Start missing keys at 0 with `?? 0`.",
    "Counting with `includes` or `indexOf` inside a loop, which searches the whole input for every item.",
  ],
  lessons: ["algorithms/string-and-array-patterns"],
});
