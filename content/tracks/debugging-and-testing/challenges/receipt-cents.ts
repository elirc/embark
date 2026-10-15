import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "receipt-cents",
  track: "debugging-and-testing",
  title: "The receipt that is one cent short",
  difficulty: "medium",
  access: "pro",
  concepts: ["floating-point", "integer-cents", "rounding", "debugging"],
  statement: `A shop's till adds up a receipt. Each line has a \`price\` in euros (a number with at most two decimals) and a \`qty\`. \`receiptTotal(lines, discountPercent)\` returns the total after the discount, as text with two decimals.

The discount is worked out in cents and rounded to the nearest cent, with half a cent rounding **up**: 15% of 2.50 is 37.5 cents, which becomes a discount of 38 cents.

\`\`\`js
receiptTotal([{ price: 4.35, qty: 1 }], 0);                          // "4.35"
receiptTotal([{ price: 19.99, qty: 2 }, { price: 0.5, qty: 1 }], 10); // "36.43"
\`\`\`

Customers have noticed that some receipts are **one cent short**. A single item at 4.35 comes out as \`"4.34"\`. Find out why, and fix it.

Try this in the playground first: \`console.log(4.35 * 100)\`.`,
  functionName: "receiptTotal",
  starter: `function receiptTotal(lines, discountPercent) {
  let total = 0;
  for (const line of lines) {
    total += line.price * line.qty;
  }
  total = total - (total * discountPercent) / 100;
  return (Math.floor(total * 100) / 100).toFixed(2);
}
`,
  visibleTests: [
    { args: [[{ price: 4.35, qty: 1 }], 0], expected: "4.35" },
    { args: [[{ price: 3.3, qty: 3 }], 0], expected: "9.90" },
    {
      args: [
        [
          { price: 19.99, qty: 2 },
          { price: 0.5, qty: 1 },
        ],
        10,
      ],
      expected: "36.43",
    },
  ],
  hiddenTests: [
    { args: [[{ price: 5.75, qty: 2 }], 20], expected: "9.20", label: "20% off two items" },
    {
      args: [
        [
          { price: 1.01, qty: 1 },
          { price: 2.02, qty: 1 },
          { price: 0.3, qty: 3 },
        ],
        25,
      ],
      expected: "2.95",
      label: "a quarter off three lines",
    },
    {
      args: [[{ price: 2.5, qty: 1 }], 15],
      expected: "2.12",
      label: "half a cent of discount rounds up",
    },
    { args: [[{ price: 0.57, qty: 1 }], 0], expected: "0.57", label: "57 cents" },
    { args: [[], 20], expected: "0.00", label: "an empty receipt" },
    { args: [[{ price: 12, qty: 1 }], 100], expected: "0.00", label: "everything free" },
  ],
  solution: `function receiptTotal(lines, discountPercent) {
  let cents = 0;
  for (const line of lines) {
    cents += Math.round(line.price * 100) * line.qty;
  }
  const discount = Math.round((cents * discountPercent) / 100);
  const total = cents - discount;
  return (total / 100).toFixed(2);
}
`,
  explanation: `Computers store numbers like \`4.35\` in binary, and most decimal fractions have no exact binary form, just as 1/3 has no exact decimal form. The stored value is a tiny bit off: \`4.35 * 100\` is \`434.99999999999994\`. The starter then used \`Math.floor\`, which always rounds **down**, so it became 434 cents.

The tiny errors are not a problem by themselves; cutting them off with \`Math.floor\` is. The reliable fix is to do money maths in **whole cents**:

1. Turn each price into cents once, with \`Math.round(price * 100)\`. Rounding to the nearest whole number removes the tiny error: \`Math.round(434.99999999999994)\` is \`435\`.
2. Add and multiply whole numbers. Whole numbers (up to about nine thousand million million) are stored exactly, so nothing drifts.
3. Round the discount once, to whole cents, with the rule the shop chose.
4. Turn cents back into euros only at the end, to show the result.

When you debug a number that is "almost right", print it **before** it is rounded or formatted. \`toFixed\` and \`Math.floor\` hide the long tail of digits that tells you what really happened.`,
  alternative: {
    code: `function receiptTotal(lines, discountPercent) {
  const cents = lines.reduce((sum, line) => sum + Math.round(line.price * 100) * line.qty, 0);
  const total = cents - Math.round((cents * discountPercent) / 100);
  const euros = Math.floor(total / 100);
  const rest = String(total % 100).padStart(2, "0");
  return \`\${euros}.\${rest}\`;
}
`,
    note: "Formats the cents without any division into fractions: whole euros with Math.floor, the remaining cents with % 100, padded to two digits. Same idea, and no decimals are ever stored.",
  },
});
