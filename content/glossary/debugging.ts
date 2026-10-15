import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "debugging",
  title: "Debugging",
  definition:
    "Finding and fixing [bugs](/reference/bug). Read the whole error message, go to its line and the one before, change one thing at a time and run again. When there is no error but the output is wrong, print the values involved and their types until one is not what you expected.",
  example: {
    files: {
      "main.js":
        '// Printing a value and its type is a quick way to investigate.\nconst width = "5";\nconsole.log(width, typeof width);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Changing several things at once, so you cannot tell which change helped.",
    "Guessing instead of printing. A `console.log` shows what a value really is.",
  ],
  lessons: ["first-steps/reading-errors", "debugging-and-testing/debugging-method"],
});
