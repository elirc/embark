import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "pruning",
  title: "Pruning",
  definition:
    "Skipping a choice in a [backtracking](/reference/backtracking) search as soon as it is clear that it cannot lead to a valid answer. One check cuts off every path that would start with that choice, so the search visits far fewer paths.",
  example: {
    files: {
      "main.js":
        '// Pairs of digits from 1 to 5 that add up to 6, smaller digit first.\nlet checked = 0;\nfor (let a = 1; a <= 5; a++) {\n  for (let b = a; b <= 5; b++) {\n    checked++;\n    if (a + b > 6) {\n      break; // prune: bigger b only makes the sum bigger\n    }\n    if (a + b === 6) {\n      console.log(a, b);\n    }\n  }\n}\nconsole.log("pairs checked:", checked);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Pruning with a check that is not certain, which throws away valid answers along with the dead ends.",
    "Checking a rule only once the answer is complete, instead of as soon as each choice is made.",
  ],
  lessons: ["algorithms/backtracking"],
});
