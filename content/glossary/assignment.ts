import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "assignment",
  title: "Assignment",
  definition:
    "Storing a value in a variable with `=`. JavaScript works out the right side first, then stores the result in the variable on the left. Read `=` as 'becomes', not 'equals'.",
  example: {
    files: {
      "main.js": "let score = 10;\nscore = score + 5;\nconsole.log(score);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Swapping the two sides. The variable goes on the left: `total = 5`, never `5 = total`.",
    "Reading `=` as a question ('is it equal?'). A single `=` always stores a value.",
  ],
  lessons: ["first-steps/variables"],
});
