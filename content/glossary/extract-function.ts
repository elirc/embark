import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "extract-function",
  title: "Extract function",
  definition:
    "A [refactoring](/reference/refactoring) step: move a piece of code into a new function with a clear name, then call that function where the code used to be. Repeated code becomes one function called from several places.",
  example: {
    files: {
      "main.js":
        "function withVat(price) {\n  return Math.round(price * 1.2 * 100) / 100;\n}\n\nconst lamp = withVat(30);\nconst rug = withVat(45.5);\nconsole.log(lamp, rug);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Changing the calculation while moving it, which turns a refactor into a behaviour change.",
    "Leaving a variable the extracted code needs outside the function instead of passing it in as a parameter.",
  ],
  lessons: ["debugging-and-testing/refactoring"],
});
