import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "column-number",
  title: "Column number",
  definition:
    "The position of a character on a line, counted from 1 at the start of the line. Errors and [stack frames](/reference/stack-frame) give a [line number](/reference/line-number) and a column, as in `cart.js:2:15`, so you can find the exact spot on a long line.",
  example: {
    files: {
      "main.js":
        '// In "  return item.price;" the word item starts at column 10:\n// two spaces, then "return " (7 characters), then item.\nconst line = "  return item.price;";\nconsole.log(line.indexOf("item") + 1);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Counting from 0. Columns start at 1, while string indexes start at 0.",
    "Forgetting that spaces at the start of a line count as columns.",
  ],
  lessons: ["debugging-and-testing/stack-traces"],
});
