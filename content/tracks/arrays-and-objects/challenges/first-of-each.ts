import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "first-of-each",
  track: "arrays-and-objects",
  title: "First of each",
  difficulty: "easy",
  access: "pro",
  concepts: ["arrays", "for-of", "includes", "sets"],
  statement: `Write \`unique(items)\` so it returns a new array with every repeat removed. Keep the **first** time each value appears, in the order they first appear.

| Call | Returns |
| --- | --- |
| \`unique([3, 1, 3, 2, 1])\` | \`[3, 1, 2]\` |
| \`unique(["red", "blue", "red"])\` | \`["red", "blue"]\` |

Two values are repeats only when they are strictly equal (\`===\`). So \`"a"\` and \`"A"\` are different, and so are the number \`1\` and the text \`"1"\`.`,
  functionName: "unique",
  starter: `function unique(items) {
  const seen = [];
  for (const item of items) {
    // Add item to seen, unless seen already has it.
  }
  return seen;
}
`,
  visibleTests: [
    { args: [[3, 1, 3, 2, 1]], expected: [3, 1, 2] },
    { args: [["red", "blue", "red"]], expected: ["red", "blue"] },
  ],
  hiddenTests: [
    { args: [[]], expected: [], label: "an empty array" },
    { args: [[5, 5, 5]], expected: [5], label: "the same value three times" },
    { args: [["a", "A", "a"]], expected: ["a", "A"], label: "capitals make a different value" },
    { args: [[1, "1", 1]], expected: [1, "1"], label: "a number and its text are different" },
    { args: [[4, 3, 2, 1]], expected: [4, 3, 2, 1], label: "no repeats at all" },
  ],
  solution: `function unique(items) {
  const seen = [];
  for (const item of items) {
    if (!seen.includes(item)) {
      seen.push(item);
    }
  }
  return seen;
}
`,
  explanation: `\`seen\` collects the values you have already met. For each item, \`seen.includes(item)\` answers "have I had this one before?"; only a new value is pushed. Because you push in the order you meet them, each value lands where it **first** appeared.

\`includes\` compares with strict equality, which is why \`1\` and \`"1"\` both stay. Sorting first and then dropping neighbours would also remove repeats, but it would lose the original order.`,
  alternative: {
    code: `function unique(items) {
  return [...new Set(items)];
}
`,
    note: "A Set holds each value at most once and remembers the order values were first added. Spreading it into [ ] turns it back into an array. It is shorter, and for long arrays faster, because a Set checks membership without scanning a list.",
  },
});
