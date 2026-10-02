import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "built-in-function",
  title: "Built-in function",
  definition:
    "A function that comes with JavaScript, ready to call without writing or importing it, such as `console.log`, `Math.round`, `Number` and `String`. String methods like `toUpperCase` are built in too.",
  example: {
    files: {
      "main.js":
        'console.log(Math.round(7.4));\nconsole.log(Number("12") + 1);\nconsole.log("hoist".toUpperCase());\n',
    },
    mode: "console",
  },
  mistakes: [
    'Getting the capitals wrong, such as `math.round` or `number("12")`. Built-in names are case-sensitive.',
    "Trying to import a built-in function. They are always available.",
  ],
  lessons: ["first-steps/calling-functions"],
});
