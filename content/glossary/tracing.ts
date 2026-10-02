import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "tracing",
  title: "Tracing",
  definition:
    "Running a program by hand, one line at a time, and writing down every value that changes. Tracing lets you predict what code prints and find the line where it goes wrong. A [trace table](/reference/trace-table) keeps the notes tidy.",
  example: {
    files: {
      "main.js":
        "let total = 0;\nfor (let i = 1; i <= 3; i++) {\n  total += i;\n  console.log(i, total);\n}\n",
    },
    mode: "console",
  },
  mistakes: [
    "Skipping lines because they look obvious. The bug is often in the line you skipped.",
    "Forgetting that the loop's test runs one last time, and is false, before the loop ends.",
  ],
  lessons: ["decisions-and-loops/tracing-loops"],
});
