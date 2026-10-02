import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "arrow-function",
  title: "Arrow function",
  definition:
    "A short way to write a function expression: parameters in brackets, an arrow `=>`, then the body. An expression body, such as `(n) => n * 2`, returns its value automatically. A block body in curly braces needs `return`, like any other function.",
  example: {
    files: {
      "main.js":
        'const add = (a, b) => a + b;\nconst greet = () => "Hello!";\nconst sign = (n) => {\n  if (n < 0) {\n    return "negative";\n  }\n  return "not negative";\n};\n\nconsole.log(add(2, 3), greet(), sign(-1));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Adding curly braces without `return`, as in `(a, b) => { a + b }`. The function then returns `undefined`.",
    "Leaving out the empty brackets when there are no parameters. Write `() => ...`.",
  ],
  lessons: ["functions/function-expressions-and-arrows"],
});
