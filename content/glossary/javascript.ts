import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "javascript",
  title: "JavaScript",
  definition:
    "The programming language of the web. Every web browser can run JavaScript, and it also runs on servers and inside many apps. It has strict rules (its syntax) about how code must be written.",
  example: {
    files: { "main.js": 'console.log("This line was run by JavaScript.");\n' },
    mode: "console",
  },
  mistakes: [
    "Confusing JavaScript with Java. They are two different languages with different rules.",
    "Using a command from another language, such as `print(...)`. In JavaScript you show text with `console.log(...)`.",
  ],
  lessons: ["first-steps/what-is-a-program"],
});
