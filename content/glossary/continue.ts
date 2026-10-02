import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "continue",
  title: "continue",
  definition:
    "A statement that skips the rest of the current iteration and jumps to the next one. In a `for` loop the update still runs first; in a `while` loop the condition is checked straight away.",
  example: {
    files: {
      "main.js":
        "for (let i = 1; i <= 6; i++) {\n  if (i % 3 === 0) {\n    continue;\n  }\n  console.log(i);\n}\n",
    },
    mode: "console",
  },
  mistakes: [
    "Putting `continue` before the counter update in a while loop. The update is skipped too, so the loop can run forever.",
    "Using `continue` when you want the loop to stop. That is what `break` does.",
  ],
  lessons: ["decisions-and-loops/break-and-continue"],
});
