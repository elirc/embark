import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "common-items",
  track: "arrays-and-objects",
  title: "Items in common",
  difficulty: "medium",
  access: "pro",
  concepts: ["arrays", "sets", "for-of", "includes"],
  statement: `Write \`common(a, b)\` so it returns a new array of the values that appear in **both** arrays.

- Keep the order in which the values appear in \`a\`.
- List each value once, even if it appears several times.
- Values match only when they are strictly equal, so \`5\` and \`"5"\` do not match.

| Call | Returns |
| --- | --- |
| \`common([1, 2, 3, 4], [4, 2, 9])\` | \`[2, 4]\` |
| \`common(["tea", "milk"], ["juice"])\` | \`[]\` |
| \`common([1, 1, 2, 2], [2, 1, 1])\` | \`[1, 2]\` |

A \`Set\` can tell you quickly whether it holds a value: \`new Set(b)\` makes one from an array, and \`set.has(value)\` answers \`true\` or \`false\`.`,
  functionName: "common",
  starter: `function common(a, b) {
  const inB = new Set(b);
  const result = [];
  // Keep each item of a that inB has, but never add the same item twice.
  return result;
}
`,
  visibleTests: [
    {
      args: [
        [1, 2, 3, 4],
        [4, 2, 9],
      ],
      expected: [2, 4],
    },
    { args: [["tea", "milk"], ["juice"]], expected: [] },
    {
      args: [
        [1, 1, 2, 2],
        [2, 1, 1],
      ],
      expected: [1, 2],
    },
  ],
  hiddenTests: [
    { args: [[], [1]], expected: [], label: "the first array is empty" },
    { args: [[3, 4], []], expected: [], label: "the second array is empty" },
    { args: [[5, "5"], ["5"]], expected: ["5"], label: "a number and its text are different" },
    {
      args: [
        ["b", "a", "c"],
        ["c", "b", "a"],
      ],
      expected: ["b", "a", "c"],
      label: "the order follows the first array",
    },
    {
      args: [
        ["x", "y", "x", "z", "y"],
        ["y", "x"],
      ],
      expected: ["x", "y"],
      label: "repeats spread through the first array",
    },
  ],
  solution: `function common(a, b) {
  const inB = new Set(b);
  const added = new Set();
  const result = [];
  for (const item of a) {
    if (inB.has(item) && !added.has(item)) {
      added.add(item);
      result.push(item);
    }
  }
  return result;
}
`,
  explanation: `Two Sets do two jobs. \`inB\` answers "is this value in \`b\`?" and \`added\` answers "have I already put it in the result?". Walking through \`a\` with \`for...of\` keeps \`a\`'s order, and the \`added\` check stops a repeat from going in twice.

A Set compares values the way \`===\` does, so the number \`5\` and the text \`"5"\` stay apart.

\`b.includes(item)\` would give the same answers, but it scans \`b\` from the start every time. \`inB.has(item)\` finds the answer straight away, which matters once the arrays hold thousands of values.`,
  alternative: {
    code: `function common(a, b) {
  return [...new Set(a)].filter((item) => b.includes(item));
}
`,
    note: "Remove the repeats from a first (a Set keeps first-seen order), spread it back into an array, then filter to the values b includes. One line, at the cost of scanning b once per value.",
  },
});
