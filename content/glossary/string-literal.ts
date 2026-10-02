import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "string-literal",
  title: "String literal",
  definition:
    "A piece of text typed straight into your code between matching quotes, such as `\"Hello\"` or `'Hello'`. The quotes mark where the text starts and ends; they are not part of the text.",
  example: {
    files: {
      "main.js":
        'console.log("Double quotes work.");\nconsole.log(\'Single quotes work too.\');\nconsole.log("4 + 5");\n',
    },
    mode: "console",
  },
  mistakes: [
    "Missing the closing quote, so JavaScript cannot tell where the text ends.",
    "Mixing quote types, as in `\"Hello'`. Both ends must use the same kind of quote.",
    'Putting a number in quotes by accident. `"2" + "2"` gives `"22"`, not 4.',
  ],
  lessons: ["first-steps/printing", "first-steps/strings"],
});
