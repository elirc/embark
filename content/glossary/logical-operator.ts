import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "logical-operator",
  title: "Logical operator",
  definition:
    "An operator that combines or flips conditions: `&&` (and) is true when both sides are true, `||` (or) when at least one side is true, and `!` (not) flips a value. JavaScript works out `!` first, then `&&`, then `||`.",
  example: {
    files: {
      "main.js":
        'const height = 135;\nconsole.log(height >= 120 && height <= 200);\nconst day = "Sunday";\nconsole.log(day === "Saturday" || day === "Sunday");\nconsole.log(!(height > 150));\n',
    },
    mode: "console",
  },
  mistakes: [
    'Writing `day === "Saturday" || "Sunday"`. The right side is only a string; compare `day` on both sides.',
    "Writing a range as `20 <= x <= 100`. JavaScript compares the first boolean with 100; write `x >= 20 && x <= 100`.",
    "Typing a single `&` or `|`. Those work on the binary digits of numbers; logical operators use two characters.",
  ],
  lessons: ["decisions-and-loops/logical-operators"],
});
