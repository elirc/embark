import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "list-changes",
  track: "arrays-and-objects",
  title: "What changed in the list?",
  difficulty: "medium",
  access: "pro",
  concepts: ["arrays", "sets", "filter", "objects", "unique-values"],
  statement: `A shared shopping list syncs between two phones. To show what changed, compare the old list with the new one.

Write \`changes(before, after)\` so it returns an object with two arrays:

- \`added\`: items in \`after\` that are not in \`before\`;
- \`removed\`: items in \`before\` that are not in \`after\`.

Each array keeps the order in which its items first appear, and lists each item only once.

| Call | Returns |
| --- | --- |
| \`changes(["milk", "eggs", "rice"], ["eggs", "rice", "tea"])\` | \`{ added: ["tea"], removed: ["milk"] }\` |
| \`changes([], ["jam"])\` | \`{ added: ["jam"], removed: [] }\` |
| \`changes(["oats"], ["oats"])\` | \`{ added: [], removed: [] }\` |

Items are compared exactly, so \`"Tea"\` and \`"tea"\` are different items. Moving an item to a new place in the list is not a change.`,
  functionName: "changes",
  starter: `function changes(before, after) {
  // 1. Find the items of after that before does not have.
  // 2. Find the items of before that after does not have.
  // 3. List each item only once.
  return { added: after, removed: [] };
}
`,
  visibleTests: [
    {
      args: [
        ["milk", "eggs", "rice"],
        ["eggs", "rice", "tea"],
      ],
      expected: { added: ["tea"], removed: ["milk"] },
    },
    { args: [[], ["jam"]], expected: { added: ["jam"], removed: [] } },
    { args: [["oats"], ["oats"]], expected: { added: [], removed: [] } },
  ],
  hiddenTests: [
    { args: [[], []], expected: { added: [], removed: [] }, label: "two empty lists" },
    {
      args: [["a", "b"], ["b", "a"]],
      expected: { added: [], removed: [] },
      label: "only the order changed",
    },
    {
      args: [["a"], ["b", "b", "a"]],
      expected: { added: ["b"], removed: [] },
      label: "an added item appears twice",
    },
    {
      args: [["x", "y", "x"], []],
      expected: { added: [], removed: ["x", "y"] },
      label: "a removed item appeared twice",
    },
    {
      args: [[], ["z", "y", "x"]],
      expected: { added: ["z", "y", "x"], removed: [] },
      label: "added items keep their order",
    },
    {
      args: [["Tea"], ["tea"]],
      expected: { added: ["tea"], removed: ["Tea"] },
      label: "capitals matter",
    },
    {
      args: [
        [1, 2, 3],
        [3, 4, 5, 1],
      ],
      expected: { added: [4, 5], removed: [2] },
      label: "numbers",
    },
  ],
  solution: `function onlyIn(list, other) {
  const otherSet = new Set(other);
  return [...new Set(list.filter((item) => !otherSet.has(item)))];
}

function changes(before, after) {
  return { added: onlyIn(after, before), removed: onlyIn(before, after) };
}
`,
  explanation: `Both arrays answer the same question with the lists swapped, "what is in this list but not that one?", so one helper, \`onlyIn\`, serves both.

- \`new Set(other)\` makes lookups fast: \`has\` checks membership without scanning the whole list each time, as \`includes\` would.
- \`filter\` keeps the items the other list lacks, in their original order.
- \`[...new Set(...)]\` removes repeats and keeps the first appearance of each, so an item added twice is listed once.

Forgetting that last step passes most tests and then reports \`["b", "b"]\` when an item was added twice.`,
  alternative: {
    code: `function changes(before, after) {
  const added = [];
  const removed = [];
  for (const item of after) {
    if (!before.includes(item) && !added.includes(item)) {
      added.push(item);
    }
  }
  for (const item of before) {
    if (!after.includes(item) && !removed.includes(item)) {
      removed.push(item);
    }
  }
  return { added, removed };
}
`,
    note: "Two loops with includes do the same job and read plainly. Each includes scans a whole list, so for long lists the Set version is much faster.",
  },
});
