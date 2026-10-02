import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "block-scope",
  title: "Block scope",
  definition:
    "A `let` or `const` declared inside a [block](/reference/block), such as the body of an `if` or a loop, exists only inside that block. A loop variable declared in a `for` head belongs to the loop.",
  example: {
    files: {
      "main.js":
        'const size = 14;\nlet label;\nif (size > 10) {\n  const note = "inside the block";\n  console.log(note);\n  label = "large";\n} else {\n  label = "small";\n}\nconsole.log(label);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Declaring a variable inside an `if` and using it after the `if`. Declare it with `let` before the block and assign it inside.",
    "Reading a `for` loop's variable after the loop has ended.",
  ],
  lessons: ["functions/scope"],
});
