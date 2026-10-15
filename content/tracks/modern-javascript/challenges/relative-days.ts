import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "relative-days",
  track: "modern-javascript",
  title: "Five minutes ago",
  difficulty: "easy",
  access: "pro",
  concepts: ["intl", "locale", "math", "lookup-object"],
  statement: `A chat app shows times as "5 minutes ago" or "tomorrow" instead of a date. \`Intl.RelativeTimeFormat\` writes these phrases in any language:

\`\`\`js
const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
rtf.format(-5, "minute"); // "5 minutes ago"
rtf.format(1, "day");     // "tomorrow" (numeric: "auto" allows words like this)
\`\`\`

Write \`timeAgo(seconds, locale)\`. \`seconds\` is how far away a moment is: negative in the past, positive in the future. Pick the unit from the size of \`seconds\`, ignoring its sign:

| Size | Unit |
| --- | --- |
| less than 60 | \`"second"\` |
| less than 3,600 (an hour) | \`"minute"\` |
| less than 86,400 (a day) | \`"hour"\` |
| less than 604,800 (a week) | \`"day"\` |
| anything bigger | \`"week"\` |

Then divide by the unit's length in seconds, round to the nearest whole number with \`Math.round\` (round the size, then put the sign back), and format it with \`numeric: "auto"\`.

| Call | Returns |
| --- | --- |
| \`timeAgo(-30, "en")\` | \`"30 seconds ago"\` |
| \`timeAgo(90, "en")\` | \`"in 2 minutes"\` |
| \`timeAgo(-86400, "en")\` | \`"yesterday"\` |`,
  functionName: "timeAgo",
  starter: `function timeAgo(seconds, locale) {
  // 1. Choose the unit from Math.abs(seconds), using the table.
  // 2. Divide by that unit's size, round the size, and keep the sign.
  // 3. Format with new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).
  // This always says seconds:
  return new Intl.RelativeTimeFormat(locale).format(seconds, "second");
}
`,
  visibleTests: [
    { args: [-30, "en"], expected: "30 seconds ago" },
    { args: [90, "en"], expected: "in 2 minutes" },
    { args: [-86400, "en"], expected: "yesterday" },
  ],
  hiddenTests: [
    { args: [0, "en"], expected: "now", label: "zero seconds" },
    { args: [59, "en"], expected: "in 59 seconds", label: "just under a minute" },
    { args: [60, "en"], expected: "in 1 minute", label: "exactly a minute switches unit" },
    { args: [-18000, "en"], expected: "5 hours ago", label: "hours in the past" },
    { args: [259200, "en"], expected: "in 3 days", label: "days in the future" },
    { args: [864000, "en"], expected: "next week", label: "10 days rounds to 1 week" },
    { args: [-30, "de"], expected: "vor 30 Sekunden", label: "German" },
    { args: [86400, "de"], expected: "morgen", label: "German word for tomorrow" },
  ],
  solution: `const UNITS = [
  { unit: "second", size: 1, below: 60 },
  { unit: "minute", size: 60, below: 3600 },
  { unit: "hour", size: 3600, below: 86400 },
  { unit: "day", size: 86400, below: 604800 },
  { unit: "week", size: 604800, below: Infinity },
];

function timeAgo(seconds, locale) {
  const size = Math.abs(seconds);
  const { unit, size: unitSize } = UNITS.find((u) => size < u.below);
  const amount = Math.round(size / unitSize) * Math.sign(seconds);
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  return rtf.format(amount === 0 ? 0 : amount, unit);
}
`,
  explanation: `The unit table is **data**: a list of units, each with its size and the limit below which it is used. \`find\` picks the first unit whose limit is above the size, so the rules sit in one place and adding "month" later means adding one line.

Two details make the numbers come out right:

- The unit is chosen from \`Math.abs(seconds)\`. Choosing from \`seconds\` itself would treat every past moment (a negative number) as "less than 60" and say "5000 seconds ago".
- Rounding the size and then putting the sign back with \`Math.sign\` rounds the past and the future the same way. (\`Math.round(-1.5)\` is \`-1\` but \`Math.round(1.5)\` is \`2\`: \`Math.round\` always rounds halves up, towards positive numbers.) A small negative number such as \`-0.4\` rounds to \`-0\`; the \`amount === 0 ? 0 : amount\` step turns that into a plain \`0\` before it reaches the formatter.

\`numeric: "auto"\` lets the formatter use words such as "yesterday", "tomorrow", "now" and "next week". With the default, \`numeric: "always"\`, you would get "in 1 day". The phrases themselves come from the browser, in every language it knows, so \`"de"\` gives "vor 30 Sekunden" and "morgen" with no extra work.`,
  alternative: {
    code: `function timeAgo(seconds, locale) {
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const size = Math.abs(seconds);
  const sign = seconds < 0 ? -1 : 1;
  const say = (unitSize, unit) => rtf.format(sign * Math.round(size / unitSize), unit);
  if (size < 60) {
    return say(1, "second");
  }
  if (size < 3600) {
    return say(60, "minute");
  }
  if (size < 86400) {
    return say(3600, "hour");
  }
  if (size < 604800) {
    return say(86400, "day");
  }
  return say(604800, "week");
}
`,
    note: "The same rules as a chain of early returns, each with a small helper call. A comparison picks the sign, so zero counts as positive and still formats as \"now\".",
  },
});
