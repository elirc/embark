import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "iteration",
  title: "Iteration",
  definition:
    "One run of a loop's block. A loop that prints 1, 2 and 3 makes three iterations. To iterate means to repeat, one iteration at a time.",
  example: {
    files: {
      "main.js": 'for (let i = 1; i <= 3; i++) {\n  console.log("Iteration", i);\n}\n',
    },
    mode: "console",
  },
  mistakes: [
    "Counting the final check of the condition as an iteration. When the condition is false, the block does not run, so no iteration happens.",
  ],
  lessons: ["decisions-and-loops/while-loops"],
});
