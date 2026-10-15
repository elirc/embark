import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "line-number",
  title: "Line number",
  definition:
    "The number of a line in your code, counted from 1 at the top. Error messages give the line number where the engine noticed the problem, and Hoist highlights that line in the editor.",
  example: {
    files: {
      "main.js":
        '// Line 1 is this comment.\nconsole.log("This is line 2.");\nconsole.log("This is line 3.");\n',
    },
    mode: "console",
  },
  mistakes: [
    "Only checking the reported line. A missing bracket or quote on the line before can be reported on the next one.",
  ],
  lessons: ["first-steps/reading-errors", "debugging-and-testing/stack-traces"],
});
