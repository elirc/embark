import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "digit-in-place",
  track: "first-steps",
  title: "The digit in a place",
  difficulty: "hard",
  access: "free",
  concepts: ["numbers", "arithmetic", "remainder", "rounding"],
  statement: `In the number 4721, the digit in the ones place is 1, the tens place holds 2, the hundreds place 7 and the thousands place 4. Number the places from the right, starting at 0: place 0 is the ones, place 1 the tens, and so on.

Finish the function \`digitAt(n, place)\` so it returns the digit of \`n\` in that place, as a number.

| Call | Returns |
| --- | --- |
| \`digitAt(4721, 0)\` | \`1\` |
| \`digitAt(4721, 2)\` | \`7\` |
| \`digitAt(4721, 3)\` | \`4\` |

\`n\` is a whole number, 0 or more. A place to the left of the first digit holds \`0\`, as if the number had zeros written in front.

Two tools help: \`% 10\` gives the last digit of a whole number, and dividing by \`10 ** place\` slides the digits to the right.`,
  functionName: "digitAt",
  starter: `function digitAt(n, place) {
  // 1. Slide the digit you want into the ones place.
  // 2. Drop everything after the point.
  // 3. Keep only the last digit.
  return n % 10;
}
`,
  visibleTests: [
    { args: [4721, 0], expected: 1 },
    { args: [4721, 2], expected: 7 },
    { args: [4721, 3], expected: 4 },
  ],
  hiddenTests: [
    { args: [4721, 6], expected: 0, label: "a place past the first digit" },
    { args: [0, 0], expected: 0, label: "the number zero" },
    { args: [90, 0], expected: 0, label: "a zero in the ones place" },
    { args: [305, 1], expected: 0, label: "a zero in the middle" },
    { args: [1000000, 6], expected: 1, label: "the millions place" },
    { args: [58, 1], expected: 5, label: "the first of two digits" },
  ],
  solution: `function digitAt(n, place) {
  const shifted = Math.floor(n / 10 ** place);
  return shifted % 10;
}
`,
  explanation: `Dividing by \`10 ** place\` moves every digit \`place\` steps to the right: \`4721 / 100\` is \`47.21\`. \`Math.floor\` drops the part after the point, leaving \`47\`, so the digit you want is now in the ones place. \`% 10\` keeps only that last digit, \`7\`.

Forgetting \`Math.floor\` is the classic mistake: \`47.21 % 10\` is \`7.21\`, not \`7\`. Places past the first digit need no special care, because dividing by a large power of ten leaves something below 1, which rounds down to \`0\`.`,
  alternative: {
    code: `function digitAt(n, place) {
  const digits = String(n);
  return Number(digits.charAt(digits.length - 1 - place));
}
`,
    note: "Read the number as text and count back from its last character. A position before the start gives an empty string, and Number(\"\") is 0, which happens to be the right answer. It works, but it leans on that quirk; the arithmetic says what it means.",
  },
});
