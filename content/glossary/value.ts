import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "value",
  title: "Value",
  commonWord: true,
  definition:
    'A single piece of data, such as `42`, `"Ada"` or `true`. Every value has a [type](/reference/type). Working something out, such as `4 + 5`, also gives a value, here `9`.',
  example: {
    files: {
      "main.js": 'console.log(42);\nconsole.log("Ada");\nconsole.log(true);\nconsole.log(4 + 5);\n',
    },
    mode: "console",
  },
  mistakes: [
    'Thinking `42` and `"42"` are the same value. They print the same way, but one is a number and the other is a string.',
  ],
  lessons: ["first-steps/values-and-types"],
});
