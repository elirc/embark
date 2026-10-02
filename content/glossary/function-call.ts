import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "function-call",
  title: "Function call",
  definition:
    "Running a function by writing round brackets after its name, with any [arguments](/reference/argument) inside: `Math.max(3, 7)`. The call runs when the program reaches it, and is then replaced by the function's [return value](/reference/return-value).",
  example: {
    files: {
      "main.js": "const biggest = Math.max(3, 7);\nconsole.log(biggest);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Leaving out the brackets. `Math.random` names the function; `Math.random()` calls it.",
    "Expecting a call to change the variable you pass in. Use the value it returns instead.",
  ],
  lessons: ["first-steps/calling-functions", "functions/declaring-and-calling"],
});
