import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "math",
  title: "Math",
  definition:
    "A built-in group of ready-made maths functions and values. Call them with `Math.` and the name: `Math.round(x)` rounds to the nearest whole number, `Math.floor(x)` rounds down, `Math.ceil(x)` rounds up, and `Math.max(...)` and `Math.min(...)` pick the largest and smallest of their arguments.",
  example: {
    files: {
      "main.js":
        "console.log(Math.round(2.6), Math.floor(2.6), Math.ceil(2.1));\nconsole.log(Math.max(3, 11, 7), Math.min(3, 11, 7));\n",
    },
    mode: "console",
  },
  mistakes: [
    "Writing `math.round` with a small m. The name is `Math`, with a capital M.",
    "Expecting `Math.round` to change a variable. It gives back a new number; store or print it.",
  ],
  lessons: ["first-steps/numbers", "first-steps/calling-functions"],
});
