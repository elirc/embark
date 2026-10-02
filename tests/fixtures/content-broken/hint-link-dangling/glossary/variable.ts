import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "variable",
  title: "Variable",
  definition: "A named box for a value.",
  example: {
    files: { "main.js": 'const greeting = "Hi";\nconsole.log(greeting);\n' },
    mode: "console",
  },
  mistakes: ["Misspelling the name."],
  lessons: ["broken/greet"],
});
