import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "for-of-loop",
  title: "for...of loop",
  definition:
    "A loop that visits each item of an array (or each character of a string) in order, with no counter: `for (const item of list) { ... }`. Use it when you need the items but not their positions.",
  example: {
    files: {
      "main.js":
        'const names = ["Ada", "Lin", "Sam"];\nfor (const name of names) {\n  console.log(`Hello, ${name}!`);\n}\n',
    },
    mode: "console",
  },
  mistakes: [
    "Writing `in` instead of `of`. `for...in` gives the positions, as strings, not the items.",
    "Reassigning the loop variable and expecting the array to change. Use an index loop to change items in place.",
  ],
  lessons: ["arrays-and-objects/for-of"],
});
