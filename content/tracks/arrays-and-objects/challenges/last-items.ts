import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "last-items",
  track: "arrays-and-objects",
  title: "The last few items",
  difficulty: "easy",
  access: "pro",
  concepts: ["arrays", "slice", "indexes", "array-length"],
  statement: `A chat window shows only the most recent messages. Write \`lastItems(items, n)\` so it returns a new array with the last \`n\` items of \`items\`, in their original order.

| Call | Returns |
| --- | --- |
| \`lastItems([1, 2, 3, 4, 5], 2)\` | \`[4, 5]\` |
| \`lastItems(["a", "b"], 5)\` | \`["a", "b"]\` |
| \`lastItems([7, 8, 9], 1)\` | \`[9]\` |

\`n\` is a whole number, 0 or more. When \`n\` is larger than the array, return every item. When \`n\` is 0, return an empty array. Do not change \`items\`.`,
  functionName: "lastItems",
  starter: `function lastItems(items, n) {
  // 1. Work out the index where the last n items start.
  // 2. Copy from there to the end.
  return items;
}
`,
  visibleTests: [
    { args: [[1, 2, 3, 4, 5], 2], expected: [4, 5] },
    { args: [["a", "b"], 5], expected: ["a", "b"] },
    { args: [[7, 8, 9], 1], expected: [9] },
  ],
  hiddenTests: [
    { args: [[1, 2, 3], 0], expected: [], label: "zero items" },
    { args: [[], 3], expected: [], label: "an empty array" },
    { args: [[1, 2, 3], 3], expected: [1, 2, 3], label: "exactly as many as there are" },
    { args: [["x"], 1], expected: ["x"], label: "one item, asked for one" },
    { args: [[[1], [2], [3]], 2], expected: [[2], [3]], label: "items that are arrays" },
  ],
  solution: `function lastItems(items, n) {
  const start = Math.max(items.length - n, 0);
  return items.slice(start);
}
`,
  explanation: `\`slice(start)\` copies from \`start\` to the end without changing the array. The last \`n\` items start at \`items.length - n\`. When \`n\` is larger than the array that index is negative, so \`Math.max(..., 0)\` keeps it at the start.

The tempting one-liner is \`items.slice(-n)\`, because a negative start counts back from the end. It is right every time except one: \`-0\` is just \`0\`, so \`slice(-0)\` copies the **whole** array when you asked for none.`,
  alternative: {
    code: `function lastItems(items, n) {
  if (n === 0) {
    return [];
  }
  return items.slice(-n);
}
`,
    note: "Keep the short negative slice, and handle the one case it gets wrong before it runs. slice(-n) already copes with n larger than the array: it simply starts at the beginning.",
  },
});
