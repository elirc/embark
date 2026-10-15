import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "error",
  title: "Error",
  commonWord: true,
  definition:
    "JavaScript's report that it cannot carry on. An error message has a name (such as `ReferenceError`), a description of the problem and the [line number](/reference/line-number) where the engine noticed it. An error stops the program at that line.",
  example: {
    files: {
      "main.js":
        '// This program runs cleanly. Change total on line 3 to totl to see an error.\nconst total = 12;\nconsole.log("Total:", total);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Skipping the message and guessing. The name and description usually say exactly what is wrong.",
    "Looking only at the reported line. The real mistake is often on the line just before it.",
  ],
  lessons: ["first-steps/reading-errors", "modern-javascript/error-types"],
});
