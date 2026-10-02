import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "break",
  title: "break",
  definition:
    "A statement that leaves the nearest loop (or `switch`) at once. The rest of the block is skipped, no more iterations run, and the program carries on after the loop.",
  example: {
    files: {
      "main.js":
        'for (let n = 50; n <= 100; n++) {\n  if (n % 7 === 0) {\n    console.log("First multiple of 7:", n);\n    break;\n  }\n}\nconsole.log("Search over");\n',
    },
    mode: "console",
  },
  mistakes: [
    "Expecting `break` inside an inner loop to stop the outer loop too. It only leaves the loop it is directly in.",
    "Using `break` when you only want to skip one iteration. That is what `continue` does.",
  ],
  lessons: ["decisions-and-loops/switch-and-conditional", "decisions-and-loops/break-and-continue"],
});
