import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "let",
  title: "let",
  definition:
    "The keyword that declares a variable whose value can change later. Reassign it by writing the name, `=` and the new value, without `let`.",
  example: {
    files: {
      "main.js": "let lives = 3;\nlives = 2;\nconsole.log(lives);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Writing `let` again when reassigning. `let lives = 2;` a second time is an error; write `lives = 2;`.",
    "Using `let` for values that never change. Prefer [const](/reference/const) so they cannot change by accident.",
  ],
  lessons: ["first-steps/variables"],
});
