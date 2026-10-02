import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "is-weekend",
  track: "modern-javascript",
  title: "Is it the weekend?",
  difficulty: "easy",
  access: "pro",
  concepts: ["dates", "utc", "iso-strings"],
  statement: `A booking page charges more on weekends. Write \`isWeekend(iso)\` that takes a date as an **ISO string** (the \`YYYY-MM-DD\` format, optionally followed by a time) and returns \`true\` when that day is a Saturday or a Sunday in **UTC**, the shared world time with no time zone offset.

\`\`\`js
isWeekend("2026-10-03");           // true: a Saturday
isWeekend("2026-10-05");           // false: a Monday
isWeekend("2026-10-04T23:30:00Z"); // true: still Sunday in UTC
\`\`\`

\`new Date(iso)\` turns the text into a date. \`getUTCDay()\` then gives the day of the week as a number. Check the numbering before you use it: the starter guessed wrong.

Always use the \`getUTC...\` methods here. The ones without \`UTC\` (\`getDay\`, \`getHours\`) use the time zone of the computer running the code, so the same date could give different answers for different people.`,
  functionName: "isWeekend",
  starter: `function isWeekend(iso) {
  const day = new Date(iso).getUTCDay();
  return day >= 5;
}
`,
  visibleTests: [
    { args: ["2026-10-03"], expected: true },
    { args: ["2026-10-05"], expected: false },
    { args: ["2026-10-04T23:30:00Z"], expected: true },
  ],
  hiddenTests: [
    { args: ["2026-10-02"], expected: false, label: "a Friday" },
    { args: ["2026-10-04"], expected: true, label: "a Sunday" },
    {
      args: ["2026-10-04T23:30:00-05:00"],
      expected: false,
      label: "an offset that moves the time into Monday in UTC",
    },
    { args: ["2024-02-29T12:00:00Z"], expected: false, label: "a leap day on a Thursday" },
    { args: ["2026-12-26T00:00:00Z"], expected: true, label: "the first second of a Saturday" },
  ],
  solution: `function isWeekend(iso) {
  const day = new Date(iso).getUTCDay();
  return day === 0 || day === 6;
}
`,
  explanation: `\`getUTCDay()\` counts the week from **Sunday**: Sunday is \`0\`, Monday is \`1\`, and so on up to Saturday, \`6\`. The weekend is the two ends of that range, \`0\` and \`6\`. The starter assumed the week starts on Monday at \`0\`, so it called Fridays the weekend and missed Sundays.

The ISO string decides which moment you mean. \`"2026-10-04"\` with no time is read as midnight UTC. \`"2026-10-04T23:30:00-05:00"\` is half past eleven at night five hours behind UTC, which is already 04:30 on Monday in UTC. Reading the day with \`getUTCDay\` gives the same answer on every computer.`,
  alternative: {
    code: `const weekday = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "UTC" });

function isWeekend(iso) {
  const name = weekday.format(new Date(iso));
  return name === "Sat" || name === "Sun";
}
`,
    note: "Intl.DateTimeFormat can name the weekday in a fixed locale and time zone. Comparing names reads clearly and avoids remembering that Sunday is 0. The formatter is made once, outside the function, and reused.",
  },
});
