import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "boxes-needed",
  track: "first-steps",
  title: "How many boxes?",
  difficulty: "easy",
  access: "free",
  concepts: ["numbers", "arithmetic", "rounding", "math-helpers"],
  statement: `You are packing \`items\` into boxes that each hold \`perBox\` items. A box that is only partly full still counts as a box.

Finish the function \`boxesNeeded(items, perBox)\` so it returns how many boxes you need.

| Call | Returns |
| --- | --- |
| \`boxesNeeded(10, 4)\` | \`3\` |
| \`boxesNeeded(8, 4)\` | \`2\` |
| \`boxesNeeded(1, 6)\` | \`1\` |

Both numbers are whole numbers. \`items\` is 0 or more, and \`perBox\` is at least 1.`,
  functionName: "boxesNeeded",
  starter: `function boxesNeeded(items, perBox) {
  // 1. Divide the items by how many fit in one box.
  // 2. Round so that a part-full box still counts.
  return items / perBox;
}
`,
  visibleTests: [
    { args: [10, 4], expected: 3 },
    { args: [8, 4], expected: 2 },
    { args: [1, 6], expected: 1 },
  ],
  hiddenTests: [
    { args: [0, 5], expected: 0, label: "nothing to pack" },
    { args: [12, 12], expected: 1, label: "exactly one full box" },
    { args: [13, 12], expected: 2, label: "one item more than a box holds" },
    { args: [100, 1], expected: 100, label: "one item per box" },
    { args: [99, 10], expected: 10, label: "the last box is nearly full" },
  ],
  solution: `function boxesNeeded(items, perBox) {
  return Math.ceil(items / perBox);
}
`,
  explanation: `\`items / perBox\` can be a decimal: \`10 / 4\` is \`2.5\`. Half a box is still a box, so the answer must round **up**. \`Math.ceil\` always rounds up to the next whole number, and leaves whole numbers alone.

\`Math.round\` looks right for \`2.5\`, but it rounds \`13 / 12\` (about \`1.08\`) down to \`1\`, leaving one item without a box. \`Math.floor\` always rounds down, so it drops the part-full box every time.`,
  alternative: {
    code: `function boxesNeeded(items, perBox) {
  return Math.floor((items + perBox - 1) / perBox);
}
`,
    note: "Adding one box's worth minus one before rounding down pushes any part-full box past the next whole number, while full boxes stay where they were. It is a well-known trick, but Math.ceil says what it means.",
  },
});
