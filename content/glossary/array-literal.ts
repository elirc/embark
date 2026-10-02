import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "array-literal",
  title: "Array literal",
  definition:
    'An [array](/reference/array) written out in your code: values between square brackets, separated by commas. `[]` is an empty array, and `["a", "b"]` is an array of two strings.',
  example: {
    files: {
      "main.js":
        'const colours = ["red", "green", "blue"];\nconst empty = [];\nconsole.log(colours, colours.length);\nconsole.log(empty, empty.length);\n',
    },
    mode: "console",
  },
  mistakes: [
    'Writing the items as one string, as in `"red, green, blue"`. That is a single string, not a list of three items.',
    "Leaving out a comma between two items, which stops the program with a SyntaxError.",
  ],
  lessons: ["arrays-and-objects/creating-arrays"],
});
