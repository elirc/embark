import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "cents-to-price",
  track: "first-steps",
  title: "Cents to a price",
  difficulty: "easy",
  access: "free",
  concepts: ["numbers", "rounding", "strings", "type-conversion"],
  statement: `Shops often store prices as a whole number of cents, so that sums never pick up tiny rounding errors. To show a price, the cents become a number with exactly two decimal places. There are 100 cents in one whole unit.

Finish the function \`priceText(cents)\` so it returns the price as text.

| Call | Returns |
| --- | --- |
| \`priceText(405)\` | \`"4.05"\` |
| \`priceText(1999)\` | \`"19.99"\` |
| \`priceText(50)\` | \`"0.50"\` |

\`cents\` is a whole number, 0 or more. The answer always has two digits after the point.`,
  functionName: "priceText",
  starter: `function priceText(cents) {
  // 1. Turn cents into whole units by dividing by 100.
  // 2. Show exactly two decimal places.
  return String(cents / 100);
}
`,
  visibleTests: [
    { args: [405], expected: "4.05" },
    { args: [1999], expected: "19.99" },
    { args: [50], expected: "0.50" },
  ],
  hiddenTests: [
    { args: [0], expected: "0.00", label: "nothing at all" },
    { args: [100], expected: "1.00", label: "a whole amount" },
    { args: [7], expected: "0.07", label: "fewer than ten cents" },
    { args: [10], expected: "0.10", label: "ten cents" },
    { args: [123456], expected: "1234.56", label: "a large amount" },
  ],
  solution: `function priceText(cents) {
  return (cents / 100).toFixed(2);
}
`,
  explanation: `\`cents / 100\` gives the right number, but a number does not keep zeros at its end: \`50 / 100\` is \`0.5\`, and \`100 / 100\` is \`1\`. \`toFixed(2)\` turns the number into text with exactly two digits after the point, adding zeros where needed.

The round brackets make the division happen first, so \`toFixed\` works on the result and not on \`100\`.`,
  alternative: {
    code: `function priceText(cents) {
  const whole = Math.floor(cents / 100);
  const rest = String(cents % 100).padStart(2, "0");
  return whole + "." + rest;
}
`,
    note: "Split the cents into whole units (Math.floor) and the cents left over (%), then pad the cents to two digits. No decimal number is ever made, which is why money code often works this way.",
  },
});
