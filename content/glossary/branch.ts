import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "branch",
  title: "Branch",
  definition:
    "One of the possible paths through a decision, such as the `if` block, an `else if` block or the `else` block of an if statement, or one `case` of a switch statement. Each time the program runs, the conditions decide which branch it takes.",
  example: {
    files: {
      "main.js":
        'const grams = 640;\nif (grams <= 100) {\n  console.log("Letter rate");\n} else if (grams <= 2000) {\n  console.log("Parcel rate");\n} else {\n  console.log("Too heavy");\n}\n',
    },
    mode: "console",
  },
  mistakes: [
    "Putting a wide condition in an early branch, so it catches values meant for a later one. The first true condition wins.",
    "Forgetting a final `else` when every value must lead somewhere, so some values take no branch at all.",
  ],
  lessons: ["decisions-and-loops/if-else"],
});
