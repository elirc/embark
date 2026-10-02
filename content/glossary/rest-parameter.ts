import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "rest-parameter",
  title: "Rest parameter",
  definition:
    "A last parameter written with three dots, such as `...values`, that collects all the remaining arguments of a call into an [array](/reference/array). With no remaining arguments it is an empty array. A function can have only one, and it must come last.",
  example: {
    files: {
      "main.js":
        'function countArgs(label, ...values) {\n  return `${label}: ${values.length}`;\n}\n\nconsole.log(countArgs("three", 1, 2, 3));\nconsole.log(countArgs("none"));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Putting the rest parameter before other parameters. That is a SyntaxError: it must be the last one.",
    "Forgetting the three dots, so the parameter holds only the first argument instead of a list.",
  ],
  lessons: ["functions/default-and-rest-parameters"],
});
