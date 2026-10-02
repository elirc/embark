import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "utc",
  title: "UTC",
  definition:
    'Coordinated Universal Time: the world\'s reference clock, with no time zone offset and no summer time. A date string ending in `Z` is in UTC, the `getUTC...` getters answer in UTC, and `timeZone: "UTC"` makes an Intl date formatter show the UTC day, so a program prints the same result on every computer.',
  example: {
    files: {
      "main.js":
        'const meeting = new Date("2026-11-30T23:45:00Z");\nconsole.log(meeting.getUTCDate(), meeting.getUTCHours());\nconst day = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" });\nconsole.log(day.format(meeting));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Using local getters such as `getHours()` and expecting the same answer everywhere. They follow the computer's time zone.",
    'Leaving the `Z` off a string with a time, as in `"2026-03-14T09:30"`, which is then read as local time.',
  ],
  lessons: ["modern-javascript/dates-numbers-intl"],
});
