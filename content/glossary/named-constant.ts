import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "named-constant",
  title: "Named constant",
  definition:
    "A `const` that gives a fixed value a name, declared once near the top of a file and used wherever the value is needed. Values that never change while the program runs are often written in capitals with underscores, such as `MAX_LOANS`, so they stand out from ordinary variables.",
  example: {
    files: {
      "main.js":
        "const MINUTES_PER_HOUR = 60;\nconst MAX_PLAYERS = 4;\n\nconsole.log(`2 hours is ${2 * MINUTES_PER_HOUR} minutes.`);\nconsole.log(`Up to ${MAX_PLAYERS} players.`);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Declaring the constant but still typing the number somewhere else, so the two can drift apart.",
    "Writing every variable in capitals. Capitals are for fixed settings, not for values a function works out.",
  ],
  lessons: ["debugging-and-testing/naming-and-readability"],
});
