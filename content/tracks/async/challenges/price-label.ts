import { defineChallenge } from "@/lib/content/define";

const SERVICE = `// A pretend price service. Leave it as it is.
const PRICES = { tea: 250, cake: 375, soup: 600, water: 0 };

function loadPrice(item) {
  return new Promise((resolve, reject) => {
    if (PRICES[item] === undefined) {
      reject(new Error(\`No price for \${item}\`));
    } else {
      resolve(PRICES[item]);
    }
  });
}
`;

export default defineChallenge({
  id: "price-label",
  track: "async",
  title: "A price label from a promise",
  difficulty: "easy",
  access: "pro",
  concepts: ["promises", "promise-chaining", "error-handling"],
  statement: `The starter has a pretend price service: \`loadPrice(item)\` returns a promise of the item's price in cents, such as \`250\` for tea. For an item it does not know, the promise rejects.

Write \`priceLabel(item)\` so it returns a **promise** of a label for a shop shelf:

- When the price loads, the label is the item, a colon and the price in whole units (cents divided by 100) with two decimals: \`"tea: 2.50"\`.
- When the price cannot be loaded, the label is \`"<item>: no price"\`, such as \`"bread: no price"\`. The promise \`priceLabel\` returns never rejects.

| Call | Fulfils with |
| --- | --- |
| \`priceLabel("tea")\` | \`"tea: 2.50"\` |
| \`priceLabel("cake")\` | \`"cake: 3.75"\` |
| \`priceLabel("bread")\` | \`"bread: no price"\` |

\`(375 / 100).toFixed(2)\` gives \`"3.75"\`.`,
  functionName: "priceLabel",
  starter: `function priceLabel(item) {
  loadPrice(item).then((cents) => {
    return \`\${item}: \${(cents / 100).toFixed(2)}\`;
  });
}

${SERVICE}`,
  visibleTests: [
    { args: ["tea"], expected: "tea: 2.50" },
    { args: ["cake"], expected: "cake: 3.75" },
    { args: ["bread"], expected: "bread: no price" },
  ],
  hiddenTests: [
    { args: ["soup"], expected: "soup: 6.00", label: "a round price" },
    { args: ["water"], expected: "water: 0.00", label: "a price of 0 is still a price" },
    { args: ["Tea"], expected: "Tea: no price", label: "names are case-sensitive" },
    { args: ["jam"], expected: "jam: no price", label: "another unknown item" },
  ],
  solution: `function priceLabel(item) {
  return loadPrice(item)
    .then((cents) => \`\${item}: \${(cents / 100).toFixed(2)}\`)
    .catch(() => \`\${item}: no price\`);
}

${SERVICE}`,
  explanation: `The starter has the most common promise mistake: it builds the chain but forgets to **return** it. \`priceLabel\` then returns \`undefined\`, and the code that called it has nothing to wait for. The \`return\` inside the \`.then\` callback only gives the label to the next step of the chain; it does not return from \`priceLabel\`.

The solution returns the whole chain:

1. \`loadPrice(item)\` is a promise of the price.
2. \`.then(...)\` makes a new promise of the label. Its callback runs only if the price loaded.
3. \`.catch(...)\` makes a new promise again. Its callback runs only if something before it rejected, and the value it returns becomes the fulfilled value. So a failure turns into a normal label.

Where you put \`.catch\` matters. At the end, it also catches an error thrown inside the \`.then\` callback. Put before \`.then\`, its label would be passed to \`.then\` as if it were a price.

\`PRICES.water\` is \`0\`, which is falsy, so the service checks \`=== undefined\` rather than \`!PRICES[item]\`.`,
  alternative: {
    code: `async function priceLabel(item) {
  try {
    const cents = await loadPrice(item);
    return \`\${item}: \${(cents / 100).toFixed(2)}\`;
  } catch (error) {
    return \`\${item}: no price\`;
  }
}

${SERVICE}`,
    note: "An async function always returns a promise, so the return problem cannot happen. await pauses until the price loads; if the promise rejects, await throws and the catch block makes the fallback label.",
  },
});
