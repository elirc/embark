import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "declaration",
  title: "Declaration",
  definition:
    'A statement that creates a variable, such as `const planet = "Mars";`. It has a keyword (`const` or `let`), a name, and usually `=` and a starting value.',
  example: {
    files: {
      "main.js": 'const planet = "Mars";\nlet visits = 1;\nconsole.log(planet, visits);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Declaring the same name twice in the same place. To change a `let` variable, leave out the keyword.",
    'Forgetting the keyword, as in `planet = "Mars";`, when the variable does not exist yet.',
  ],
  lessons: ["first-steps/variables"],
});
