import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "let",
  title: "let",
  definition: "Declares a variable that can be reassigned.",
  example: { files: { "main.js": "let n = 1;\nn = 2;\nconsole.log(n);\n" }, mode: "console" },
  mistakes: ["Using let for a value that never changes."],
  lessons: [],
});
