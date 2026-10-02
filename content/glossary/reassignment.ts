import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "reassignment",
  title: "Reassignment",
  definition:
    "Giving an existing variable a new value, as in `score = 20;`. The old value is replaced. Only variables declared with `let` can be reassigned.",
  example: {
    files: {
      "main.js": 'let mood = "sleepy";\nconsole.log(mood);\nmood = "awake";\nconsole.log(mood);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Reassigning a `const`, which stops the program with a TypeError.",
    "Adding `let` in front of the reassignment, which tries to declare the variable a second time.",
  ],
  lessons: ["first-steps/variables"],
});
