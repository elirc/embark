import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "percent-change",
  track: "first-steps",
  title: "Percentage change",
  difficulty: "medium",
  access: "free",
  concepts: ["numbers", "arithmetic", "rounding", "operator-precedence"],
  statement: `A price goes from \`before\` to \`after\`. The **percentage change** says how big the change is compared with where it started: the difference, divided by \`before\`, times 100. A rise is positive and a fall is negative.

Finish the function \`percentChange(before, after)\` so it returns the percentage change, rounded to the nearest whole number.

| Call | Returns |
| --- | --- |
| \`percentChange(50, 75)\` | \`50\` |
| \`percentChange(200, 150)\` | \`-25\` |
| \`percentChange(80, 80)\` | \`0\` |

\`before\` is never 0.`,
  functionName: "percentChange",
  starter: `function percentChange(before, after) {
  // 1. Work out how much the value changed.
  // 2. Compare that with where it started, as a percentage.
  // 3. Round to a whole number.
  return after - before;
}
`,
  visibleTests: [
    { args: [50, 75], expected: 50 },
    { args: [200, 150], expected: -25 },
    { args: [80, 80], expected: 0 },
  ],
  hiddenTests: [
    { args: [3, 4], expected: 33, label: "rounds down" },
    { args: [3, 5], expected: 67, label: "rounds up" },
    { args: [6, 5], expected: -17, label: "a small fall that needs rounding" },
    { args: [10, 0], expected: -100, label: "falls all the way to zero" },
    { args: [1, 10], expected: 900, label: "a large rise" },
    { args: [0.5, 0.75], expected: 50, label: "decimal values" },
  ],
  solution: `function percentChange(before, after) {
  const change = after - before;
  return Math.round((change / before) * 100);
}
`,
  explanation: `Always divide by the **starting** value. Going from 50 to 75 is a change of 25, and 25 out of 50 is half, so 50 percent. Dividing by \`after\` instead gives 25 out of 75, about 33 percent, which answers a different question.

\`Math.round\` comes last, after multiplying by 100. Rounding \`change / before\` first would round \`0.333\` to \`0\` and lose the answer.`,
  alternative: {
    code: `function percentChange(before, after) {
  return Math.round((after / before) * 100) - 100;
}
`,
    note: "after / before * 100 says what percentage of the start you ended at (150 for a rise of half). Taking away the 100 percent you started with leaves the change. Taking a whole number away after rounding does not change the rounding.",
  },
});
