import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "hoisting",
  title: "Hoisting",
  definition:
    "JavaScript sets up every [function declaration](/reference/function-declaration) in a scope before running that scope's first line, so a declared function can be called above the line where it is written. Functions stored in `const` or `let` are not usable until their line has run.",
  example: {
    files: {
      "main.js":
        'console.log(greet("Ada"));\n\nfunction greet(name) {\n  return `Hi, ${name}`;\n}\n',
    },
    mode: "console",
  },
  mistakes: [
    "Calling a function stored in a `const` before its line. The program stops with `ReferenceError: Cannot access ... before initialization`.",
    "Relying on hoisting to scatter functions anywhere. Declaring functions before you use them still reads best.",
  ],
  lessons: ["functions/function-expressions-and-arrows"],
});
