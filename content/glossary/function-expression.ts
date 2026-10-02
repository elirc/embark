import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "function-expression",
  title: "Function expression",
  definition:
    "A function written where a value is expected, usually stored in a variable: `const double = function (n) { return n * 2; };`. The function has no name of its own; you call it through the variable. Unlike a [function declaration](/reference/function-declaration), it is not [hoisted](/reference/hoisting).",
  example: {
    files: {
      "main.js":
        "const square = function (n) {\n  return n * n;\n};\n\nconsole.log(square(7));\nconsole.log(typeof square);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Calling the function on a line above the `const` that stores it. The program stops with a ReferenceError.",
    "Writing brackets when you mean to hand the function around: `const f = square();` stores a result, not the function.",
  ],
  lessons: ["functions/function-expressions-and-arrows"],
});
