import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "javascript-engine",
  title: "JavaScript engine",
  definition:
    "The part of a web browser (or another program) that reads JavaScript code and carries it out. It checks the syntax of the whole program first, then runs it line by line. In Hoist, the engine inside your own browser runs your code.",
  example: {
    files: {
      "main.js":
        'console.log("The engine ran this line first.");\nconsole.log("Then this one.");\n',
    },
    mode: "console",
  },
  mistakes: [
    "Expecting the engine to fix small mistakes. It never changes your code; it stops and reports an error instead.",
    "Thinking a syntax error only affects its own line. The engine checks the whole program first, so nothing runs at all.",
  ],
  lessons: ["first-steps/what-is-a-program"],
});
