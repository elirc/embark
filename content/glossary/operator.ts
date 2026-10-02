import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "operator",
  title: "Operator",
  definition:
    "A symbol or keyword that works on one or more values and produces a new value. `+`, `*` and `%` are operators, and so are `=` and `typeof`.",
  example: {
    files: {
      "main.js": 'console.log(6 * 7);\nconsole.log("Hoi" + "st");\nconsole.log(typeof 6);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Using the letter `x` for multiplication. JavaScript uses `*`.",
    "Forgetting that the same operator can do different jobs: `+` adds numbers but joins strings.",
  ],
  lessons: ["first-steps/numbers"],
});
