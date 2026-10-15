import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "distance-apart",
  track: "first-steps",
  title: "How far apart?",
  difficulty: "easy",
  access: "free",
  concepts: ["numbers", "arithmetic", "math-helpers"],
  statement: `Picture two numbers on a number line. The distance between them is how many steps you take to walk from one to the other. A distance is never negative.

Finish the function \`distanceApart(a, b)\` so it returns the distance between \`a\` and \`b\`.

| Call | Returns |
| --- | --- |
| \`distanceApart(3, 10)\` | \`7\` |
| \`distanceApart(10, 3)\` | \`7\` |
| \`distanceApart(-2, 5)\` | \`7\` |

\`Math.abs(n)\` gives back \`n\` without its minus sign: \`Math.abs(-4)\` is \`4\` and \`Math.abs(4)\` is \`4\`.`,
  functionName: "distanceApart",
  starter: `function distanceApart(a, b) {
  // 1. Subtract one number from the other.
  // 2. Make sure the answer is never negative.
  return b - a;
}
`,
  visibleTests: [
    { args: [3, 10], expected: 7 },
    { args: [10, 3], expected: 7 },
    { args: [-2, 5], expected: 7 },
  ],
  hiddenTests: [
    { args: [4, 4], expected: 0, label: "the same number twice" },
    { args: [-8, -3], expected: 5, label: "both negative" },
    { args: [0, -6], expected: 6, label: "zero and a negative" },
    { args: [2.5, 1], expected: 1.5, label: "decimals" },
    { args: [-100, 100], expected: 200, label: "far apart on either side of zero" },
  ],
  solution: `function distanceApart(a, b) {
  return Math.abs(a - b);
}
`,
  explanation: `\`a - b\` is the right size but can have the wrong sign: \`10 - 3\` is \`7\`, while \`3 - 10\` is \`-7\`. \`Math.abs\` removes the sign, so the order of the two numbers no longer matters.

The classic mistake is to always write \`b - a\`, which only works when \`b\` is the larger number.`,
  alternative: {
    code: `function distanceApart(a, b) {
  return Math.max(a, b) - Math.min(a, b);
}
`,
    note: "Taking the smaller number away from the larger one always gives a result of 0 or more, so no sign needs removing.",
  },
});
