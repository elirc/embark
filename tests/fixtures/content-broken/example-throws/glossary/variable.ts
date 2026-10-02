import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "variable",
  title: "Variable",
  definition: "A named box for a value.",
  // Planted bug: the example misspells the variable it prints.
  example: {
    files: { "main.js": 'const greeting = "Hi";\nconsole.log(greting);\n' },
    mode: "console",
  },
  mistakes: ["Misspelling the name."],
  lessons: [],
});
