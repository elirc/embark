import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "intl",
  title: "Intl",
  definition:
    'The built-in object for language-aware formatting. Make a formatter once for a [locale](/reference/locale), then call its `format` method: `Intl.NumberFormat` (numbers, money, percentages), `Intl.DateTimeFormat` (dates and times), `Intl.RelativeTimeFormat` ("yesterday", "in 3 days"), `Intl.ListFormat` ("a, b and c") and `Intl.PluralRules` (which plural form a number takes).',
  example: {
    files: {
      "main.js":
        'const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });\nconsole.log(usd.format(1234.5));\nconst list = new Intl.ListFormat("en-GB", { type: "conjunction" });\nconsole.log(list.format(["tea", "rice", "beans"]));\nconst soon = new Intl.RelativeTimeFormat("en", { numeric: "auto" });\nconsole.log(soon.format(1, "day"));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Comparing formatted text with a typed string. Some locales put a no-break space between the amount and the currency sign.",
    'Forgetting `currency` when `style` is `"currency"`, which throws a TypeError.',
    "Making a new formatter inside a loop. Make it once and reuse it.",
  ],
  lessons: ["modern-javascript/dates-numbers-intl"],
});
