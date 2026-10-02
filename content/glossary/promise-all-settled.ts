import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "promise-all-settled",
  title: "Promise.allSettled",
  definition:
    'Like [`Promise.all`](/reference/promise-all), but it never rejects. It waits for every promise and fulfils with one report per promise, in order: `{ status: "fulfilled", value }` or `{ status: "rejected", reason }`. Use it when partial results are still useful.',
  example: {
    files: {
      "main.js":
        'const reports = await Promise.allSettled([\n  Promise.resolve("news loaded"),\n  Promise.reject(new Error("weather is down")),\n]);\nfor (const report of reports) {\n  console.log(report.status, report.value ?? report.reason.message);\n}\n',
    },
    mode: "console",
  },
  mistakes: [
    "Reading `report.value` on a rejected report. Check `report.status` first; a rejected report has `reason` instead.",
    "Wrapping it in `try...catch` and expecting the catch to run on a failure. It never rejects.",
  ],
  lessons: ["async/promise-combinators"],
});
