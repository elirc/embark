import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "comparison-operator",
  title: "Comparison operator",
  definition:
    "An operator that compares two values and gives back a boolean: `>` (greater), `<` (smaller), `>=` (at least), `<=` (at most), `===` (the same) and `!==` (different). Arithmetic on either side is worked out before the comparison.",
  example: {
    files: {
      "main.js":
        'const battery = 64;\nconsole.log(battery > 20);\nconsole.log(battery <= 50);\nconsole.log(battery * 2 >= 128);\nconsole.log("apple" < "banana");\n',
    },
    mode: "console",
  },
  mistakes: [
    "Writing the two characters the other way round or with a space, as in `=>` or `> =`. Write `>=` and `<=`.",
    'Comparing numbers that are stored as text. `"10" < "9"` is `true`, because strings are compared character by character. Convert them with `Number()` first.',
    "Chaining comparisons as in maths. `1 < x < 3` does not test a range; join two comparisons with `&&` instead.",
  ],
  lessons: ["decisions-and-loops/booleans-and-comparisons"],
});
