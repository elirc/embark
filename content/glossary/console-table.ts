import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "console-table",
  title: "console.table",
  definition:
    "A console method that prints an array or object as a table: one row per item, one column per property, with an `(index)` column first. An odd value stands out more easily than in a long line of text.",
  example: {
    files: {
      "main.js":
        'console.table([\n  { item: "Tea", qty: 2 },\n  { item: "Mugs", qty: 1.5 },\n]);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Passing several values, as with `console.log`. `console.table` takes one array or object.",
    "Using it for a single number or string, which just prints the value.",
  ],
  lessons: ["arrays-and-objects/creating-arrays", "debugging-and-testing/debugging-method"],
});
