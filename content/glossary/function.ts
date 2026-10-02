import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "function",
  title: "Function",
  definition:
    'A named action you can run. You run (call) a function by writing round brackets after its name, with any arguments inside them, for example `console.log("Hi")` or `move(40)`.',
  example: {
    files: {
      "main.js":
        '// console.log is a function: call it by name, with brackets.\nconsole.log("Called once");\nconsole.log("Called again");\n',
    },
    mode: "console",
  },
  mistakes: [
    "Writing the name without brackets, such as `console.log`. That only names the function; it does not run it.",
    "Expecting a function to run before the line that calls it. A call runs when the program reaches it.",
  ],
  lessons: [
    "first-steps/printing",
    "first-steps/calling-functions",
    "functions/declaring-and-calling",
  ],
});
