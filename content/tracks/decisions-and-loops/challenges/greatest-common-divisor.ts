import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "greatest-common-divisor",
  track: "decisions-and-loops",
  title: "Greatest common divisor",
  difficulty: "medium",
  access: "pro",
  concepts: ["while-loops", "remainder", "logical-operators", "math-helpers"],
  statement: `A number **divides** another when it fits into it with nothing left over: 6 divides 18, but 5 does not. The **greatest common divisor** of two numbers is the largest number that divides both of them. It is what you use to simplify a fraction: 12/18 becomes 2/3 after dividing both by 6.

Finish the function \`gcd(a, b)\` so it returns the greatest common divisor of \`a\` and \`b\`.

| Call | Returns |
| --- | --- |
| \`gcd(12, 18)\` | \`6\` |
| \`gcd(7, 5)\` | \`1\` |
| \`gcd(20, 10)\` | \`10\` |

Both numbers are whole numbers, 1 or more. The answer can never be larger than the smaller of the two.`,
  functionName: "gcd",
  starter: `function gcd(a, b) {
  // 1. Start from the largest possible answer.
  // 2. Step down until you find a number that divides both.
  return 1;
}
`,
  visibleTests: [
    { args: [12, 18], expected: 6 },
    { args: [7, 5], expected: 1 },
    { args: [20, 10], expected: 10 },
  ],
  hiddenTests: [
    { args: [9, 9], expected: 9, label: "the same number twice" },
    { args: [17, 34], expected: 17, label: "one number divides the other" },
    { args: [1, 100], expected: 1, label: "one of them is 1" },
    { args: [48, 180], expected: 12, label: "a larger answer" },
    { args: [1071, 462], expected: 21, label: "bigger numbers" },
    { args: [100000, 75000], expected: 25000, label: "large numbers" },
  ],
  solution: `function gcd(a, b) {
  let candidate = Math.min(a, b);
  while (a % candidate !== 0 || b % candidate !== 0) {
    candidate--;
  }
  return candidate;
}
`,
  explanation: `Count **down** from the smaller number. The first candidate that divides both is the greatest one, so you can stop there. The loop condition says "keep going while either remainder is not 0", and since every number is divided by 1, the loop always ends.

Starting the countdown one below the smaller number is the classic slip: \`gcd(20, 10)\` would never try \`10\` itself.`,
  alternative: {
    code: `function gcd(a, b) {
  let x = a;
  let y = b;
  while (y !== 0) {
    const remainder = x % y;
    x = y;
    y = remainder;
  }
  return x;
}
`,
    note: "Euclid's method, over two thousand years old: the answer for x and y is the same as for y and the remainder of x divided by y. The numbers shrink fast, so it takes a few steps where counting down from 75000 takes 50000.",
  },
});
