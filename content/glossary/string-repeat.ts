import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "string-repeat",
  title: "repeat (string method)",
  definition:
    '`text.repeat(count)` returns the string written `count` times in a row, with nothing between: `"ab".repeat(3)` is `"ababab"`. `repeat(0)` gives an empty string. Handy for divider lines and indentation.',
  example: {
    files: {
      "main.js":
        'console.log("Menu");\nconsole.log("-".repeat(10));\nconsole.log("  ".repeat(2) + "indented");\n',
    },
    mode: "console",
  },
  mistakes: [
    "Passing a negative number or a decimal that is not a whole number. The program stops with a RangeError.",
    'Expecting spaces between the copies. `repeat` adds nothing; put the space inside the string: `"ab ".repeat(3)`.',
  ],
  lessons: ["first-steps/strings"],
});
