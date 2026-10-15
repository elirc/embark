import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "collatz-steps",
  track: "decisions-and-loops",
  title: "Halve or triple",
  difficulty: "medium",
  access: "pro",
  concepts: ["while-loops", "counters", "remainder", "conditional-operator"],
  statement: `Start with a whole number and apply one rule over and over:

- if the number is even, halve it;
- if it is odd, multiply it by 3 and add 1.

Every starting number anyone has tried eventually reaches 1. Finish the function \`stepsToOne(n)\` so it returns how many times the rule is applied before the number becomes 1.

| Call | Returns |
| --- | --- |
| \`stepsToOne(1)\` | \`0\` |
| \`stepsToOne(6)\` | \`8\` |
| \`stepsToOne(7)\` | \`16\` |

For 6 the numbers go 6, 3, 10, 5, 16, 8, 4, 2, 1: eight steps. \`n\` is a whole number, 1 or more.`,
  functionName: "stepsToOne",
  starter: `function stepsToOne(n) {
  let steps = 0;
  // 1. Keep going while n is not 1.
  // 2. Apply the rule to n.
  // 3. Count the step.
  return steps;
}
`,
  visibleTests: [
    { args: [1], expected: 0 },
    { args: [6], expected: 8 },
    { args: [7], expected: 16 },
  ],
  hiddenTests: [
    { args: [2], expected: 1, label: "one halving" },
    { args: [16], expected: 4, label: "a power of two only ever halves" },
    { args: [3], expected: 7, label: "starts odd" },
    { args: [5], expected: 5, label: "rises before it falls" },
    { args: [27], expected: 111, label: "a small start with a long journey" },
    { args: [97], expected: 118, label: "a two-digit start" },
  ],
  solution: `function stepsToOne(n) {
  let steps = 0;
  let current = n;
  while (current !== 1) {
    current = current % 2 === 0 ? current / 2 : current * 3 + 1;
    steps++;
  }
  return steps;
}
`,
  explanation: `You cannot know in advance how many steps there will be, which is exactly when a \`while\` loop fits: it repeats until the condition \`current !== 1\` turns false.

\`current % 2 === 0\` asks "is it even?", and the conditional operator picks the new value. Counting **after** each rule keeps the count right: for \`1\` the loop never runs, so the answer is \`0\`.`,
  alternative: {
    code: `function stepsToOne(n) {
  let current = n;
  let steps;
  for (steps = 0; current !== 1; steps++) {
    if (current % 2 === 0) {
      current = current / 2;
    } else {
      current = current * 3 + 1;
    }
  }
  return steps;
}
`,
    note: "A for loop can hold the counter in its header even when the stopping condition is about another variable. steps is declared outside the loop so it can still be returned afterwards.",
  },
});
