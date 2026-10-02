import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "in-range",
  track: "decisions-and-loops",
  title: "Inside the range",
  difficulty: "easy",
  access: "pro",
  concepts: ["comparison-operators", "logical-operators", "booleans"],
  statement: `Finish the function \`isBetween(value, low, high)\` so it returns \`true\` when \`value\` is at least \`low\` and at most \`high\`, and \`false\` otherwise. Both edges count as inside.

| Call | Returns |
| --- | --- |
| \`isBetween(5, 1, 10)\` | \`true\` |
| \`isBetween(12, 1, 10)\` | \`false\` |
| \`isBetween(1, 1, 10)\` | \`true\` |

\`low\` is never greater than \`high\`. The numbers can be negative or have decimals.

The starter code looks like the way you would write it in a maths class, but it gets some answers wrong. Find out why, then fix it.`,
  functionName: "isBetween",
  starter: `function isBetween(value, low, high) {
  return low <= value <= high;
}
`,
  visibleTests: [
    { args: [5, 1, 10], expected: true },
    { args: [12, 1, 10], expected: false },
    { args: [1, 1, 10], expected: true },
  ],
  hiddenTests: [
    { args: [10, 1, 10], expected: true, label: "the top edge counts as inside" },
    { args: [0, 1, 10], expected: false, label: "just below the range" },
    { args: [-5, -10, -1], expected: true, label: "a range of negative numbers" },
    { args: [-11, -10, -1], expected: false, label: "below a negative range" },
    { args: [2.5, 2, 3], expected: true, label: "a decimal inside the range" },
  ],
  solution: `function isBetween(value, low, high) {
  return value >= low && value <= high;
}
`,
  explanation: `JavaScript reads \`low <= value <= high\` from left to right, one comparison at a time. For \`isBetween(12, 1, 10)\`:

1. \`1 <= 12\` is \`true\`.
2. That leaves \`true <= 10\`. To compare a boolean with a number, JavaScript turns \`true\` into \`1\`, and \`1 <= 10\` is \`true\`.

So the starter says 12 is between 1 and 10. The fix is two separate comparisons joined with \`&&\` (and): \`value >= low && value <= high\` is \`true\` only when both halves are \`true\`. The comparisons already give a boolean, so the function can return the result directly, with no \`if\`.`,
  alternative: {
    code: `function isBetween(value, low, high) {
  const outside = value < low || value > high;
  return !outside;
}
`,
    note: "Turn the question around: a value is outside when it is below low or above high. The ! (not) operator flips that boolean, so the function returns true exactly when the value is not outside.",
  },
});
