import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "step-badge",
  track: "decisions-and-loops",
  title: "Step badge",
  difficulty: "easy",
  access: "pro",
  concepts: ["comparison-operators", "if-statements"],
  statement: `A walking app gives a badge for the number of steps someone takes in a day. Finish the function \`stepBadge(steps)\` so it returns the badge for that many steps.

| Steps | Badge |
| --- | --- |
| 10,000 or more | \`"gold"\` |
| 7,000 to 9,999 | \`"silver"\` |
| 4,000 to 6,999 | \`"bronze"\` |
| fewer than 4,000 | \`"none"\` |

| Call | Returns |
| --- | --- |
| \`stepBadge(12000)\` | \`"gold"\` |
| \`stepBadge(7500)\` | \`"silver"\` |
| \`stepBadge(1200)\` | \`"none"\` |

\`steps\` is a whole number, 0 or more. Watch the edges: exactly 7,000 steps earns silver.`,
  functionName: "stepBadge",
  starter: `function stepBadge(steps) {
  // Return "gold", "silver", "bronze" or "none".
  return "none";
}
`,
  visibleTests: [
    { args: [12000], expected: "gold" },
    { args: [7500], expected: "silver" },
    { args: [1200], expected: "none" },
  ],
  hiddenTests: [
    { args: [10000], expected: "gold", label: "exactly on the gold line" },
    { args: [9999], expected: "silver", label: "one step short of gold" },
    { args: [7000], expected: "silver", label: "exactly on the silver line" },
    { args: [4000], expected: "bronze", label: "exactly on the bronze line" },
    { args: [3999], expected: "none", label: "one step short of bronze" },
    { args: [0], expected: "none", label: "no steps at all" },
  ],
  solution: `function stepBadge(steps) {
  if (steps >= 10000) {
    return "gold";
  } else if (steps >= 7000) {
    return "silver";
  } else if (steps >= 4000) {
    return "bronze";
  } else {
    return "none";
  }
}
`,
  explanation: `Test the highest badge first. An \`else if\` chain stops at the first condition that is \`true\`, so by the time it asks \`steps >= 7000\`, you already know \`steps\` is below 10,000. That is why each condition only needs a lower limit.

The order matters. If the chain asked \`steps >= 4000\` first, then 12,000 steps would match it and get \`"bronze"\`, because 12,000 is also at least 4,000.

The edges use \`>=\` (greater than or equal to), so exactly 10,000 is gold and exactly 4,000 is bronze. With \`>\` those two days would drop a badge.`,
  alternative: {
    code: `function stepBadge(steps) {
  let badge = "none";
  if (steps >= 4000) {
    badge = "bronze";
  }
  if (steps >= 7000) {
    badge = "silver";
  }
  if (steps >= 10000) {
    badge = "gold";
  }
  return badge;
}
`,
    note: "Three separate if statements, lowest first. Every one that is true replaces the badge, so the last true one wins: 12,000 steps becomes bronze, then silver, then gold. This works because the checks go up in order, but the else-if chain says more clearly that only one badge applies.",
  },
});
