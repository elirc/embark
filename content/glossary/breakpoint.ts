import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "breakpoint",
  title: "Breakpoint",
  definition:
    "A line where browser developer tools pause a running program so you can look at its variables and step on line by line. A `debugger;` statement does the same while the tools are open. Hoist runs code in a sandbox that never pauses, so `debugger;` does nothing here; use the Visualize button to step through a recorded run instead.",
  example: {
    files: {
      "main.js":
        '// In a browser with developer tools open, this would pause before the log.\n// In Hoist it does nothing, and the program carries on.\ndebugger;\nconsole.log("still running");\n',
    },
    mode: "console",
  },
  mistakes: [
    "Leaving `debugger;` statements in code that other people will run with their tools open.",
    "Expecting a breakpoint to work without the developer tools open.",
  ],
  lessons: ["debugging-and-testing/debugging-method"],
});
