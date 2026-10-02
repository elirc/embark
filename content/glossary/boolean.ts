import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "boolean",
  title: "Boolean",
  definition:
    "The type with only two values, `true` and `false`. Booleans answer yes-or-no questions, such as whether a game is over. Write them without quotes.",
  example: {
    files: {
      "main.js": 'console.log(true);\nconsole.log(typeof false);\nconsole.log(typeof "false");\n',
    },
    mode: "console",
  },
  mistakes: [
    'Writing `"true"` in quotes. That is a four-letter string, not a boolean.',
    "Writing `True` or `FALSE`. Only the lower-case spellings are booleans.",
  ],
  lessons: ["first-steps/values-and-types", "decisions-and-loops/booleans-and-comparisons"],
});
