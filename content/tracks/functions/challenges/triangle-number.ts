import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "triangle-number",
  track: "functions",
  title: "Stack of cans",
  difficulty: "easy",
  access: "pro",
  concepts: ["functions", "recursion", "base-case"],
  statement: `A shop stacks cans in a triangle: one can on top, two in the row below, three below that, and so on. A stack with \`n\` rows holds \`1 + 2 + ... + n\` cans.

Finish the function \`triangle(n)\` so it returns how many cans a stack of \`n\` rows holds. Write it with **recursion**: a stack of \`n\` rows is a stack of \`n - 1\` rows with one more row of \`n\` cans underneath.

| Call | Returns |
| --- | --- |
| \`triangle(1)\` | \`1\` |
| \`triangle(4)\` | \`10\` |
| \`triangle(0)\` | \`0\` |

\`n\` is a whole number, 0 or more. A stack with no rows has no cans.`,
  functionName: "triangle",
  starter: `function triangle(n) {
  // 1. Base case: a stack with no rows holds 0 cans.
  // 2. Recursive case: the bottom row, plus the stack above it.
  return n;
}
`,
  visibleTests: [
    { args: [1], expected: 1 },
    { args: [4], expected: 10 },
    { args: [0], expected: 0 },
  ],
  hiddenTests: [
    { args: [2], expected: 3, label: "two rows" },
    { args: [3], expected: 6, label: "three rows" },
    { args: [7], expected: 28, label: "seven rows" },
    { args: [10], expected: 55, label: "ten rows" },
    { args: [100], expected: 5050, label: "a tall stack" },
  ],
  solution: `function triangle(n) {
  if (n === 0) {
    return 0;
  }
  return n + triangle(n - 1);
}
`,
  explanation: `A recursive function needs two parts:

- a **base case** that answers without calling itself: \`triangle(0)\` is \`0\`;
- a **recursive case** that calls itself on a smaller problem: \`n + triangle(n - 1)\`.

\`triangle(3)\` becomes \`3 + triangle(2)\`, then \`3 + 2 + triangle(1)\`, then \`3 + 2 + 1 + triangle(0)\`, and the base case stops it there.

Choosing \`n === 1\` as the base case looks fine until someone asks for \`triangle(0)\`: the calls go \`-1\`, \`-2\`, ... and never stop, until JavaScript throws a \`RangeError\` because the call stack is full.`,
  alternative: {
    code: `function triangle(n) {
  return (n * (n + 1)) / 2;
}
`,
    note: "A formula answers in one step: two copies of the stack, one turned upside down, fit together into a rectangle of n rows of n + 1 cans. Recursion is the point of this challenge, but when a formula exists it is the faster choice.",
  },
});
