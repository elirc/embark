import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "sum-between",
  track: "debugging-and-testing",
  title: "The total that is one day short",
  difficulty: "easy",
  access: "pro",
  concepts: ["off-by-one", "for-loop", "debugging"],
  statement: `A fitness app stores daily step counts in an array. \`sumBetween(values, start, end)\` should add up \`values[start]\` through \`values[end]\`, **both included**.

People who check the numbers by hand say the total is always too small: it leaves out the last day they asked for. Find the bug and fix it.

\`\`\`js
sumBetween([3, 5, 2, 8], 1, 2);   // 7: values[1] + values[2]
sumBetween([10, 20, 30], 0, 2);   // 60: the whole list
\`\`\`

\`start\` is never bigger than \`end\`, and both are valid indexes.

Before you change anything, trace one call by hand: which values of \`i\` does the loop visit for \`sumBetween([3, 5, 2, 8], 1, 2)\`?`,
  functionName: "sumBetween",
  starter: `function sumBetween(values, start, end) {
  let total = 0;
  for (let i = start; i < end; i += 1) {
    total += values[i];
  }
  return total;
}
`,
  visibleTests: [
    { args: [[3, 5, 2, 8], 1, 2], expected: 7 },
    { args: [[10, 20, 30], 0, 2], expected: 60 },
  ],
  hiddenTests: [
    { args: [[4, 9, 1], 1, 1], expected: 9, label: "start and end are the same index" },
    { args: [[7], 0, 0], expected: 7, label: "a list with one value" },
    { args: [[1, 2, 3, 4, 5], 0, 4], expected: 15, label: "from the first index to the last" },
    { args: [[-2, 6, -1, 3], 1, 3], expected: 8, label: "negative values" },
    { args: [[5, 5, 5, 5, 5, 5], 2, 3], expected: 10, label: "a slice in the middle" },
  ],
  solution: `function sumBetween(values, start, end) {
  let total = 0;
  for (let i = start; i <= end; i += 1) {
    total += values[i];
  }
  return total;
}
`,
  explanation: `This is an **off-by-one error**: the loop runs one time too few. With \`i < end\`, the loop stops **before** \`i\` reaches \`end\`, so \`values[end]\` is never added. For \`sumBetween([3, 5, 2, 8], 1, 2)\` the loop visits only \`i = 1\` and returns \`5\`.

The words "both included" are the clue: when the last index belongs in the range, the condition is \`i <= end\`.

A quick way to catch this kind of bug is to test the **edges**:

- \`start\` and \`end\` the same: the answer must be that one value, not \`0\`;
- the very first and very last index: the answer must be the sum of the whole list.

Edge cases like these are where loops go wrong most often, so put them in your tests first.`,
  alternative: {
    code: `function sumBetween(values, start, end) {
  return values.slice(start, end + 1).reduce((total, value) => total + value, 0);
}
`,
    note: "slice(start, end) leaves out the item at end, the same rule as i < end. Asking for end + 1 includes it. The 0 at the end of reduce is the starting total.",
  },
});
