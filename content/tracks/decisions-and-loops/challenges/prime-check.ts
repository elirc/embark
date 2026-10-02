import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "prime-check",
  track: "decisions-and-loops",
  title: "Is it prime?",
  difficulty: "hard",
  access: "pro",
  concepts: ["for-loops", "remainder", "break-and-continue", "if-statements"],
  statement: `A **prime** number is a whole number greater than 1 that divides exactly only by 1 and by itself. 7 is prime. 9 is not, because \`9 % 3\` is \`0\`.

Finish the function \`isPrime(n)\` so it returns \`true\` when \`n\` is prime and \`false\` otherwise.

| Call | Returns |
| --- | --- |
| \`isPrime(7)\` | \`true\` |
| \`isPrime(9)\` | \`false\` |
| \`isPrime(2)\` | \`true\` |

\`n\` is a whole number and may be 0, 1 or negative; none of those are prime.

Your function must answer quickly even for numbers in the billions. Trying every divisor up to \`n\` is too slow there: the loop guard stops a loop after 3 seconds. A shortcut helps: if \`n\` has a divisor bigger than its square root, it also has one smaller than it, so you only need to try divisors \`d\` while \`d * d <= n\`.`,
  functionName: "isPrime",
  starter: `function isPrime(n) {
  // Rule out numbers below 2, then try each possible divisor.
  return false;
}
`,
  visibleTests: [
    { args: [7], expected: true },
    { args: [9], expected: false },
    { args: [2], expected: true },
  ],
  hiddenTests: [
    { args: [1], expected: false, label: "1 is not prime" },
    { args: [-7], expected: false, label: "a negative number" },
    { args: [25], expected: false, label: "the square of a prime" },
    { args: [221], expected: false, label: "two primes multiplied together" },
    { args: [7919], expected: true, label: "a four-digit prime" },
    {
      args: [2147483647],
      expected: true,
      label: "a prime in the billions (the loop must stop early)",
    },
  ],
  solution: `function isPrime(n) {
  if (n < 2) {
    return false;
  }
  for (let d = 2; d * d <= n; d++) {
    if (n % d === 0) {
      return false;
    }
  }
  return true;
}
`,
  explanation: `The function has three exits.

1. Anything below 2 is not prime, so it returns \`false\` before any loop runs.
2. The loop tries each divisor \`d\` from 2 upward. The moment one divides \`n\` exactly, \`n\` is not prime, and \`return false\` leaves the loop and the function at once. There is no need to check the rest.
3. If the loop finishes without finding a divisor, \`n\` is prime.

The condition \`d * d <= n\` is the square-root shortcut. Divisors come in pairs: \`221\` is \`13 * 17\`, and one of each pair is always at most the square root. For 2,147,483,647 that means about 46,000 tries instead of two billion. Writing \`d * d < n\` instead is an off-by-one mistake: 25 would never try 5 and would count as prime.

When the loop starts, \`2 * 2 <= 2\` is \`false\` for \`n = 2\` and \`3\`, so the loop body never runs and both are prime, as they should be.`,
  alternative: {
    code: `function isPrime(n) {
  if (n < 2) {
    return false;
  }
  if (n % 2 === 0) {
    return n === 2;
  }
  let prime = true;
  let d = 3;
  while (d * d <= n) {
    if (n % d === 0) {
      prime = false;
      break;
    }
    d = d + 2;
  }
  return prime;
}
`,
    note: "Deal with even numbers first (only 2 is an even prime), then try odd divisors only, which halves the work. Instead of returning from inside the loop, this version records the answer in a variable and uses break to leave the loop early.",
  },
});
