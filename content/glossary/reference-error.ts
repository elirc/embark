import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "reference-error",
  title: "ReferenceError",
  definition:
    "An error that means the code uses a name JavaScript does not know at that point, as in `scroe is not defined`. It stops the program on that line; lines above it have already run.",
  example: {
    files: {
      "main.js":
        '// Correct: the name is spelled the same way in both places.\nconst userName = "Kai";\nconsole.log(userName);\n',
    },
    mode: "console",
  },
  mistakes: [
    "A typo or different capitals, such as `username` for `userName` or `Console` for `console`.",
    "Using a variable on a line above the one that declares it.",
    "Forgetting the quotes around text, so JavaScript reads the word as a name.",
  ],
  lessons: ["first-steps/reading-errors", "modern-javascript/error-types"],
});
