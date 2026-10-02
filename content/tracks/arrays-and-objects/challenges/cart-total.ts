import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "cart-total",
  track: "arrays-and-objects",
  title: "Cart total",
  difficulty: "easy",
  access: "pro",
  concepts: ["arrays", "objects", "for-of", "accumulator", "reduce"],
  statement: `A shopping cart is an array of lines. Each line is an object with a \`name\`, a \`price\` for one item and a \`qty\` (how many of that item).

Write \`cartTotal(items)\` so it returns what the whole cart costs: the sum of \`price * qty\` over every line. An empty cart costs \`0\`.

\`\`\`js
cartTotal([
  { name: "pen", price: 1.5, qty: 4 },
  { name: "pad", price: 3, qty: 1 },
]); // 9  (1.5 * 4 + 3 * 1)
\`\`\`

| Call | Returns |
| --- | --- |
| \`cartTotal([])\` | \`0\` |
| \`cartTotal([{ name: "lamp", price: 20, qty: 1 }])\` | \`20\` |

Do not round the answer; small decimal differences are allowed by the tests.`,
  functionName: "cartTotal",
  starter: `function cartTotal(items) {
  let total = 0;
  for (const item of items) {
    // Add the cost of this line: its price times its quantity.
    total = total + item.price;
  }
  return total;
}
`,
  visibleTests: [
    {
      args: [
        [
          { name: "pen", price: 1.5, qty: 4 },
          { name: "pad", price: 3, qty: 1 },
        ],
      ],
      expected: 9,
    },
    { args: [[]], expected: 0 },
  ],
  hiddenTests: [
    { args: [[{ name: "lamp", price: 20, qty: 1 }]], expected: 20, label: "one line" },
    {
      args: [
        [
          { name: "tea", price: 2.25, qty: 2 },
          { name: "jam", price: 3.1, qty: 3 },
        ],
      ],
      expected: 13.8,
      label: "decimal prices",
    },
    {
      args: [
        [
          { name: "gift", price: 0, qty: 5 },
          { name: "card", price: 2, qty: 0 },
        ],
      ],
      expected: 0,
      label: "a free item and a quantity of zero",
    },
    {
      args: [
        [
          { name: "cup", price: 4, qty: 3 },
          { name: "cup", price: 4, qty: 2 },
        ],
      ],
      expected: 20,
      label: "the same item on two lines",
    },
  ],
  solution: `function cartTotal(items) {
  let total = 0;
  for (const item of items) {
    total = total + item.price * item.qty;
  }
  return total;
}
`,
  explanation: `Each \`item\` is an object, so \`item.price\` and \`item.qty\` read its properties with dot notation. Multiplication happens before addition, so \`total + item.price * item.qty\` adds the cost of the whole line, not just one item's price.

Starting \`total\` at \`0\` makes an empty cart cost \`0\` without a special case.

Decimal prices can leave tiny rounding noise (\`2.25 * 2 + 3.1 * 3\` may come out as \`13.799999999999999\`). That is how computers store decimals, and the tests allow for it. Round only when you show the number to a person, for example with \`toFixed(2)\`.`,
  alternative: {
    code: `function cartTotal(items) {
  return items.reduce((total, { price, qty }) => total + price * qty, 0);
}
`,
    note: "reduce carries the running total from line to line. Destructuring { price, qty } in the callback's parameter pulls out just the two properties it needs. The 0 is the starting total, so an empty cart gives 0 instead of a TypeError.",
  },
});
