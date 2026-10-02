import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "tag-function",
  title: "Tag function",
  definition:
    "The function that handles a [tagged template](/reference/tagged-template). Its signature is `function tag(strings, ...values)`: `strings` is an array of the literal text pieces (always one more than the values, with `strings.raw` holding them as typed) and `values` holds each `${}` value in order. `String.raw` is a tag that comes with JavaScript.",
  example: {
    files: {
      "main.js":
        'function show(strings, ...values) {\n  console.log(strings.length, "pieces:", strings);\n  console.log(values.length, "values:", values);\n}\n\nshow`${1} and ${2}`;\nconsole.log(String.raw`a\tb`);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Expecting the values inside `strings`. They arrive as separate arguments, collected by the rest parameter.",
    "Changing the literal pieces when only the values should change, for example capitalising the whole result.",
  ],
  lessons: ["modern-javascript/tagged-templates"],
});
