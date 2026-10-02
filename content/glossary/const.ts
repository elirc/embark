import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "const",
  title: "const",
  definition:
    "The keyword that declares a variable which can never be reassigned. It must get its value on the same line. Use `const` by default, and switch to [let](/reference/let) only when a value has to change.",
  example: {
    files: {
      "main.js": "const daysInWeek = 7;\nconsole.log(daysInWeek);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Using `const` for a counter or total that changes, which stops with `TypeError: Assignment to constant variable.`",
    "Writing `const total;` with no value. A const needs its value straight away.",
  ],
  lessons: ["first-steps/variables"],
});
