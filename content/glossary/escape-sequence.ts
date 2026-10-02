import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "escape-sequence",
  title: "Escape sequence",
  definition:
    "A backslash followed by a character inside a string, standing for one special character: `\\n` is a new line, `\\\"` a double quote, `\\'` a single quote and `\\\\` one backslash.",
  example: {
    files: {
      "main.js": 'console.log("She said \\"hi\\".");\nconsole.log("Line one\\nLine two");\n',
    },
    mode: "console",
  },
  mistakes: [
    "Using a forward slash `/n` instead of a backslash `\\n`.",
    "Escaping when a different quote would be simpler: `'She said \"hi\"'` needs no backslashes.",
  ],
  lessons: ["first-steps/strings"],
});
