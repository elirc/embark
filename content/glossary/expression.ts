import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "expression",
  title: "Expression",
  definition:
    'Any piece of code that produces a value, such as `7`, `price * 2`, `"Hi"` or a function call like `Math.round(2.6)`. Wherever JavaScript expects a value, you can write an expression and it is worked out first.',
  example: {
    files: {
      "main.js": "const price = 4;\nconsole.log(price * 2 + 1);\nconsole.log(Math.round(2.6));\n",
    },
    mode: "console",
  },
  mistakes: [
    "Writing a calculation without using its result. `price * 2;` on its own line works the value out and then throws it away.",
  ],
  lessons: ["first-steps/numbers"],
});
