import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "digit-count",
  track: "decisions-and-loops",
  title: "How many digits?",
  difficulty: "medium",
  access: "pro",
  concepts: ["while-loops", "do-while", "arithmetic", "math-helpers"],
  statement: `Finish the function \`countDigits(n)\` so it returns how many digits the whole number \`n\` has.

| Call | Returns |
| --- | --- |
| \`countDigits(2026)\` | \`4\` |
| \`countDigits(7)\` | \`1\` |
| \`countDigits(0)\` | \`1\` |

\`n\` can be negative. The minus sign is not a digit, so \`countDigits(-350)\` is \`3\`.

Solve it with a loop: each time round, knock the last digit off with \`Math.floor(n / 10)\` and count it. Think about what your loop does when \`n\` is \`0\`.`,
  functionName: "countDigits",
  starter: `function countDigits(n) {
  let count = 0;
  // Remove one digit at a time and count it.
  return count;
}
`,
  visibleTests: [
    { args: [2026], expected: 4 },
    { args: [7], expected: 1 },
    { args: [0], expected: 1 },
  ],
  hiddenTests: [
    { args: [10], expected: 2, label: "a number ending in zero" },
    { args: [99999], expected: 5, label: "all nines" },
    { args: [100000], expected: 6, label: "one more than all nines" },
    { args: [-350], expected: 3, label: "a negative number" },
    { args: [9007199254740991], expected: 16, label: "a very large whole number" },
  ],
  solution: `function countDigits(n) {
  let rest = Math.abs(n);
  let count = 0;
  do {
    count = count + 1;
    rest = Math.floor(rest / 10);
  } while (rest > 0);
  return count;
}
`,
  explanation: `Dividing by 10 and rounding down removes the last digit: \`Math.floor(2026 / 10)\` is \`202\`. Count how many times you can do that before nothing is left.

| Pass | \`count\` | \`rest\` after the pass |
| --- | --- | --- |
| 1 | 1 | 202 |
| 2 | 2 | 20 |
| 3 | 3 | 2 |
| 4 | 4 | 0 (the loop stops) |

\`Math.abs\` drops the minus sign first. Without it, \`rest\` would start below zero, \`rest > 0\` would be \`false\` after the first pass, and \`-350\` would count as one digit.

The loop is a \`do ... while\`, which runs its body **once before** checking the condition. That matters for \`0\`: a plain \`while (rest > 0)\` loop would never start and would return \`0\`, but \`0\` has one digit.`,
  alternative: {
    code: `function countDigits(n) {
  return String(Math.abs(n)).length;
}
`,
    note: "Turn the number into text and count its characters. This works for whole numbers up to 21 digits; bigger numbers print in a short form such as 1e+21, and the count would be wrong. The loop works on the number itself and shows how the digits come off one at a time.",
  },
});
