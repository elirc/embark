import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "minimal-reproduction",
  title: "Minimal reproduction",
  definition:
    "The smallest program and the smallest data that still show a [bug](/reference/bug) on every run. Shrinking a failing case until nothing more can be removed leaves the bug with very few places to hide.",
  example: {
    files: {
      "main.js":
        '// A whole shop page shrunk to two lines that still show the bug:\n// "4" is text, so + joins instead of adding.\nconst total = 3 + "4";\nconsole.log(total, typeof total);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Trying to debug the whole program at once instead of first cutting it down to the part that fails.",
    "Shrinking so far that the bug disappears. Run after every cut, and undo the last cut if the bug goes away.",
  ],
  lessons: ["debugging-and-testing/debugging-method"],
});
