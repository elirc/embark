import { defineChallenge } from "@/lib/content/define";

const yoga = { days: ["mon", "wed"], times: ["09:30"], skip: [] };

export default defineChallenge({
  id: "next-weekly-slot",
  track: "modern-javascript",
  title: "The next class times",
  difficulty: "hard",
  access: "pro",
  concepts: ["date-object", "utc", "timestamp", "array-sort", "for-loop"],
  statement: `A sports centre's booking page shows the next few times a weekly class runs. Write \`nextSlots(rule, from, count)\` that returns the next \`count\` slots strictly **after** \`from\`, as ISO strings such as \`"2026-10-19T09:30:00.000Z"\` (what \`toISOString()\` gives).

\`rule\` describes the class, all in **UTC**:

- \`days\`: the weekdays it runs, as \`"sun"\`, \`"mon"\`, \`"tue"\`, \`"wed"\`, \`"thu"\`, \`"fri"\`, \`"sat"\`;
- \`times\`: the start times on those days, as \`"HH:MM"\`, in any order;
- \`skip\`: dates with no class at all (holidays), as \`"YYYY-MM-DD"\`.

\`from\` is any date text \`new Date\` understands, possibly with a time zone offset such as \`+02:00\`. A slot exactly at \`from\` does not count. Look only at \`from\`'s UTC date and the 366 days after it; if fewer than \`count\` slots exist in that time, return the ones you found.

| Call | Returns |
| --- | --- |
| \`nextSlots({ days: ["mon", "wed"], times: ["09:30"], skip: [] }, "2026-10-15T12:00:00Z", 3)\` | \`["2026-10-19T09:30:00.000Z", "2026-10-21T09:30:00.000Z", "2026-10-26T09:30:00.000Z"]\` |
| \`nextSlots({ days: ["mon"], times: ["14:00", "09:30"], skip: [] }, "2026-10-19T09:00:00Z", 2)\` | \`["2026-10-19T09:30:00.000Z", "2026-10-19T14:00:00.000Z"]\` |
| \`nextSlots({ days: ["fri"], times: ["18:00"], skip: ["2026-12-25"] }, "2026-12-20T00:00:00Z", 2)\` | \`["2027-01-01T18:00:00.000Z", "2027-01-08T18:00:00.000Z"]\` |

\`Date.UTC(year, monthIndex, day, hours, minutes)\` gives a timestamp in milliseconds, and it rolls over correctly: day 32 of a month is the 1st or 2nd of the next. \`getUTCDay()\` gives the weekday as a number, \`0\` for Sunday.`,
  functionName: "nextSlots",
  starter: `function nextSlots(rule, from, count) {
  // 1. Read from as a timestamp. Take its UTC year, month and day.
  // 2. For each day offset 0, 1, 2, ... up to 366: build that day with Date.UTC,
  //    skip it unless its weekday is in rule.days and its date is not in rule.skip.
  // 3. For each time, in order from earliest to latest, build the slot; keep
  //    it only if it is later than from. Stop once you have count slots.
  // This uses the computer's own time zone and ignores most of the rules.
  const start = new Date(from);
  const slots = [];
  for (let day = 1; slots.length < count && day <= 366; day++) {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + day);
    slots.push(date.toISOString());
  }
  return slots;
}
`,
  visibleTests: [
    {
      args: [yoga, "2026-10-15T12:00:00Z", 3],
      expected: ["2026-10-19T09:30:00.000Z", "2026-10-21T09:30:00.000Z", "2026-10-26T09:30:00.000Z"],
    },
    {
      args: [{ days: ["mon"], times: ["14:00", "09:30"], skip: [] }, "2026-10-19T09:00:00Z", 2],
      expected: ["2026-10-19T09:30:00.000Z", "2026-10-19T14:00:00.000Z"],
    },
    {
      args: [{ days: ["fri"], times: ["18:00"], skip: ["2026-12-25"] }, "2026-12-20T00:00:00Z", 2],
      expected: ["2027-01-01T18:00:00.000Z", "2027-01-08T18:00:00.000Z"],
    },
  ],
  hiddenTests: [
    { args: [yoga, "2026-10-19T09:30:00Z", 1], expected: ["2026-10-21T09:30:00.000Z"], label: "a slot exactly at from does not count" },
    {
      args: [yoga, "2026-10-19T11:29:00+02:00", 1],
      expected: ["2026-10-19T09:30:00.000Z"],
      label: "from with a time zone offset",
    },
    { args: [yoga, "2026-10-15T12:00:00Z", 0], expected: [], label: "no slots asked for" },
    {
      args: [{ days: ["tue"], times: ["07:00"], skip: [] }, "2028-02-27T10:00:00Z", 2],
      expected: ["2028-02-29T07:00:00.000Z", "2028-03-07T07:00:00.000Z"],
      label: "a leap day",
    },
    {
      args: [{ days: ["thu", "mon"], times: ["23:45", "00:15"], skip: ["2026-12-31"] }, "2026-12-30T12:00:00Z", 3],
      expected: ["2027-01-04T00:15:00.000Z", "2027-01-04T23:45:00.000Z", "2027-01-07T00:15:00.000Z"],
      label: "across the new year, with a skipped day and unsorted times",
    },
    { args: [{ days: [], times: ["10:00"], skip: [] }, "2026-10-15T12:00:00Z", 2], expected: [], label: "a class with no days" },
    {
      args: [{ days: ["sun", "sat"], times: ["08:00"], skip: ["2026-10-17"] }, "2026-10-16T23:59:59Z", 2],
      expected: ["2026-10-18T08:00:00.000Z", "2026-10-24T08:00:00.000Z"],
      label: "a skipped Saturday",
    },
  ],
  solution: `const DAY_NAMES = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const DAY_MS = 24 * 60 * 60 * 1000;

function nextSlots(rule, from, count) {
  const fromMs = new Date(from).getTime();
  const fromDate = new Date(fromMs);
  const firstDay = Date.UTC(fromDate.getUTCFullYear(), fromDate.getUTCMonth(), fromDate.getUTCDate());
  const times = [...rule.times].sort(); // "HH:MM" texts sort in time order
  const slots = [];
  for (let offset = 0; offset <= 366 && slots.length < count; offset++) {
    const day = new Date(firstDay + offset * DAY_MS);
    const dateText = day.toISOString().slice(0, 10);
    if (!rule.days.includes(DAY_NAMES[day.getUTCDay()]) || rule.skip.includes(dateText)) {
      continue;
    }
    for (const time of times) {
      const [hours, minutes] = time.split(":").map(Number);
      const slot = Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), hours, minutes);
      if (slot > fromMs && slots.length < count) {
        slots.push(new Date(slot).toISOString());
      }
    }
  }
  return slots;
}
`,
  explanation: `Dates are easiest to handle as **timestamps**: milliseconds since 1 January 1970 UTC. A timestamp means the same instant everywhere, so \`"2026-10-19T11:29:00+02:00"\` and \`"2026-10-19T09:29:00Z"\` become the same number, and "after \`from\`" is a plain \`>\`.

The search walks forward one day at a time from \`from\`'s **UTC** date:

- Days in UTC have no daylight-saving jumps, so adding \`24 * 60 * 60 * 1000\` milliseconds always lands on the next date, including 29 February and 1 January.
- \`toISOString().slice(0, 10)\` gives the \`"YYYY-MM-DD"\` text to compare with \`skip\`.
- \`getUTCDay()\` gives the weekday number, which indexes \`DAY_NAMES\`.

The times are sorted first, so slots on the same day come out in order even when the rule lists \`"14:00"\` before \`"09:30"\`. Because every time has the form \`"HH:MM"\` with two digits each, sorting the texts sorts the times.

The first day needs care: a time that day may already have passed. Comparing each slot with \`fromMs\` handles that, and \`>\` (not \`>=\`) leaves out a slot exactly at \`from\`.

The starter shows the classic trap: \`getFullYear\`, \`getDate\` and the \`new Date(y, m, d)\` constructor use the **computer's** time zone, so the same code gives different answers in Lima and in Tokyo. Use the \`UTC\` versions whenever the rule is in UTC.`,
  alternative: {
    code: `function nextSlots(rule, from, count) {
  const names = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  const after = new Date(from);
  const slots = [];
  const day = new Date(Date.UTC(after.getUTCFullYear(), after.getUTCMonth(), after.getUTCDate()));
  const minutes = rule.times
    .map((t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)))
    .sort((a, b) => a - b);
  for (let i = 0; i <= 366 && slots.length < count; i++) {
    const runs = rule.days.includes(names[day.getUTCDay()]);
    const skipped = rule.skip.includes(day.toISOString().slice(0, 10));
    if (runs && !skipped) {
      for (const m of minutes) {
        const slot = new Date(day.getTime() + m * 60 * 1000);
        if (slot > after && slots.length < count) {
          slots.push(slot.toISOString());
        }
      }
    }
    day.setUTCDate(day.getUTCDate() + 1);
  }
  return slots;
}
`,
    note: "Turn each time into minutes after midnight, sort those as numbers, and add them to the day's midnight. setUTCDate(getUTCDate() + 1) moves the day forward and rolls over months and years by itself; comparing two Date objects with > compares their timestamps.",
  },
});
