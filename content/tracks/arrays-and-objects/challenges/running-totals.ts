import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "running-totals",
  track: "arrays-and-objects",
  title: "Running totals",
  difficulty: "medium",
  access: "pro",
  concepts: ["arrays", "map", "accumulator", "reduce"],
  statement: `A bank statement shows the balance after every payment. Write \`runningTotals(amounts)\` so it returns a new array of the same length, where each item is the total of all the amounts up to and including that position.

| Call | Returns |
| --- | --- |
| \`runningTotals([1, 2, 3, 4])\` | \`[1, 3, 6, 10]\` |
| \`runningTotals([5])\` | \`[5]\` |
| \`runningTotals([])\` | \`[]\` |

Amounts can be negative (money going out) or decimals.`,
  functionName: "runningTotals",
  starter: `function runningTotals(amounts) {
  // 1. Keep a total that starts at 0.
  // 2. For each amount, add it to the total.
  // 3. Record the total after each step.
  return amounts;
}
`,
  visibleTests: [
    { args: [[1, 2, 3, 4]], expected: [1, 3, 6, 10] },
    { args: [[5]], expected: [5] },
    { args: [[]], expected: [] },
  ],
  hiddenTests: [
    { args: [[-1, 1, -1, 1]], expected: [-1, 0, -1, 0], label: "amounts going in and out" },
    { args: [[0, 0, 0]], expected: [0, 0, 0], label: "all zero" },
    { args: [[10, -20, 5]], expected: [10, -10, -5], label: "the total goes below zero" },
    { args: [[0.1, 0.2, 0.3]], expected: [0.1, 0.3, 0.6], label: "decimals" },
    { args: [[100, 0, 0, 1]], expected: [100, 100, 100, 101], label: "zeros keep the total" },
  ],
  solution: `function runningTotals(amounts) {
  let total = 0;
  return amounts.map((amount) => {
    total = total + amount;
    return total;
  });
}
`,
  explanation: `\`map\` gives one output per input, which is the shape you want. The trick is the variable **outside** the callback: \`total\` survives from one call to the next, so each call adds its amount to everything before it.

Adding each amount to only the one before it, \`amount + amounts[i - 1]\`, looks similar but gives pair sums: \`[1, 3, 5, 7]\` instead of \`[1, 3, 6, 10]\`.`,
  alternative: {
    code: `function runningTotals(amounts) {
  return amounts.reduce((totals, amount) => {
    const before = totals.length === 0 ? 0 : totals[totals.length - 1];
    return [...totals, before + amount];
  }, []);
}
`,
    note: "reduce can build an array too: start from [] and add one total per step, reading the previous total from the end of the array so far. Nothing outside the callback changes, but copying the array each step makes it slower for long lists.",
  },
});
