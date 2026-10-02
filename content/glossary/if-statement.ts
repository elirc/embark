import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "if-statement",
  title: "if statement",
  definition:
    "A statement that runs a block of code only when its condition is true: `if (condition) { ... }`. It can add `else if (another condition) { ... }` branches and a final `else { ... }`. JavaScript tests the conditions from the top, and only the block of the first true one runs.",
  example: {
    files: {
      "main.js":
        'const seatsLeft = 3;\nif (seatsLeft === 0) {\n  console.log("Sold out");\n} else if (seatsLeft < 5) {\n  console.log("Almost full");\n} else {\n  console.log("Plenty of seats");\n}\n',
    },
    mode: "console",
  },
  mistakes: [
    "Putting a semicolon after the condition, as in `if (x > 5);`. That ends the if statement, so the block below runs every time.",
    "Writing a condition after a plain `else`. Use `else if (condition)` to test another condition.",
    "Using two separate if statements where only one branch should run. Chain them with `else if`.",
  ],
  lessons: ["decisions-and-loops/if-else"],
});
