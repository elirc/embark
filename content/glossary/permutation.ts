import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "permutation",
  title: "Permutation",
  definition:
    "One ordering of a set of items, using each item exactly once. `n` different items have `n × (n - 1) × … × 1` permutations: 3 items have 6, and 10 items have 3,628,800.",
  example: {
    files: {
      "main.js":
        'const letters = ["a", "b", "c"];\nfor (const first of letters) {\n  for (const second of letters) {\n    for (const third of letters) {\n      if (first !== second && second !== third && first !== third) {\n        console.log(first + second + third);\n      }\n    }\n  }\n}\n',
    },
    mode: "console",
  },
  mistakes: [
    "Counting arrangements that use an item twice, such as `aab`; a permutation uses each item once.",
    "Expecting a permutation search to stay fast as the input grows: each extra item multiplies the work.",
  ],
  lessons: ["algorithms/backtracking"],
});
