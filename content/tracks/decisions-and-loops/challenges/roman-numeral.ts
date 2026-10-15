import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "roman-numeral",
  track: "decisions-and-loops",
  title: "Roman numerals",
  difficulty: "hard",
  access: "pro",
  concepts: ["while-loops", "if-statements", "strings", "accumulators"],
  statement: `Roman numerals write numbers with letters that each have a value:

| I | V | X | L | C | D | M |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 5 | 10 | 50 | 100 | 500 | 1000 |

Letters are written from the largest value to the smallest and added up: \`LVIII\` is 50 + 5 + 3 = 58. No letter appears more than three times in a row, so six pairs use a smaller letter **before** a larger one to subtract it:

| IV | IX | XL | XC | CD | CM |
| --- | --- | --- | --- | --- | --- |
| 4 | 9 | 40 | 90 | 400 | 900 |

Finish the function \`toRoman(n)\` so it returns \`n\` as a Roman numeral.

| Call | Returns |
| --- | --- |
| \`toRoman(3)\` | \`"III"\` |
| \`toRoman(9)\` | \`"IX"\` |
| \`toRoman(58)\` | \`"LVIII"\` |
| \`toRoman(1994)\` | \`"MCMXCIV"\` |

\`n\` is a whole number from 1 to 3999. Treat the six pairs as extra "letters" with their own values, and always take the largest value that still fits.`,
  functionName: "toRoman",
  starter: `function toRoman(n) {
  let result = "";
  let left = n;
  // 1. While something is left, find the largest value that fits:
  //    1000, 900, 500, 400, 100, 90, 50, 40, 10, 9, 5, 4 or 1.
  // 2. Add its letters to result and take its value off left.
  return result;
}
`,
  visibleTests: [
    { args: [3], expected: "III" },
    { args: [9], expected: "IX" },
    { args: [58], expected: "LVIII" },
    { args: [1994], expected: "MCMXCIV" },
  ],
  hiddenTests: [
    { args: [1], expected: "I", label: "the smallest" },
    { args: [4], expected: "IV", label: "four is one before five" },
    { args: [40], expected: "XL", label: "forty" },
    { args: [90], expected: "XC", label: "ninety" },
    { args: [400], expected: "CD", label: "four hundred" },
    { args: [444], expected: "CDXLIV", label: "a subtracted pair in every place" },
    { args: [2024], expected: "MMXXIV", label: "a recent year" },
    { args: [3999], expected: "MMMCMXCIX", label: "the largest" },
  ],
  solution: `function toRoman(n) {
  let result = "";
  let left = n;
  while (left > 0) {
    if (left >= 1000) {
      result += "M";
      left -= 1000;
    } else if (left >= 900) {
      result += "CM";
      left -= 900;
    } else if (left >= 500) {
      result += "D";
      left -= 500;
    } else if (left >= 400) {
      result += "CD";
      left -= 400;
    } else if (left >= 100) {
      result += "C";
      left -= 100;
    } else if (left >= 90) {
      result += "XC";
      left -= 90;
    } else if (left >= 50) {
      result += "L";
      left -= 50;
    } else if (left >= 40) {
      result += "XL";
      left -= 40;
    } else if (left >= 10) {
      result += "X";
      left -= 10;
    } else if (left >= 9) {
      result += "IX";
      left -= 9;
    } else if (left >= 5) {
      result += "V";
      left -= 5;
    } else if (left >= 4) {
      result += "IV";
      left -= 4;
    } else {
      result += "I";
      left -= 1;
    }
  }
  return result;
}
`,
  explanation: `Once the six pairs count as letters of their own, there are thirteen values, and the rule is always the same: add the largest one that still fits and take its value away. The \`else if\` chain is ordered from largest to smallest, so its first passing test is that largest value.

For 1994: \`M\` (994 left), \`CM\` (94), \`XC\` (4), \`IV\` (0).

Leaving the pairs out gives \`"VIIII"\` for 9. Leaving out only some of them (often 40 or 400) passes most numbers and fails on just those, which is why the tests check every pair.`,
  alternative: {
    code: `function toRoman(n) {
  const letters = "IVXLCDM";
  let result = "";
  let left = n;
  let place = 0;
  while (left > 0) {
    const digit = left % 10;
    const one = letters[place * 2];
    const five = letters[place * 2 + 1];
    const ten = letters[place * 2 + 2];
    let part = "";
    if (digit === 9) {
      part = one + ten;
    } else if (digit >= 5) {
      part = five + one.repeat(digit - 5);
    } else if (digit === 4) {
      part = one + five;
    } else {
      part = one.repeat(digit);
    }
    result = part + result;
    left = Math.floor(left / 10);
    place++;
  }
  return result;
}
`,
    note: "Every decimal place follows the same pattern with different letters: ones use I, V, X; tens use X, L, C; hundreds use C, D, M. Taking the digits from the right and reading the three letters for each place from one string replaces thirteen cases with four.",
  },
});
