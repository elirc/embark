import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "console-log",
  title: "console.log",
  definition:
    "A function that prints its arguments as one line in the console. Several arguments are printed with a space between each one. Strings print without their quotes.",
  example: {
    files: {
      "main.js": 'console.log("Hello");\nconsole.log("Planets:", 8);\nconsole.log(2 + 3);\n',
    },
    mode: "console",
  },
  mistakes: [
    'Leaving out the round brackets: `console.log "Hi"` is not a call, so nothing is printed and the line is an error.',
    "Spelling it `console.Log` or `console.lg`. The name must match exactly.",
    'Joining text and a number with a missing comma, as in `console.log("Total:" 5)`. Separate arguments with commas.',
  ],
  lessons: ["first-steps/what-is-a-program", "first-steps/printing"],
});
