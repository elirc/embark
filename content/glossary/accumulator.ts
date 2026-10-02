import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "accumulator",
  title: "Accumulator",
  definition:
    'A variable that collects a result across the iterations of a loop. It starts before the loop (at `0` for a sum, `""` for text) and grows on every iteration, usually with `+=`.',
  example: {
    files: {
      "main.js":
        'let sum = 0;\nlet stars = "";\nfor (let i = 1; i <= 4; i++) {\n  sum += i;\n  stars += "*";\n}\nconsole.log(sum, stars);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Declaring the accumulator inside the loop, so it starts again from nothing on every iteration.",
    "Forgetting to give it a starting value. `let sum;` holds undefined, and undefined plus a number is NaN.",
  ],
  lessons: ["decisions-and-loops/for-loops", "arrays-and-objects/reduce"],
});
