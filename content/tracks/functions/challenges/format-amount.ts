import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "format-amount",
  track: "functions",
  title: "Amount with a unit",
  difficulty: "easy",
  access: "pro",
  concepts: ["functions", "default-parameters", "template-literals"],
  statement: `Finish the function \`formatAmount(amount, unit, decimals)\` so it returns the amount rounded to \`decimals\` decimal places, a space, then the unit.

Most amounts in this app are in euros with two decimal places, so give the last two parameters **default values**: \`unit\` is \`"EUR"\` and \`decimals\` is \`2\` when the caller leaves them out.

| Call | Returns |
| --- | --- |
| \`formatAmount(12.5)\` | \`"12.50 EUR"\` |
| \`formatAmount(3, "USD")\` | \`"3.00 USD"\` |
| \`formatAmount(9.99, "CHF", 2)\` | \`"9.99 CHF"\` |

\`amount.toFixed(decimals)\` rounds a number to that many decimal places and returns it as text.`,
  functionName: "formatAmount",
  starter: `// 1. Give unit and decimals their default values in the parameter list.
// 2. Round the amount with toFixed.
// 3. Join the amount and the unit with a space.
function formatAmount(amount, unit, decimals) {
  return \`\${amount} \${unit}\`;
}
`,
  visibleTests: [
    { args: [12.5], expected: "12.50 EUR" },
    { args: [3, "USD"], expected: "3.00 USD" },
    { args: [9.99, "CHF", 2], expected: "9.99 CHF" },
  ],
  hiddenTests: [
    { args: [7.125, "JPY", 0], expected: "7 JPY", label: "zero decimals is a real choice" },
    { args: [0], expected: "0.00 EUR", label: "an amount of zero" },
    { args: [19.999], expected: "20.00 EUR", label: "rounding carries into the whole number" },
    { args: [5, "kg", 1], expected: "5.0 kg", label: "one decimal place" },
    { args: [2.5, "pts", 3], expected: "2.500 pts", label: "three decimal places" },
    { args: [1234.5, "GBP"], expected: "1234.50 GBP", label: "a unit but no decimals" },
  ],
  solution: `function formatAmount(amount, unit = "EUR", decimals = 2) {
  return \`\${amount.toFixed(decimals)} \${unit}\`;
}
`,
  explanation: `\`unit = "EUR"\` in the parameter list is a **default parameter**: it is used only when the caller does not pass that argument (or passes \`undefined\`). Any value that is passed, including \`0\`, is kept.

That is why defaults beat the older trick \`decimals = decimals || 2\`. \`0\` is falsy, so \`||\` would throw away a real choice of zero decimals and print \`"7.13 JPY"\`.`,
  alternative: {
    code: `function formatAmount(amount, unit, decimals) {
  if (unit === undefined) {
    unit = "EUR";
  }
  if (decimals === undefined) {
    decimals = 2;
  }
  return amount.toFixed(decimals) + " " + unit;
}
`,
    note: "This is how defaults were written before JavaScript had default parameters: check each parameter for undefined inside the body. It works, but the parameter list no longer shows what the defaults are.",
  },
});
