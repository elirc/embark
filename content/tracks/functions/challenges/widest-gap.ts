import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "widest-gap",
  track: "functions",
  title: "Widest gap",
  difficulty: "medium",
  access: "pro",
  concepts: ["functions", "rest-parameters", "loops", "conditionals"],
  statement: `Write \`gap(...numbers)\` so it returns the difference between the largest and the smallest of the numbers it is given. With no numbers at all, return \`0\`.

| Call | Returns |
| --- | --- |
| \`gap(3, 9, 4)\` | \`6\` (9 - 3) |
| \`gap(5)\` | \`0\` |
| \`gap(-8, -2, -5)\` | \`6\` (-2 - -8) |

The numbers can be negative or decimals. Read them one by one with \`numbers[i]\`, keeping track of the largest and the smallest seen so far.`,
  functionName: "gap",
  starter: `function gap(...numbers) {
  // 1. With no numbers, the gap is 0.
  // 2. Find the largest and the smallest number.
  // 3. Return largest - smallest.
  return 0;
}
`,
  visibleTests: [
    { args: [3, 9, 4], expected: 6 },
    { args: [5], expected: 0 },
    { args: [-8, -2, -5], expected: 6 },
  ],
  hiddenTests: [
    { args: [], expected: 0, label: "no numbers" },
    { args: [2.5, 1], expected: 1.5, label: "decimals" },
    { args: [4, 4, 4], expected: 0, label: "all the same" },
    { args: [-3, 7], expected: 10, label: "one negative, one positive" },
    { args: [100, 1, 50, 99], expected: 99, label: "the smallest is in the middle" },
    { args: [12, 30, 18, 3], expected: 27, label: "the smallest comes last" },
  ],
  solution: `function gap(...numbers) {
  if (numbers.length === 0) {
    return 0;
  }
  let largest = numbers[0];
  let smallest = numbers[0];
  for (let i = 1; i < numbers.length; i++) {
    if (numbers[i] > largest) {
      largest = numbers[i];
    }
    if (numbers[i] < smallest) {
      smallest = numbers[i];
    }
  }
  return largest - smallest;
}
`,
  explanation: `The rest parameter gathers the arguments into \`numbers\`, so the function works for any count.

The key decision is where \`largest\` and \`smallest\` start. Starting both at \`0\` looks natural but is a classic bug: with \`gap(-8, -2, -5)\` nothing is larger than \`0\`, so \`largest\` would stay \`0\` and the answer would be \`8\` instead of \`6\`. Starting both at the **first number** is always safe, because the first number is a real candidate for both.

The empty case is handled first, before \`numbers[0]\` is read; reading it from an empty list gives \`undefined\`. With one number, the loop never runs and the gap is \`0\`.`,
  alternative: {
    code: `function gap(...numbers) {
  if (numbers.length === 0) {
    return 0;
  }
  let largest = numbers[0];
  let smallest = numbers[0];
  for (let i = 1; i < numbers.length; i++) {
    largest = Math.max(largest, numbers[i]);
    smallest = Math.min(smallest, numbers[i]);
  }
  return largest - smallest;
}
`,
    note: "Math.max and Math.min from track 1 replace the two if statements: each pass keeps the bigger, and the smaller, of what you have so far and the next number.",
  },
});
