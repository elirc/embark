import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "interval",
  title: "Interval",
  definition:
    "A [timer](/reference/timer) that repeats. `setInterval(fn, ms)` runs `fn` every `ms` milliseconds, each run being a tick, until `clearInterval(id)` stops it with the id `setInterval` returned.",
  example: {
    files: {
      "main.js":
        'let left = 3;\nconst id = setInterval(() => {\n  console.log(`${left}...`);\n  left = left - 1;\n  if (left === 0) {\n    clearInterval(id);\n    console.log("stopped");\n  }\n}, 100);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Never calling `clearInterval`, so the interval keeps running and the count goes negative.",
    "Starting a second interval each time a button is clicked, so the ticks come twice as fast.",
  ],
  lessons: ["the-dom/timers-and-animation"],
});
