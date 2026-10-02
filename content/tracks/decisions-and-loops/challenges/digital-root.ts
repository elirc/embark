import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "digital-root",
  track: "decisions-and-loops",
  title: "Digit sum down to one",
  difficulty: "hard",
  access: "pro",
  concepts: ["nested-loops", "while-loops", "remainder", "tracing-loops"],
  statement: `Add up the digits of a number. If the total has more than one digit, add up **its** digits. Keep going until a single digit is left. That digit is called the number's **digital root**.

Finish the function \`digitalRoot(n)\` so it returns the digital root of \`n\`.

| Call | Working | Returns |
| --- | --- | --- |
| \`digitalRoot(38)\` | 3 + 8 = 11, then 1 + 1 = 2 | \`2\` |
| \`digitalRoot(7)\` | already one digit | \`7\` |
| \`digitalRoot(4096)\` | 4 + 0 + 9 + 6 = 19, then 1 + 9 = 10, then 1 + 0 = 1 | \`1\` |

\`n\` is a whole number, 0 or more. Two facts help: \`n % 10\` is the last digit of \`n\`, and \`Math.floor(n / 10)\` is \`n\` without its last digit.`,
  functionName: "digitalRoot",
  starter: `function digitalRoot(n) {
  // While n has more than one digit, replace it with the sum of its digits.
  return n;
}
`,
  visibleTests: [
    { args: [38], expected: 2 },
    { args: [7], expected: 7 },
    { args: [4096], expected: 1 },
  ],
  hiddenTests: [
    { args: [0], expected: 0, label: "zero" },
    { args: [10], expected: 1, label: "a number whose digits add up to one digit" },
    { args: [99999], expected: 9, label: "all nines" },
    { args: [1000000], expected: 1, label: "a one followed by zeros" },
    { args: [123456789], expected: 9, label: "every digit from 1 to 9" },
    { args: [987654321987], expected: 6, label: "a twelve-digit number" },
  ],
  solution: `function digitalRoot(n) {
  while (n >= 10) {
    let sum = 0;
    while (n > 0) {
      sum = sum + (n % 10);
      n = Math.floor(n / 10);
    }
    n = sum;
  }
  return n;
}
`,
  explanation: `There are two loops, one inside the other.

- The **inner** loop adds up the digits of \`n\` once: it takes the last digit with \`n % 10\`, adds it to \`sum\`, and removes it with \`Math.floor(n / 10)\`, until nothing is left.
- The **outer** loop repeats that while \`n\` still has two or more digits (\`n >= 10\`), replacing \`n\` with the sum each time.

Tracing \`digitalRoot(4096)\`:

| Outer pass | \`n\` at the start | Digits added | \`sum\` |
| --- | --- | --- | --- |
| 1 | 4096 | 6, 9, 0, 4 | 19 |
| 2 | 19 | 9, 1 | 10 |
| 3 | 10 | 0, 1 | 1 |

Now \`n\` is 1, \`1 >= 10\` is \`false\`, and the outer loop stops. \`sum\` is declared inside the outer loop, so it starts again at 0 on every pass. A one-digit \`n\`, including 0, skips both loops and comes straight back.`,
  alternative: {
    code: `function digitalRoot(n) {
  if (n === 0) {
    return 0;
  }
  const rest = n % 9;
  return rest === 0 ? 9 : rest;
}
`,
    note: "Trace enough examples and a pattern appears: the digital root is the remainder after dividing by 9, except that multiples of 9 give 9 instead of 0 (and 0 gives 0). No loop at all. The loop version is the one you can check step by step without knowing the trick.",
  },
});
