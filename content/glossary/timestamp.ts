import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "timestamp",
  title: "Timestamp",
  definition:
    "A moment in time written as one number: the milliseconds since midnight UTC at the start of 1 January 1970. `date.getTime()` reads a date's timestamp, `new Date(timestamp)` turns one back into a date, and subtracting two dates gives the milliseconds between them.",
  example: {
    files: {
      "main.js":
        'const DAY_MS = 24 * 60 * 60 * 1000;\nconst start = new Date("2026-02-26T00:00:00Z");\nconst end = new Date(start.getTime() + 5 * DAY_MS);\nconsole.log(end.toISOString());\nconsole.log((end - start) / DAY_MS);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Treating a timestamp as seconds. JavaScript counts milliseconds, so one day is 86,400,000.",
    "Comparing day-of-month numbers to find the days between two dates. Subtract the dates instead.",
  ],
  lessons: ["modern-javascript/dates-numbers-intl"],
});
