import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "trace-table",
  title: "Trace table",
  definition:
    "A table you fill in while [tracing](/reference/tracing) a loop: one column per variable (plus the test and the output) and one row per iteration. Each row shows the values at the end of that iteration.",
  example: {
    files: {
      "main.js":
        "//  n | total\n//  1 |   0   before the loop\n//  4 |   1\n//  7 |   5\n// 10 |  12   n < 10 is false: stop\nlet total = 0;\nlet n = 1;\nwhile (n < 10) {\n  total += n;\n  n += 3;\n}\nconsole.log(total, n);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Filling in a cell before the line that changes it has run. Write each value after its line runs.",
  ],
  lessons: ["decisions-and-loops/tracing-loops"],
});
