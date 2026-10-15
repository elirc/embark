import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "clamp-number",
  track: "first-steps",
  title: "Keep a number in bounds",
  difficulty: "medium",
  access: "free",
  concepts: ["numbers", "math-helpers", "function-calls"],
  statement: `A volume control only goes from \`low\` to \`high\`. Any number below the range becomes \`low\`, any number above it becomes \`high\`, and a number inside the range stays as it is. This is called **clamping**.

Finish the function \`clamp(n, low, high)\` so it returns \`n\` clamped to the range.

| Call | Returns |
| --- | --- |
| \`clamp(5, 0, 10)\` | \`5\` |
| \`clamp(-3, 0, 10)\` | \`0\` |
| \`clamp(42, 0, 10)\` | \`10\` |

\`low\` is never larger than \`high\`. You can do this with \`Math.max\` and \`Math.min\` alone: \`Math.max\` gives back the larger of its arguments, and \`Math.min\` the smaller.`,
  functionName: "clamp",
  starter: `function clamp(n, low, high) {
  // 1. Stop n from going below low.
  // 2. Stop the result from going above high.
  return n;
}
`,
  visibleTests: [
    { args: [5, 0, 10], expected: 5 },
    { args: [-3, 0, 10], expected: 0 },
    { args: [42, 0, 10], expected: 10 },
  ],
  hiddenTests: [
    { args: [0, 0, 10], expected: 0, label: "exactly on the lower edge" },
    { args: [10, 0, 10], expected: 10, label: "exactly on the upper edge" },
    { args: [-7, -10, -5], expected: -7, label: "inside a range of negatives" },
    { args: [-20, -10, -5], expected: -10, label: "below a range of negatives" },
    { args: [2.5, 1, 2], expected: 2, label: "decimals" },
    { args: [8, 3, 3], expected: 3, label: "a range of one number" },
  ],
  solution: `function clamp(n, low, high) {
  const notTooLow = Math.max(n, low);
  return Math.min(notTooLow, high);
}
`,
  explanation: `It feels backwards, but the **lower** limit uses \`Math.max\`. \`Math.max(n, low)\` picks whichever is larger, so anything below \`low\` is replaced by \`low\`, and anything above it is kept. Then \`Math.min(..., high)\` does the same job at the top.

Swapping them is the classic mistake: \`Math.min(n, low)\` keeps the **smaller** value, which drags every number down to \`low\` or below.`,
  alternative: {
    code: `function clamp(n, low, high) {
  return Math.max(low, Math.min(n, high));
}
`,
    note: "The two steps work in either order: cap the top first with Math.min, then lift the bottom with Math.max. Nesting the calls fits it on one line.",
  },
});
