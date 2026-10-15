import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "test-driven-development",
  title: "Test-driven development",
  definition:
    "Writing code test first, in short cycles of [red, green, refactor](/reference/red-green-refactor): write one failing test for the next small behaviour, write the simplest code that passes, then tidy up while every test stays green. Every line of code exists because a test asked for it. Often shortened to TDD.",
  example: {
    files: {
      "main.js":
        'import { test, expect } from "hoist/test";\n\n// Written second, just enough to pass the tests below.\nfunction isEven(n) {\n  return n % 2 === 0;\n}\n\n// Written first, one at a time, each seen failing before the code existed.\ntest("4 is even", () => {\n  expect(isEven(4)).toBe(true);\n});\n\ntest("7 is not even", () => {\n  expect(isEven(7)).toBe(false);\n});\n',
    },
    mode: "console",
  },
  mistakes: [
    "Writing several tests before making any of them pass, so many things are broken at once.",
    "Writing code that no test asks for yet. Add the test first.",
  ],
  lessons: ["debugging-and-testing/test-driven-development"],
});
