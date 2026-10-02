import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "function-body",
  title: "Function body",
  definition:
    "The statements between a function's curly braces. Every call runs the whole body from top to bottom, then the program carries on after the call.",
  example: {
    files: {
      "main.js":
        "function countToThree() {\n  for (let n = 1; n <= 3; n++) {\n    console.log(n);\n  }\n}\n\ncountToThree();\ncountToThree();\n",
    },
    mode: "console",
  },
  mistakes: [
    "Putting a line outside the closing brace that was meant to be inside, so it runs once instead of on every call.",
    "Expecting the body to run when the function is declared. It runs only when the function is called.",
  ],
  lessons: ["functions/declaring-and-calling"],
});
