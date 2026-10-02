import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "locale",
  title: "Locale",
  definition:
    'A tag that names a language and often a region, such as `"en-US"` (English in the United States) or `"de-DE"` (German in Germany). [Intl](/reference/intl) formatters use it to pick separators, decimal marks, month names and word order.',
  example: {
    files: {
      "main.js":
        'const amount = 1234.5;\nconsole.log(new Intl.NumberFormat("en-US").format(amount));\nconsole.log(new Intl.NumberFormat("de-DE").format(amount));\nconsole.log(new Intl.NumberFormat("en-IN").format(1234567));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Leaving the locale out and expecting a fixed result. The formatter then uses the reader's own settings.",
    "Writing the tag with an underscore, as in `en_US`. Intl tags use a hyphen.",
  ],
  lessons: ["modern-javascript/dates-numbers-intl"],
});
