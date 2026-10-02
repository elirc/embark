import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "multiples-sum",
  track: "decisions-and-loops",
  title: "Add up the multiples",
  difficulty: "medium",
  access: "pro",
  concepts: ["for-loops", "accumulators", "remainder", "logical-operators"],
  statement: `Finish the function \`sumMultiples(limit, a, b)\` so it adds up every whole number from 1 up to, but **not** including, \`limit\` that is a multiple of \`a\` or a multiple of \`b\`.

| Call | Numbers added | Returns |
| --- | --- | --- |
| \`sumMultiples(12, 4, 6)\` | 4, 6, 8 | \`18\` |
| \`sumMultiples(10, 2, 7)\` | 2, 4, 6, 7, 8 | \`27\` |
| \`sumMultiples(1, 3, 5)\` | none | \`0\` |

A number that is a multiple of both \`a\` and \`b\` is added only once. \`a\` and \`b\` are whole numbers, 1 or more, and \`limit\` is a whole number, 1 or more.`,
  functionName: "sumMultiples",
  starter: `function sumMultiples(limit, a, b) {
  let total = 0;
  // Visit every number below limit and add the multiples of a or b.
  return total;
}
`,
  visibleTests: [
    { args: [12, 4, 6], expected: 18 },
    { args: [10, 2, 7], expected: 27 },
    { args: [1, 3, 5], expected: 0 },
  ],
  hiddenTests: [
    { args: [20, 3, 4], expected: 91, label: "12 is a multiple of both and counts once" },
    { args: [15, 5, 5], expected: 15, label: "a and b are the same number" },
    { args: [7, 7, 7], expected: 0, label: "the limit itself is not included" },
    { args: [100, 1, 50], expected: 4950, label: "every number is a multiple of 1" },
    { args: [31, 6, 10], expected: 120, label: "a limit just above a shared multiple" },
  ],
  solution: `function sumMultiples(limit, a, b) {
  let total = 0;
  for (let i = 1; i < limit; i++) {
    if (i % a === 0 || i % b === 0) {
      total = total + i;
    }
  }
  return total;
}
`,
  explanation: `The \`for\` loop visits every candidate: it starts at 1, keeps going while \`i < limit\` (so \`limit\` itself is left out), and adds 1 each time.

A number is a multiple of \`a\` when dividing by \`a\` leaves no remainder: \`i % a === 0\`. Joining the two tests with \`||\` (or) gives one condition that is \`true\` for a multiple of either number, and it is still a single \`if\`. So a number such as 12, which is a multiple of both 3 and 4, is added once, not twice.

Using \`<=\` instead of \`<\` in the loop is a classic off-by-one mistake: \`sumMultiples(7, 7, 7)\` would then add 7.`,
  alternative: {
    code: `function sumMultiples(limit, a, b) {
  let total = 0;
  for (let i = a; i < limit; i = i + a) {
    total = total + i;
  }
  for (let i = b; i < limit; i = i + b) {
    if (i % a === 0) {
      continue;
    }
    total = total + i;
  }
  return total;
}
`,
    note: "Jump straight from one multiple to the next instead of testing every number. The first loop adds every multiple of a. The second adds the multiples of b, and continue skips any that the first loop already added. It takes fewer steps when a and b are large.",
  },
});
