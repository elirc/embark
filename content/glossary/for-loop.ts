import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "for-loop",
  title: "for loop",
  definition:
    "A loop that keeps its three counting parts on one line: `for (start; test; update) { ... }`. The start runs once, the test is checked before every iteration, and the update runs after every iteration. A counter declared with `let` in the start exists only inside the loop.",
  example: {
    files: {
      "main.js":
        'for (let i = 1; i <= 3; i++) {\n  console.log("Up", i);\n}\nfor (let i = 10; i > 0; i -= 4) {\n  console.log("Down", i);\n}\n',
    },
    mode: "console",
  },
  mistakes: [
    "Separating the three parts with commas. They are separated by semicolons.",
    "Writing `<` when you mean `<=`, so the loop stops one iteration early.",
    "Reading the counter after the loop. A counter declared with `let` inside the brackets no longer exists there.",
  ],
  lessons: ["decisions-and-loops/for-loops"],
});
