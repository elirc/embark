import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "argument",
  title: "Argument",
  definition:
    'A value you hand to a function when you call it, written inside the round brackets. Separate several arguments with commas. In `console.log("Score:", 10)` the arguments are `"Score:"` and `10`.',
  example: {
    files: {
      "main.js":
        'console.log("One argument");\nconsole.log("Two", "arguments");\nconsole.log("Three:", 1, 2);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Forgetting the comma between arguments, which makes the line an error.",
    "Putting arguments in the wrong order. Many functions give each position a different meaning.",
  ],
  lessons: [
    "first-steps/printing",
    "first-steps/calling-functions",
    "functions/parameters-and-return",
  ],
});
