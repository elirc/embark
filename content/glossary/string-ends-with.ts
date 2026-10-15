import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "string-ends-with",
  title: "endsWith (string method)",
  definition:
    '`text.endsWith(part)` is `true` when the string ends with `part`, and `false` otherwise: `"report.pdf".endsWith(".pdf")` is `true`. Capitals matter. See also [startsWith](/reference/string-starts-with).',
  example: {
    files: {
      "main.js":
        'const file = "report.pdf";\nconsole.log(file.endsWith(".pdf"));\nconsole.log(file.endsWith(".PDF"));\n',
    },
    mode: "console",
  },
  mistakes: [
    'Expecting it to ignore capitals. `"report.PDF".endsWith(".pdf")` is `false`.',
    'Forgetting the dot when checking a file extension, so `endsWith("pdf")` also matches a file called `mypdf`.',
  ],
  lessons: ["first-steps/strings"],
});
