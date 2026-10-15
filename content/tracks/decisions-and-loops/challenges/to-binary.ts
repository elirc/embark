import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "to-binary",
  track: "decisions-and-loops",
  title: "Write it in binary",
  difficulty: "medium",
  access: "pro",
  concepts: ["while-loops", "remainder", "strings", "accumulators", "math-helpers"],
  statement: `Computers store numbers in **binary**: only the digits 0 and 1, where each place is worth twice the place to its right (1, 2, 4, 8, ...). So 5 is \`101\`: one 4, no 2, one 1.

Finish the function \`toBinary(n)\` so it returns \`n\` written in binary, as a string.

| Call | Returns |
| --- | --- |
| \`toBinary(5)\` | \`"101"\` |
| \`toBinary(8)\` | \`"1000"\` |
| \`toBinary(1)\` | \`"1"\` |

\`n\` is a whole number, 0 or more, and \`toBinary(0)\` is \`"0"\`. Here is a way to find the digits: \`n % 2\` is the **last** binary digit, and \`Math.floor(n / 2)\` is the number that is left once that digit is removed. Repeat until nothing is left.`,
  functionName: "toBinary",
  starter: `function toBinary(n) {
  let digits = "";
  // 1. While there is something left, take its last binary digit.
  // 2. Put the digit in the right place in the result.
  // 3. Remove that digit from the number.
  return digits;
}
`,
  visibleTests: [
    { args: [5], expected: "101" },
    { args: [8], expected: "1000" },
    { args: [1], expected: "1" },
  ],
  hiddenTests: [
    { args: [0], expected: "0", label: "zero" },
    { args: [2], expected: "10", label: "two" },
    { args: [10], expected: "1010", label: "ten" },
    { args: [255], expected: "11111111", label: "eight ones" },
    { args: [256], expected: "100000000", label: "one past eight ones" },
    { args: [1023], expected: "1111111111", label: "a larger number" },
  ],
  solution: `function toBinary(n) {
  if (n === 0) {
    return "0";
  }
  let digits = "";
  let left = n;
  while (left > 0) {
    digits = (left % 2) + digits;
    left = Math.floor(left / 2);
  }
  return digits;
}
`,
  explanation: `The digits come out **last first**: for 8 the loop finds 0, 0, 0 and then 1. Writing \`digits = (left % 2) + digits\` puts each new digit in front of the ones found so far, so they end up in the right order. Adding to the end instead gives \`"0001"\`.

\`left % 2\` is a number, but adding it to a string joins them as text, so \`digits\` stays a string.

Zero needs its own line: the loop never runs for it, which would give an empty string.`,
  alternative: {
    code: `function toBinary(n) {
  let place = 1;
  while (place * 2 <= n) {
    place = place * 2;
  }
  let digits = "";
  let left = n;
  while (place >= 1) {
    if (left >= place) {
      digits = digits + "1";
      left = left - place;
    } else {
      digits = digits + "0";
    }
    place = place / 2;
  }
  return digits;
}
`,
    note: "Work from the left instead: find the largest place value that fits, then walk down the places, writing 1 when that place fits into what is left. For 0 the first loop finds place 1, which does not fit, so the answer is \"0\" with no special case. (Numbers can also do this themselves: n.toString(2).)",
  },
});
