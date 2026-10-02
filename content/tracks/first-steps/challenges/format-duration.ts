import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "format-duration",
  track: "first-steps",
  title: "Hours and minutes",
  difficulty: "hard",
  access: "free",
  concepts: ["numbers", "arithmetic", "remainder", "template-literals", "string-methods"],
  statement: `Finish the function \`formatDuration(minutes)\` so it turns a number of minutes into text that shows the whole hours, then the minutes left over, always written with two digits.

| Call | Returns |
| --- | --- |
| \`formatDuration(125)\` | \`"2h 05m"\` |
| \`formatDuration(59)\` | \`"0h 59m"\` |
| \`formatDuration(60)\` | \`"1h 00m"\` |

The format is: the hours, the letter \`h\`, a space, the minutes as two digits, and the letter \`m\`. The hours are never padded. \`minutes\` is a whole number, 0 or more.

You will need three tools: \`Math.floor\`, the remainder operator \`%\`, and the string method \`padStart\`.`,
  functionName: "formatDuration",
  starter:
    'function formatDuration(minutes) {\n  // 1. Work out the whole hours and the minutes left over.\n  // 2. Write the minutes with two digits.\n  // 3. Build the text, such as "2h 05m".\n  return "";\n}\n',
  visibleTests: [
    { args: [125], expected: "2h 05m" },
    { args: [59], expected: "0h 59m" },
    { args: [60], expected: "1h 00m" },
  ],
  hiddenTests: [
    { args: [0], expected: "0h 00m", label: "no time at all" },
    { args: [61], expected: "1h 01m", label: "one minute past the hour" },
    { args: [600], expected: "10h 00m", label: "two-digit hours" },
    { args: [1439], expected: "23h 59m", label: "one minute short of a day" },
    { args: [3005], expected: "50h 05m", label: "more than a day" },
  ],
  solution:
    'function formatDuration(minutes) {\n  const hours = Math.floor(minutes / 60);\n  const leftOver = minutes % 60;\n  const twoDigits = String(leftOver).padStart(2, "0");\n  return `${hours}h ${twoDigits}m`;\n}\n',
  explanation: `The problem breaks into three small steps.

1. **Whole hours.** \`minutes / 60\` can be a decimal (\`125 / 60\` is about \`2.08\`), so \`Math.floor\` rounds it down to \`2\`.
2. **Minutes left over.** The remainder operator gives what is left after taking out whole hours: \`125 % 60\` is \`5\`.
3. **Two digits.** \`String(5)\` is \`"5"\`, and \`padStart(2, "0")\` adds a zero to the front until it is two characters long: \`"05"\`. Numbers that already have two digits are left alone.

A template literal then puts the pieces together with the \`h\`, the space and the \`m\`.`,
  alternative: {
    code: 'function formatDuration(minutes) {\n  const hours = (minutes - (minutes % 60)) / 60;\n  const twoDigits = String((minutes % 60) + 100).slice(1);\n  return hours + "h " + twoDigits + "m";\n}\n',
    note: 'Taking away the left-over minutes leaves a whole number of hours, so dividing needs no rounding. Adding 100 to the minutes always gives three digits (5 becomes 105), and slice(1) drops the leading 1, leaving "05". Clever, but padStart says what it means more clearly.',
  },
});
