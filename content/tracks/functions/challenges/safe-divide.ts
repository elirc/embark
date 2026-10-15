import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "safe-divide",
  track: "functions",
  title: "Divide safely",
  difficulty: "easy",
  access: "pro",
  concepts: ["functions", "default-parameters", "early-return", "conditionals"],
  statement: `Dividing by zero in JavaScript does not stop the program. It quietly gives \`Infinity\` (or \`NaN\` for \`0 / 0\`), which then spreads through every later sum.

Finish the function \`safeDivide(a, b, fallback)\` so it returns \`a / b\`, except when \`b\` is \`0\`: then it returns \`fallback\` instead. When the caller leaves \`fallback\` out, it is \`0\`.

| Call | Returns |
| --- | --- |
| \`safeDivide(10, 2)\` | \`5\` |
| \`safeDivide(7, 0)\` | \`0\` |
| \`safeDivide(7, 0, -1)\` | \`-1\` |

\`fallback\` can be any value, such as \`null\` or a piece of text.`,
  functionName: "safeDivide",
  starter: `// 1. Give fallback a default value of 0.
// 2. If b is 0, return fallback straight away.
// 3. Otherwise return the division.
function safeDivide(a, b, fallback) {
  return a / b;
}
`,
  visibleTests: [
    { args: [10, 2], expected: 5 },
    { args: [7, 0], expected: 0 },
    { args: [7, 0, -1], expected: -1 },
  ],
  hiddenTests: [
    { args: [0, 5, -1], expected: 0, label: "zero divided by something is a real answer" },
    { args: [1, 4], expected: 0.25, label: "a decimal answer" },
    { args: [-9, 3], expected: -3, label: "a negative answer" },
    { args: [0, 0], expected: 0, label: "zero divided by zero" },
    { args: [5, 0, null], expected: null, label: "a fallback of null" },
    { args: [3, 0, "n/a"], expected: "n/a", label: "a fallback of text" },
  ],
  solution: `function safeDivide(a, b, fallback = 0) {
  if (b === 0) {
    return fallback;
  }
  return a / b;
}
`,
  explanation: `Check the **cause**, not the result. \`b === 0\` is the one case that goes wrong, so it gets an early \`return\`, and the last line only runs for safe divisions.

A tempting shortcut is \`return a / b || fallback\`. It does catch \`NaN\`, but \`Infinity\` is truthy and slips through, and \`0 / 5\` is \`0\`, which is falsy, so a perfectly good answer of zero is replaced by the fallback.

The default \`fallback = 0\` only applies when the argument is left out. Passing \`null\` really does give back \`null\`.`,
  alternative: {
    code: `const safeDivide = (a, b, fallback = 0) => (b === 0 ? fallback : a / b);
`,
    note: "An arrow function with the conditional operator fits the whole decision in one expression. Default parameters work in arrow functions too.",
  },
});
