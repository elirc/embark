import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "type-conversion",
  title: "Type conversion",
  definition:
    'Turning a value of one type into another. `Number("42")` gives the number `42`, `String(42)` gives the string `"42"`, and `price.toFixed(2)` gives a string rounded to two decimal places.',
  example: {
    files: {
      "main.js":
        'console.log(Number("40") + Number("2"));\nconsole.log(String(40) + String(2));\nconst price = 4.567;\nconsole.log(price.toFixed(2));\n',
    },
    mode: "console",
  },
  mistakes: [
    'Adding values that came from a form without converting them, so `"40" + "2"` gives `"402"`.',
    'Converting text that is not a number, such as `Number("ten")`, which gives NaN.',
    "Forgetting that `toFixed` returns a string, not a number.",
  ],
  lessons: ["first-steps/calling-functions", "decisions-and-loops/truthy-and-falsy"],
});
