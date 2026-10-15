import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// The tests call findMissing. Leave it as it is.
// spec is a list of tickets, or { size, missing }: a big scrambled list of the
// tickets 1 to size with one missing, built here so the test itself stays small.
function findMissing(spec) {
  let tickets = spec;
  if (!Array.isArray(spec)) {
    tickets = [];
    for (let i = 0; i < spec.size; i++) {
      const n = ((i * 7919) % spec.size) + 1;
      if (n !== spec.missing) {
        tickets.push(n);
      }
    }
  }
  return missingTicket(tickets);
}
`;

export default defineChallenge({
  id: "missing-ticket",
  track: "algorithms",
  title: "The missing ticket",
  difficulty: "easy",
  access: "pro",
  concepts: ["math", "array", "time-complexity", "brute-force"],
  statement: `A raffle printed tickets numbered \`1\` to \`n\`. Every ticket but one has come back, in no particular order. Write \`missingTicket(tickets)\` that returns the number of the missing one.

\`tickets\` holds \`n - 1\` different whole numbers from \`1\` to \`n\`, so \`n\` is \`tickets.length + 1\`.

The starter includes \`findMissing(spec)\`, which passes a list straight to your function, or builds a big scrambled list for the largest tests. The tests call \`findMissing\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`findMissing([3, 1, 4])\` | \`2\` |
| \`findMissing([2, 3])\` | \`1\` |
| \`findMissing([1, 2, 3])\` | \`4\` |

Constraints: up to 200,000 tickets. Checking each number from 1 to \`n\` with \`includes\` scans the array \`n\` times, O(n²): far too slow for the largest hidden test. Aim for **O(n)** time with O(1) extra memory.

A hint: the numbers \`1 + 2 + ... + n\` add up to \`n * (n + 1) / 2\`.`,
  functionName: "findMissing",
  starter: `function missingTicket(tickets) {
  // 1. Work out n from the length.
  // 2. Work out what 1 + 2 + ... + n should add up to.
  // 3. Subtract what the tickets you have add up to.
  // This asks includes for every number: O(n²).
  for (let k = 1; k <= tickets.length; k++) {
    if (!tickets.includes(k)) {
      return k;
    }
  }
  return -1;
}

${DRIVER}`,
  visibleTests: [
    { args: [[3, 1, 4]], expected: 2 },
    { args: [[2, 3]], expected: 1 },
    { args: [[1, 2, 3]], expected: 4 },
  ],
  hiddenTests: [
    { args: [[]], expected: 1, label: "only one ticket was printed" },
    { args: [[1]], expected: 2, label: "the last ticket is missing" },
    { args: [[2]], expected: 1, label: "the first ticket is missing" },
    { args: [[5, 3, 1, 2]], expected: 4, label: "scrambled order" },
    { args: [[1, 2, 3, 4, 5, 6, 7, 9, 10]], expected: 8, label: "one gap in a sorted run" },
    { args: [{ size: 200_000, missing: 123_457 }], expected: 123_457, label: "199,999 tickets (too slow with includes in a loop)" },
  ],
  solution: `function missingTicket(tickets) {
  const n = tickets.length + 1;
  let sum = 0;
  for (const ticket of tickets) {
    sum += ticket;
  }
  return (n * (n + 1)) / 2 - sum;
}

${DRIVER}`,
  explanation: `The tickets you have are "all the numbers from 1 to \`n\`, minus one". So their sum is the full sum minus the missing number, and the missing number is the difference.

The full sum has a formula: pairing \`1\` with \`n\`, \`2\` with \`n - 1\`, and so on gives pairs that each add up to \`n + 1\`, and there are \`n / 2\` of them, so \`1 + 2 + ... + n = n * (n + 1) / 2\`. That is one loop to add up the tickets: **O(n)** time and a single number of extra memory.

The brute force in the starter is correct but slow: \`includes\` walks the array, and it does so for up to \`n\` different numbers, about 20 billion steps for the big test. Note also its bug: the loop stops at \`tickets.length\`, so it never checks \`n\` itself and returns \`-1\` when the last ticket is missing.

The sums stay well within what JavaScript numbers hold exactly (up to about 9 × 10¹⁵), so there is no rounding here. For huge ranges, the XOR trick, which combines numbers with \`^\` instead of adding them, avoids big sums entirely.`,
  alternative: {
    code: `function missingTicket(tickets) {
  const seen = new Array(tickets.length + 2).fill(false);
  for (const ticket of tickets) {
    seen[ticket] = true;
  }
  for (let k = 1; k <= tickets.length + 1; k++) {
    if (!seen[k]) {
      return k;
    }
  }
  return -1;
}

${DRIVER}`,
    note: "Mark each ticket in an array of flags, then find the first number that is not marked. Still O(n) time, but O(n) memory; the sum formula needs no extra memory at all.",
  },
});
