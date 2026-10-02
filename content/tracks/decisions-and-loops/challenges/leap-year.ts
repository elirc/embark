import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "leap-year",
  track: "decisions-and-loops",
  title: "Leap year",
  difficulty: "medium",
  access: "pro",
  concepts: ["logical-operators", "remainder", "booleans", "if-statements"],
  statement: `A leap year has an extra day, 29 February. Finish the function \`isLeapYear(year)\` so it returns \`true\` for a leap year and \`false\` for any other year.

The calendar rule has three parts:

1. A year that divides exactly by 4 is a leap year,
2. **except** a year that divides exactly by 100, which is not,
3. **except** a year that divides exactly by 400, which is a leap year after all.

| Call | Returns |
| --- | --- |
| \`isLeapYear(2024)\` | \`true\` |
| \`isLeapYear(2023)\` | \`false\` |
| \`isLeapYear(1900)\` | \`false\` |

\`year\` is a whole number, 1 or more. "Divides exactly" means the remainder is 0: \`2024 % 4\` is \`0\`.`,
  functionName: "isLeapYear",
  starter: `function isLeapYear(year) {
  // Part 1 of the rule is done. Add the two exceptions.
  return year % 4 === 0;
}
`,
  visibleTests: [
    { args: [2024], expected: true },
    { args: [2023], expected: false },
    { args: [1900], expected: false },
  ],
  hiddenTests: [
    { args: [2000], expected: true, label: "a century year that divides by 400" },
    { args: [2100], expected: false, label: "a century year that does not divide by 400" },
    { args: [2400], expected: true, label: "a later century year that divides by 400" },
    { args: [1996], expected: true, label: "an ordinary leap year" },
    { args: [2026], expected: false, label: "an even year that is not a leap year" },
    { args: [1], expected: false, label: "the year 1" },
  ],
  solution: `function isLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}
`,
  explanation: `Put the rule into one sentence: a year is a leap year when it divides by 4 **and not** by 100, **or** when it divides by 400.

- \`year % 4 === 0 && year % 100 !== 0\` covers ordinary leap years such as 2024, and rules out 1900 and 2100.
- \`|| year % 400 === 0\` lets 2000 and 2400 back in.

The brackets make the grouping clear. \`&&\` is worked out before \`||\` anyway, but brackets save the reader from having to remember that.

\`||\` short-circuits: when the left side is already \`true\`, JavaScript does not look at the right side at all.`,
  alternative: {
    code: `function isLeapYear(year) {
  if (year % 400 === 0) {
    return true;
  } else if (year % 100 === 0) {
    return false;
  } else if (year % 4 === 0) {
    return true;
  } else {
    return false;
  }
}
`,
    note: "The same rule as an else-if chain, checked from the most specific case to the most general. Every year divisible by 400 is also divisible by 100 and 4, so that test has to come first. It is longer, but each line matches one part of the rule.",
  },
});
