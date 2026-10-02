import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "power-by-recursion",
  track: "functions",
  title: "Power by recursion",
  difficulty: "medium",
  access: "pro",
  concepts: ["functions", "recursion", "base-case", "call-stack"],
  statement: `Write \`power(base, exponent)\` so it returns \`base\` multiplied by itself \`exponent\` times, **using recursion**: the function calls itself. Do not use \`**\` or \`Math.pow\`.

Two facts are all you need:

- Any number to the power \`0\` is \`1\`. That is the base case.
- \`base\` to the power \`exponent\` is \`base\` times \`base\` to the power \`exponent - 1\`.

| Call | Returns |
| --- | --- |
| \`power(2, 5)\` | \`32\` |
| \`power(7, 0)\` | \`1\` |
| \`power(-3, 3)\` | \`-27\` |

\`exponent\` is always a whole number, 0 or more.`,
  functionName: "power",
  starter: `function power(base, exponent) {
  // Base case: what is any number to the power 0?
  // Recursive case: base times power(base, exponent - 1).
  return base * exponent;
}
`,
  visibleTests: [
    { args: [2, 5], expected: 32 },
    { args: [7, 0], expected: 1 },
    { args: [-3, 3], expected: -27 },
  ],
  hiddenTests: [
    { args: [5, 1], expected: 5, label: "a power of one" },
    { args: [3, 4], expected: 81, label: "three to the fourth" },
    { args: [10, 6], expected: 1000000, label: "a large result" },
    { args: [1.5, 2], expected: 2.25, label: "a decimal base" },
    { args: [0, 0], expected: 1, label: "zero to the power zero" },
    { args: [-2, 4], expected: 16, label: "a negative base, even exponent" },
  ],
  solution: `function power(base, exponent) {
  if (exponent === 0) {
    return 1;
  }
  return base * power(base, exponent - 1);
}
`,
  explanation: `A recursive function has two parts.

1. **The base case** answers the smallest problem straight away, without another call: \`power(base, 0)\` is \`1\`.
2. **The recursive case** turns the problem into a smaller one of the same kind: \`power(2, 5)\` is \`2 * power(2, 4)\`.

Every call waits on the **call stack** for the one it made. \`power(2, 5)\` waits for \`power(2, 4)\`, which waits for \`power(2, 3)\`, down to \`power(2, 0)\`, which returns \`1\`. Then the waiting calls finish in reverse order: \`2\`, \`4\`, \`8\`, \`16\`, \`32\`.

Because \`exponent\` goes down by one each time, it always reaches \`0\`. Without the base case the calls would never stop, and JavaScript would throw \`RangeError: Maximum call stack size exceeded\`.`,
  alternative: {
    code: `function power(base, exponent) {
  let result = 1;
  for (let i = 0; i < exponent; i++) {
    result = result * base;
  }
  return result;
}
`,
    note: "The same work as a loop: start from 1 and multiply by base exponent times. Loops and recursion can often solve the same problem; recursion shines when a problem is naturally made of smaller copies of itself.",
  },
});
