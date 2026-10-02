import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "regex-anchor",
  title: "Regex anchor",
  definition:
    "A part of a [regular expression](/reference/regular-expression) that matches a position, not a character: `^` is the start of the text and `$` the end. With the `m` flag they also match at the start and end of every line. Anchor both ends to check a whole value.",
  example: {
    files: {
      "main.js":
        'console.log(/\\d{4}/.test("PIN 12345"));\nconsole.log(/^\\d{4}$/.test("PIN 12345"));\nconsole.log(/^\\d{4}$/.test("1234"));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Leaving the anchors out of a pattern that validates input, so `abc1234xyz` passes as four digits.",
    'Expecting `^` to mean "not" outside square brackets. Only `[^...]` means not.',
  ],
  lessons: ["modern-javascript/regular-expressions"],
});
