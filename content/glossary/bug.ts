import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "bug",
  title: "Bug",
  definition:
    "A mistake in a program that makes it stop with an error or do something you did not intend. Finding and fixing bugs is called [debugging](/reference/debugging).",
  example: {
    files: {
      "main.js":
        '// A bug that does not stop the program: the steps are in the wrong order.\nconsole.log("Put on shoes");\nconsole.log("Put on socks");\n',
    },
    mode: "console",
  },
  mistakes: [
    "Assuming that a program with no error message has no bugs. Wrong output is a bug too.",
    "Changing many things at once while fixing a bug. Change one thing, run the code, and look at the result.",
  ],
  lessons: [
    "first-steps/what-is-a-program",
    "first-steps/reading-errors",
    "debugging-and-testing/debugging-method",
  ],
});
