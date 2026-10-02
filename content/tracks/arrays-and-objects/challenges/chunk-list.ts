import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "chunk-list",
  track: "arrays-and-objects",
  title: "Chunk a list",
  difficulty: "medium",
  access: "pro",
  concepts: ["arrays", "slice", "nested-arrays", "for-loops"],
  statement: `Write \`chunk(items, size)\` so it splits an array into smaller arrays of \`size\` items each, in order. The last group may be shorter when the items do not divide evenly. \`size\` is always 1 or more.

| Call | Returns |
| --- | --- |
| \`chunk([1, 2, 3, 4, 5], 2)\` | \`[[1, 2], [3, 4], [5]]\` |
| \`chunk(["a", "b", "c"], 3)\` | \`[["a", "b", "c"]]\` |
| \`chunk([], 2)\` | \`[]\` |

\`items.slice(start, end)\` copies the items from index \`start\` up to, but not including, \`end\`. It stops quietly at the end of the array if \`end\` is past it.`,
  functionName: "chunk",
  starter: `function chunk(items, size) {
  const groups = [];
  // Take size items at a time with slice: start at 0, then size, then 2 * size, ...
  return groups;
}
`,
  visibleTests: [
    {
      args: [[1, 2, 3, 4, 5], 2],
      expected: [[1, 2], [3, 4], [5]],
    },
    { args: [["a", "b", "c"], 3], expected: [["a", "b", "c"]] },
    { args: [[], 2], expected: [] },
  ],
  hiddenTests: [
    { args: [[1, 2, 3], 1], expected: [[1], [2], [3]], label: "groups of one" },
    { args: [[1, 2], 5], expected: [[1, 2]], label: "size larger than the array" },
    {
      args: [[1, 2, 3, 4, 5, 6], 3],
      expected: [
        [1, 2, 3],
        [4, 5, 6],
      ],
      label: "divides evenly, so no empty group at the end",
    },
    {
      args: [["mon", "tue", "wed", "thu", "fri", "sat", "sun"], 3],
      expected: [["mon", "tue", "wed"], ["thu", "fri", "sat"], ["sun"]],
      label: "a week in groups of three",
    },
  ],
  solution: `function chunk(items, size) {
  const groups = [];
  for (let start = 0; start < items.length; start += size) {
    groups.push(items.slice(start, start + size));
  }
  return groups;
}
`,
  explanation: `The loop counts in steps of \`size\`: \`start\` is 0, then \`size\`, then \`2 * size\`, and so on, so each pass begins where the last group ended. \`slice(start, start + size)\` copies one group, and the result is a **nested array**: an array whose items are arrays.

The condition \`start < items.length\` stops before an empty group is made, which is why \`[1, 2, 3, 4, 5, 6]\` in threes gives two groups, not three. When fewer than \`size\` items are left, \`slice\` simply returns what is there, so the short last group needs no special case.

\`slice\` copies, so \`items\` itself is never changed.`,
  alternative: {
    code: `function chunk(items, size) {
  const groups = [];
  let current = [];
  for (const item of items) {
    current.push(item);
    if (current.length === size) {
      groups.push(current);
      current = [];
    }
  }
  if (current.length > 0) {
    groups.push(current);
  }
  return groups;
}
`,
    note: "Fill one group item by item and push it when it is full, then start a fresh array. After the loop, a part-filled group is still waiting, so push it too, but only when it is not empty.",
  },
});
