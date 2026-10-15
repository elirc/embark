import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "syntax-error",
  title: "SyntaxError",
  definition:
    "An error that means the code breaks the [syntax](/reference/syntax) rules, so the engine cannot read it. It is found before anything runs, so nothing is printed. Typical messages are `Unexpected token` and `missing ) after argument list`.",
  example: {
    files: {
      "main.js":
        '// Correct: every bracket and quote is closed, and arguments are separated by commas.\nconsole.log("Slices each:", 12 / 4);\n',
    },
    mode: "console",
  },
  mistakes: [
    'Missing a closing bracket or quote, as in `console.log("Hi";`.',
    'Missing a comma between arguments, as in `console.log("Total:" 5);`.',
    "Expecting the lines above the mistake to run. A syntax error stops everything before it starts.",
  ],
  lessons: [
    "first-steps/what-is-a-program",
    "first-steps/reading-errors",
    "modern-javascript/error-types",
  ],
});
