import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "red-green-refactor",
  title: "Red, green, refactor",
  definition:
    "The cycle of [test-driven development](/reference/test-driven-development). Red: write one test for the next behaviour and watch it fail. Green: write the simplest code that makes every test pass. Refactor: improve the code without changing what it does, running the tests after each change.",
  example: {
    files: {
      "main.js":
        'import { test, expect } from "hoist/test";\n\n// Green: the simplest code that passes. Refactor later, on green.\nfunction greet(name) {\n  return "Hi, " + name;\n}\n\n// Red first: this test was written, and failed, before greet existed.\ntest("greets by name", () => {\n  expect(greet("Ada")).toBe("Hi, Ada");\n});\n',
    },
    mode: "console",
  },
  mistakes: [
    "Skipping red. A test you never saw fail may not test anything.",
    "Refactoring while a test is red, so you cannot tell whether the refactor broke something.",
  ],
  lessons: ["debugging-and-testing/test-driven-development"],
});
