import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "loop",
  title: "Loop",
  definition:
    "Code that runs a block of statements again and again while a condition stays true. JavaScript's main loops are the [while loop](/reference/while-loop) and the [for loop](/reference/for-loop). Each run of the block is one [iteration](/reference/iteration).",
  example: {
    files: {
      "main.js":
        'let lap = 1;\nwhile (lap <= 3) {\n  console.log("Lap", lap);\n  lap++;\n}\nconsole.log("Race over");\n',
    },
    mode: "console",
  },
  mistakes: [
    "Forgetting to change anything that the condition depends on, so the loop never ends.",
    "Putting a line inside the loop's curly brackets when it should run only once, after the loop.",
  ],
  lessons: ["decisions-and-loops/while-loops"],
});
