import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "program",
  title: "Program",
  definition:
    "A list of instructions that a computer follows, one after another. The instructions are written as text called code. Running a program means carrying out those instructions.",
  example: {
    files: {
      "main.js":
        '// A two-line program. The engine runs the lines from top to bottom.\nconsole.log("First instruction");\nconsole.log("Second instruction");\n',
    },
    mode: "console",
  },
  mistakes: [
    "Expecting the computer to guess what you meant. A program does exactly what its code says, nothing more.",
    "Expecting the lines to run in some other order. They run from the top down unless the code says otherwise.",
  ],
  lessons: ["first-steps/what-is-a-program"],
});
