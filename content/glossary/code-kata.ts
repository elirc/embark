import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "code-kata",
  title: "Code kata",
  definition:
    "A small, well-defined practice problem that you solve on purpose to practise a skill, such as [test-driven development](/reference/test-driven-development). Its rules are known in advance, so you can focus on how you work rather than on what to build.",
  example: {
    files: {
      "main.js":
        '// A kata\'s rules, written as a test list before any code:\n// - each zone costs 2\n// - children under 12 pay half\n// - no ticket costs more than 10\nconsole.log("3 rules, 1 test each to start");\n',
    },
    mode: "console",
  },
  mistakes: ["Solving the whole kata in one go, which skips the practice it is meant for."],
  lessons: ["debugging-and-testing/test-driven-development"],
});
