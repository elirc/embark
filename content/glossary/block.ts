import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "block",
  title: "Block",
  definition:
    "A group of statements wrapped in curly brackets `{ }`, such as the body of an if statement. The whole block runs or is skipped together. By convention the lines inside are indented by two spaces, and the closing `}` lines up with the line that opened the block.",
  example: {
    files: {
      "main.js":
        'const battery = 12;\nif (battery < 20) {\n  console.log("Battery low.");\n  console.log("Plug in soon.");\n}\nconsole.log("Check done.");\n',
    },
    mode: "console",
  },
  mistakes: [
    "Forgetting the closing `}`. The program then stops with `SyntaxError: Unexpected end of input`.",
    "Indenting a line as if it were inside a block when it sits outside the brackets. Only the brackets decide what belongs to the block.",
  ],
  lessons: ["decisions-and-loops/if-else"],
});
