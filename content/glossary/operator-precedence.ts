import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "operator-precedence",
  title: "Operator precedence",
  definition:
    "The fixed order in which JavaScript works out operators: `**` first, then `*`, `/` and `%`, then `+` and `-`. Operators at the same level go from left to right, and round brackets always go first.",
  example: {
    files: {
      "main.js": "console.log(2 + 3 * 4);\nconsole.log((2 + 3) * 4);\nconsole.log(10 - 4 - 3);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Writing `a + b / 2` for an average. Only `b` is divided; write `(a + b) / 2`.",
    "Leaving out brackets when unsure. Extra brackets cost nothing and make the meaning clear.",
  ],
  lessons: ["first-steps/numbers", "decisions-and-loops/logical-operators"],
});
