import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "remove-at",
  track: "arrays-and-objects",
  title: "Remove one position",
  difficulty: "easy",
  access: "pro",
  concepts: ["arrays", "filter", "indexes", "copying"],
  statement: `Write \`removeAt(items, index)\` so it returns a **new** array with the item at position \`index\` left out. \`items\` itself must not change: other parts of the program still use it.

| Call | Returns |
| --- | --- |
| \`removeAt(["a", "b", "c"], 1)\` | \`["a", "c"]\` |
| \`removeAt([1, 2, 3], 0)\` | \`[2, 3]\` |
| \`removeAt([1, 2, 3], 2)\` | \`[1, 2]\` |

When \`index\` is not a position in the array (negative, or past the end), nothing is removed: return a copy of the whole array. Only the item at that **position** goes, even if other items are equal to it.`,
  functionName: "removeAt",
  starter: `function removeAt(items, index) {
  // 1. Build a new array.
  // 2. Keep every item whose position is not index.
  return items;
}
`,
  visibleTests: [
    { args: [["a", "b", "c"], 1], expected: ["a", "c"] },
    { args: [[1, 2, 3], 0], expected: [2, 3] },
    { args: [[1, 2, 3], 2], expected: [1, 2] },
  ],
  hiddenTests: [
    { args: [[1, 2, 3], 3], expected: [1, 2, 3], label: "an index past the end" },
    { args: [[1, 2, 3], -1], expected: [1, 2, 3], label: "a negative index removes nothing" },
    { args: [[1, 1, 1], 1], expected: [1, 1], label: "equal items: only one goes" },
    { args: [["x"], 0], expected: [], label: "removing the only item" },
    { args: [[], 0], expected: [], label: "an empty array" },
  ],
  solution: `function removeAt(items, index) {
  return items.filter((item, position) => position !== index);
}
`,
  explanation: `\`filter\` builds a new array and never changes the old one. Its callback receives each item **and its position**, so keeping every position except \`index\` removes exactly one item. A position that does not exist never matches, so a copy comes back.

Two common shortcuts go wrong. \`items.splice(index, 1)\` changes \`items\` itself, and treats \`-1\` as "the last item". Filtering by value, \`item !== items[index]\`, removes **every** equal item, so \`[1, 1, 1]\` becomes \`[]\`.`,
  alternative: {
    code: `function removeAt(items, index) {
  if (index < 0 || index >= items.length) {
    return [...items];
  }
  return [...items.slice(0, index), ...items.slice(index + 1)];
}
`,
    note: "Copy the part before index and the part after it, and spread both into one new array. The guard matters: slice reads negative numbers from the end, so without it -1 would duplicate items instead of removing none.",
  },
});
