import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "variable",
  title: "Variable",
  definition: "A named box that holds a value so you can use it later.",
  example: {
    files: { "main.js": 'const greeting = "Hi";\nconsole.log(greeting);\n' },
    mode: "console",
  },
  mistakes: ["Reading a variable before it is declared."],
  lessons: ["sample-track/greetings"],
});
