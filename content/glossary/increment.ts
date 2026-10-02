import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "increment",
  title: "Increment",
  definition:
    "To add 1 to a variable. `count++` is the short way to write `count = count + 1` or `count += 1`. The variable must be declared with `let`.",
  example: {
    files: {
      "main.js": "let count = 5;\ncount++;\ncount++;\nconsole.log(count);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Writing `count + 1;` on its own line. That works out a value but never stores it, so count does not change.",
    "Using `++` on a `const`, which stops with `TypeError: Assignment to constant variable.`",
  ],
  lessons: ["decisions-and-loops/while-loops"],
});
