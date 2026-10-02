import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "parameter",
  title: "Parameter",
  definition:
    'A named slot in a function\'s definition that an argument fills when the function is called. In `slice(start, end)`, `start` and `end` are parameters; in `"Lantern".slice(0, 4)`, `0` and `4` are the arguments that fill them, in order.',
  example: {
    files: {
      "main.js": 'console.log("Lantern".slice(0, 4));\nconsole.log("Lantern".slice(4, 7));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Passing arguments in the wrong order. Each position fills a different parameter.",
    "Mixing up the two words: parameters are the names in the definition, arguments are the values in the call.",
  ],
  lessons: ["first-steps/calling-functions", "functions/parameters-and-return"],
});
