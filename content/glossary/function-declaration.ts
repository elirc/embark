import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "function-declaration",
  title: "Function declaration",
  definition:
    "A statement that creates a named [function](/reference/function): the keyword `function`, a name, round brackets for any parameters, and a body in curly braces. Declaring a function stores its steps; only a call runs them.",
  example: {
    files: {
      "main.js":
        'function printDivider() {\n  console.log("----------");\n}\n\nprintDivider();\nconsole.log("between");\nprintDivider();\n',
    },
    mode: "console",
  },
  mistakes: [
    "Declaring a function and never calling it, then wondering why nothing happens.",
    "Leaving out the round brackets after the name, as in `function greet {`. They are required even when empty.",
  ],
  lessons: ["functions/declaring-and-calling"],
});
