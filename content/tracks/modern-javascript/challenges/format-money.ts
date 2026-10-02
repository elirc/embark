import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "format-money",
  track: "modern-javascript",
  title: "Money for any locale",
  difficulty: "easy",
  access: "pro",
  concepts: ["intl", "number-format", "locales"],
  statement: `A shop sells to people in many countries. Each one expects prices written their own way: \`$1,234.50\` in the United States, \`1.234,50 €\` in Germany, \`￥1,500\` in Japan. Write \`formatMoney(amount, locale, currency)\` that returns \`amount\` written as money for that **locale** (a code such as \`"en-US"\` or \`"de-DE"\` for a language and region) and **currency** (a code such as \`"USD"\` or \`"EUR"\`).

\`\`\`js
formatMoney(1234.5, "en-US", "USD"); // "$1,234.50"
formatMoney(1234.5, "de-DE", "EUR"); // "1.234,50 €"
\`\`\`

You do not need to know the rules of each country. \`Intl.NumberFormat\` does:

\`\`\`js
const formatter = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" });
formatter.format(3); // "£3.00"
\`\`\`

The German result has a **non-breaking space** (\`"\\u00a0"\`) between the number and the euro sign, not a normal space. \`Intl\` puts it there so the sign never wraps onto a new line. Do not build the text by hand.`,
  functionName: "formatMoney",
  starter: `function formatMoney(amount, locale, currency) {
  return currency + " " + amount.toFixed(2);
}
`,
  visibleTests: [
    { args: [1234.5, "en-US", "USD"], expected: "$1,234.50" },
    { args: [1234.5, "de-DE", "EUR"], expected: "1.234,50\u00a0€" },
  ],
  hiddenTests: [
    { args: [1500, "ja-JP", "JPY"], expected: "￥1,500", label: "yen has no cents" },
    { args: [-42, "en-GB", "GBP"], expected: "-£42.00", label: "a negative amount" },
    { args: [0, "en-US", "USD"], expected: "$0.00", label: "zero still shows cents" },
    {
      args: [1234567.891, "en-IN", "INR"],
      expected: "₹12,34,567.89",
      label: "Indian digit grouping, rounded to cents",
    },
    { args: [1234.5, "en-US", "EUR"], expected: "€1,234.50", label: "euros for a US reader" },
  ],
  solution: `function formatMoney(amount, locale, currency) {
  const formatter = new Intl.NumberFormat(locale, { style: "currency", currency });
  return formatter.format(amount);
}
`,
  explanation: `\`Intl.NumberFormat\` holds the formatting rules for hundreds of locales. With \`style: "currency"\` it picks, for each locale and currency:

- the symbol (\`$\`, \`€\`, \`₹\`) and whether it goes before or after the number;
- the decimal mark (\`.\` or \`,\`) and how digits are grouped (\`1,234,567\` or \`12,34,567\`);
- how many decimals the currency uses: two for dollars, none for yen;
- where the minus sign goes and which space to use.

The locale decides how the number **looks**; the currency decides **which money** it is. That is why \`"en-US"\` with \`"EUR"\` gives \`€1,234.50\`: euros, written the way a US reader expects.

Creating a formatter takes some work, so when you format many prices with the same settings, make it once and call \`format\` many times.`,
  alternative: {
    code: `function formatMoney(amount, locale, currency) {
  return amount.toLocaleString(locale, { style: "currency", currency });
}
`,
    note: "Numbers have toLocaleString, which takes the same locale and options and uses Intl.NumberFormat behind the scenes. It reads well for one value; for a long list, one shared Intl.NumberFormat is faster.",
  },
});
