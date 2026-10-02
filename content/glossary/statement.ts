import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "statement",
  title: "Statement",
  definition:
    'One complete instruction in a program, such as `console.log("Hi");`. Statements run from top to bottom, one after another, and usually sit on their own line ending with a semicolon.',
  example: {
    files: {
      "main.js":
        'console.log("First statement");\nconsole.log("Second statement");\nconsole.log("Third statement");\n',
    },
    mode: "console",
  },
  mistakes: [
    "Writing statements in the wrong order and expecting JavaScript to sort them out. It runs them exactly in the order written.",
    "Putting two statements on one line without a semicolon between them.",
  ],
  lessons: ["first-steps/printing"],
});
