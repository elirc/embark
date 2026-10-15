import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "print-debugging",
  title: "Print debugging",
  definition:
    "Finding a bug by adding temporary `console.log` lines, called probes, that show values at chosen points in a program. Give each probe a label, and add `typeof` when a type might be wrong. Delete the probes once the bug is fixed.",
  example: {
    files: {
      "main.js":
        'let total = 0;\nfor (const price of [3, "4", 5]) {\n  total = total + price;\n  console.log("total after", price, "is", total, typeof total);\n}\n',
    },
    mode: "console",
  },
  mistakes: [
    "Printing values without labels, so you cannot tell which probe printed which line.",
    "Leaving probes in the program after the bug is fixed.",
  ],
  lessons: ["debugging-and-testing/debugging-method"],
});
