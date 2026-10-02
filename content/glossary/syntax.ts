import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "syntax",
  title: "Syntax",
  definition:
    "The rules for how code must be written: which words, brackets, quotes and punctuation go where. Code that breaks a syntax rule does not run at all; the engine reports a [syntax error](/reference/syntax-error) instead.",
  example: {
    files: {
      "main.js":
        '// Correct syntax: brackets and quotes come in matching pairs.\nconsole.log("Every ( has a )");\n',
    },
    mode: "console",
  },
  mistakes: [
    'Leaving out a closing bracket or quote, as in `console.log("Hi";`.',
    "Using capital letters where JavaScript expects small ones, such as `Console` or `Const`.",
    "Using curly quotes copied from a word processor instead of the straight quotes typed on a keyboard.",
  ],
  lessons: ["first-steps/what-is-a-program", "first-steps/reading-errors"],
});
