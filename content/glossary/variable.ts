import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "variable",
  title: "Variable",
  definition:
    "A name attached to a value, so a program can keep the value and use it again. Create one with [const](/reference/const) or [let](/reference/let); after that, writing the name means 'the value stored here'.",
  example: {
    files: {
      "main.js":
        'const greeting = "Hi";\nconsole.log(greeting);\nconsole.log(greeting, "again");\n',
    },
    mode: "console",
  },
  mistakes: [
    "Using a variable on a line above the one that declares it.",
    'Putting the name in quotes, as in `console.log("greeting")`, which prints the word instead of the value.',
    "Spelling the name with different capitals in different places. `Score` and `score` are two names.",
  ],
  lessons: ["first-steps/variables"],
});
