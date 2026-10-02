import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "synchronous",
  title: "Synchronous code",
  definition:
    "Code that runs line by line, each line finishing before the next one starts. While synchronous code runs, nothing else can: JavaScript runs one thing at a time, on one [call stack](/reference/call-stack).",
  example: {
    files: {
      "main.js":
        'console.log("one");\nconst total = 2 + 3;\nconsole.log("two, and the total is", total);\nconsole.log("three");\n',
    },
    mode: "console",
  },
  mistakes: [
    "Writing a long synchronous loop and expecting clicks or timers to be handled while it runs. They wait until it is done.",
  ],
  lessons: ["async/call-stack-and-event-loop"],
});
