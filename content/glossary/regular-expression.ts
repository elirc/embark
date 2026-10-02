import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "regular-expression",
  title: "Regular expression",
  definition:
    'A pattern that describes text, written between slashes (`/^\\d{4}$/`) or built with `new RegExp("...")`. Use it with `test` (does the text match?), `match` and `matchAll` (what matched?) and `replace` (swap the matches). Often called a regex.',
  example: {
    files: {
      "main.js":
        'const postcode = /^[A-Z]{2}\\d{2}$/;\nconsole.log(postcode.test("AB12"));\nconsole.log(postcode.test("A123"));\nconsole.log("Call 555 0199".replace(/\\d/g, "#"));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Forgetting the anchors `^` and `$` when checking a whole value, so extra text still passes.",
    "Using `.` to mean a full stop. It matches any character; write `\\.` instead.",
    "Writing one huge pattern that nobody can read. Split the job into smaller steps.",
  ],
  lessons: ["modern-javascript/regular-expressions"],
});
