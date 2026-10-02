import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "date-object",
  title: "Date object",
  definition:
    'A built-in object that holds one moment in time as a [timestamp](/reference/timestamp). Make one from an ISO string (`new Date("2026-03-14T09:30:00Z")`) or a timestamp, and read its parts with getters such as `getUTCFullYear()`, `getUTCMonth()` (counted from 0) and `getUTCDate()`. Setters such as `setUTCDate()` change the object itself.',
  example: {
    files: {
      "main.js":
        'const launch = new Date("2026-03-14T09:30:00Z");\nconsole.log(launch.getUTCFullYear());\nconsole.log(launch.getUTCMonth() + 1); // 3, for March\nconsole.log(launch.toISOString());\n',
    },
    mode: "console",
  },
  mistakes: [
    "Forgetting that months count from 0, so `getUTCMonth()` gives 6 for July.",
    "Mixing up `getUTCDate()` (day of the month) and `getUTCDay()` (day of the week, 0 for Sunday).",
    "Changing a date with a setter when other code still holds the same object. Copy it first with `new Date(date)`.",
    "Using `new Date()` with no arguments in code that must give the same result every run. It means right now.",
  ],
  lessons: ["modern-javascript/dates-numbers-intl"],
});
