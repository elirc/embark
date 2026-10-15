import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "console",
  title: "Console",
  definition:
    "A panel that shows the lines of text a program writes while it runs. You write to it with `console.log`. In Hoist it sits under the editor; in a web browser it is part of the developer tools.",
  example: {
    files: { "main.js": 'console.log("This line appears in the console.");\n' },
    mode: "console",
  },
  mistakes: [
    "Expecting the console to show output that nothing printed. Only values you pass to `console.log` (or a similar function) appear there.",
    "Typing `Console` with a capital C. JavaScript names are case-sensitive, so it must be `console`.",
  ],
  lessons: ["first-steps/what-is-a-program", "first-steps/printing"],
});
