import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "refactoring",
  title: "Refactoring",
  definition:
    "Changing how code is written without changing what it does: renaming, splitting a function, removing a copy. Work in small steps and run the tests after each one, so you know at once if behaviour changed by accident.",
  example: {
    files: {
      "main.js":
        "// Before\nfunction area(w, h) {\n  return w * h;\n}\n\n// After: the same answers, clearer names\nfunction rectangleArea(width, height) {\n  return width * height;\n}\n\nconsole.log(area(3, 4), rectangleArea(3, 4));\n",
    },
    mode: "console",
  },
  mistakes: [
    "Fixing a bug or adding a feature in the same step as a refactor. Do one thing, check, then the other.",
    "Refactoring code that has no tests, so nothing tells you when an answer changes.",
  ],
  lessons: ["debugging-and-testing/test-driven-development", "debugging-and-testing/refactoring"],
});
