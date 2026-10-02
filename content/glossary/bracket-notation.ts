import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "bracket-notation",
  title: "Bracket notation",
  definition:
    'Reading or setting a [property](/reference/property) with the key as a string in square brackets: `stock["plums"]`, or `stock[fruit]` when the key is in a variable. The expression in the brackets is worked out first, then used as the key.',
  example: {
    files: {
      "main.js":
        'const stock = { apples: 12, plums: 7 };\nconst fruit = "plums";\nconsole.log(stock[fruit]);\nstock["pears"] = 3;\nconsole.log(stock);\n',
    },
    mode: "console",
  },
  mistakes: [
    'Putting the variable in quotes, as in `stock["fruit"]`. That looks up the key called fruit, not the value of the variable.',
    "Forgetting the quotes for a fixed key: `stock[plums]` looks for a variable called plums.",
  ],
  lessons: ["arrays-and-objects/objects"],
});
