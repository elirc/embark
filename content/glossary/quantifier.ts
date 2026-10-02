import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "quantifier",
  title: "Quantifier",
  definition:
    "A symbol after a piece of a [regular expression](/reference/regular-expression) that says how many times it repeats: `+` one or more, `*` zero or more, `?` zero or one, `{3}` exactly three, `{2,4}` two to four.",
  example: {
    files: {
      "main.js":
        'console.log("aaa-b".match(/a+/)[0]);\nconsole.log(/^colou?r$/.test("color"));\nconsole.log(/^\\d{3}$/.test("12"), /^\\d{3}$/.test("123"));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Putting the quantifier before the piece it should repeat. It always comes after.",
    "Using `*` where at least one is needed, so an empty match counts too.",
  ],
  lessons: ["modern-javascript/regular-expressions"],
});
