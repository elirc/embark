import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "string-starts-with",
  title: "startsWith (string method)",
  definition:
    '`text.startsWith(part)` is `true` when the string begins with `part`, and `false` otherwise: `"Lantern".startsWith("Lan")` is `true`. Capitals matter. See also [endsWith](/reference/string-ends-with).',
  example: {
    files: {
      "main.js":
        'const file = "report.pdf";\nconsole.log(file.startsWith("rep"));\nconsole.log(file.startsWith("Rep"));\n',
    },
    mode: "console",
  },
  mistakes: [
    'Expecting it to ignore capitals. `"Lantern".startsWith("lan")` is `false`; call `toLowerCase()` first if you want to.',
    "Using it to find a word anywhere in the text. That is `includes`; `startsWith` only looks at the beginning.",
  ],
  lessons: ["first-steps/strings"],
});
