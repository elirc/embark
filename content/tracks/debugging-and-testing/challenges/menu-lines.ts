import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "menu-lines",
  track: "debugging-and-testing",
  title: "A menu full of undefined",
  difficulty: "easy",
  access: "pro",
  concepts: ["array-map", "return-values", "arrow-functions", "debugging"],
  statement: `A café prints its menu from a list of items. Each item has a \`name\` and a price in \`cents\`. \`menuLines(items)\` should return one line of text per item: the name, a colon and a space, then the price in euros with two decimals.

\`\`\`js
menuLines([{ name: "Tea", cents: 250 }, { name: "Cake", cents: 399 }]);
// ["Tea: 2.50", "Cake: 3.99"]
\`\`\`

The function runs without any error, but every line on the printed menu says \`undefined\`. Find the bug and fix it.

A good first step: put \`console.log\` inside the callback to check that it runs and builds the right text. If the text is right there, ask what the callback gives back to \`map\`.`,
  functionName: "menuLines",
  starter: `function menuLines(items) {
  return items.map((item) => {
    \`\${item.name}: \${(item.cents / 100).toFixed(2)}\`;
  });
}
`,
  visibleTests: [
    {
      args: [
        [
          { name: "Tea", cents: 250 },
          { name: "Cake", cents: 399 },
        ],
      ],
      expected: ["Tea: 2.50", "Cake: 3.99"],
    },
    { args: [[{ name: "Water", cents: 0 }]], expected: ["Water: 0.00"] },
  ],
  hiddenTests: [
    { args: [[]], expected: [], label: "an empty menu" },
    { args: [[{ name: "Soup", cents: 1200 }]], expected: ["Soup: 12.00"], label: "whole euros" },
    { args: [[{ name: "Mint", cents: 5 }]], expected: ["Mint: 0.05"], label: "a few cents" },
    {
      args: [
        [
          { name: "Bagel", cents: 180 },
          { name: "Juice", cents: 325 },
          { name: "Fruit salad", cents: 455 },
        ],
      ],
      expected: ["Bagel: 1.80", "Juice: 3.25", "Fruit salad: 4.55"],
      label: "three items, in order",
    },
  ],
  solution: `function menuLines(items) {
  return items.map((item) => {
    return \`\${item.name}: \${(item.cents / 100).toFixed(2)}\`;
  });
}
`,
  explanation: `\`map\` builds its new array from whatever the callback **returns**. The callback had curly braces, so it is a block body: it builds the text, throws it away, and then reaches the end of the block. A function that ends without \`return\` returns \`undefined\`, so the new array was \`[undefined, undefined]\`.

There are two ways to fix it:

- keep the braces and add \`return\` in front of the template literal;
- drop the braces, so the arrow function has an expression body and returns that expression by itself.

This bug gives no error message, which is what makes it slow to find. When a result is \`undefined\` but the code that builds the value looks right, check that the value is actually returned. A \`console.log\` of the callback's result, not just of the text inside it, shows the difference.`,
  alternative: {
    code: `function menuLines(items) {
  return items.map((item) => \`\${item.name}: \${(item.cents / 100).toFixed(2)}\`);
}
`,
    note: "Without curly braces, an arrow function returns its expression. Use braces (and return) when the callback needs several lines.",
  },
});
