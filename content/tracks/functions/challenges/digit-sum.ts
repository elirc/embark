import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "digit-sum",
  track: "functions",
  title: "Sum of the digits",
  difficulty: "medium",
  access: "pro",
  concepts: ["functions", "recursion", "base-case", "remainder"],
  statement: `Write \`digitSum(n)\` so it returns the sum of the digits of a whole number. Use recursion.

| Call | Returns |
| --- | --- |
| \`digitSum(4096)\` | \`19\` (4 + 0 + 9 + 6) |
| \`digitSum(7)\` | \`7\` |

Two tools from track 1 split a number into its last digit and the rest:

- \`n % 10\` is the last digit: \`4096 % 10\` is \`6\`.
- \`Math.floor(n / 10)\` is the number without its last digit: \`Math.floor(4096 / 10)\` is \`409\`.

A number below 10 has only one digit, and its digit sum is the number itself. \`n\` is always a whole number, 0 or more.`,
  functionName: "digitSum",
  starter: `function digitSum(n) {
  // Base case: a number below 10 is its own digit sum.
  // Recursive case: the last digit plus the digit sum of the rest.
  return n % 10;
}
`,
  visibleTests: [
    { args: [4096], expected: 19 },
    { args: [7], expected: 7 },
  ],
  hiddenTests: [
    { args: [0], expected: 0, label: "zero" },
    { args: [10], expected: 1, label: "a zero at the end" },
    { args: [99999], expected: 45, label: "all nines" },
    { args: [1234567], expected: 28, label: "seven digits" },
    { args: [1000001], expected: 2, label: "zeros in the middle" },
  ],
  solution: `function digitSum(n) {
  if (n < 10) {
    return n;
  }
  return (n % 10) + digitSum(Math.floor(n / 10));
}
`,
  explanation: `The base case is a single digit: when \`n < 10\`, there is nothing left to split, so \`n\` is the answer.

Otherwise the function splits \`n\` into its last digit (\`n % 10\`) and the rest (\`Math.floor(n / 10)\`), and asks itself for the digit sum of the rest:

\`\`\`
digitSum(4096) = 6 + digitSum(409)
               = 6 + 9 + digitSum(40)
               = 6 + 9 + 0 + digitSum(4)
               = 6 + 9 + 0 + 4 = 19
\`\`\`

Each call works on a number with one digit fewer, so the calls always reach the base case.`,
  alternative: {
    code: `function digitSum(n) {
  const digits = String(n);
  let total = 0;
  for (let i = 0; i < digits.length; i++) {
    total = total + Number(digits[i]);
  }
  return total;
}
`,
    note: "Turn the number into text, then loop over its characters and add each one back as a number. It avoids the arithmetic, but it converts between types twice; the recursive version stays with numbers all the way.",
  },
});
