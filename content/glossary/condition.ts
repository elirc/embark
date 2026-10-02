import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "condition",
  title: "Condition",
  definition:
    "The expression in the round brackets of an `if`, `else if` or `while` that decides what runs next, such as `temperature > 28`. It usually gives a boolean; any other value is treated as true or false by the [truthy](/reference/truthy) and [falsy](/reference/falsy) rules.",
  example: {
    files: {
      "main.js":
        'const temperature = 31;\nconst isHot = temperature > 28;\nconsole.log(isHot);\nif (isHot) {\n  console.log("Bring water.");\n}\n',
    },
    mode: "console",
  },
  mistakes: [
    "Writing `=` instead of `===` in a condition. A single `=` assigns a value instead of comparing.",
    "Leaving out the round brackets, as in `if x > 5 {`. The brackets are part of the syntax.",
  ],
  lessons: ["decisions-and-loops/if-else"],
});
