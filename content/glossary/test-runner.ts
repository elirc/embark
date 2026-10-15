import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "test-runner",
  title: "Test runner",
  definition:
    "A library that collects tests, runs them one at a time and reports which passed and which failed. Hoist's is `hoist/test`: `test(name, fn)` registers a test, the tests run after the rest of the file, and the console shows a `✓` or `✗` line per test and a count at the end.",
  example: {
    files: {
      "main.js":
        'import { test, expect } from "hoist/test";\n\ntest("passes", () => {\n  expect(1 + 1).toBe(2);\n});\n\ntest("fails, and the next test still runs", () => {\n  expect("tea").toBe("Tea");\n});\n\ntest("passes too", () => {\n  expect([1, 2]).toHaveLength(2);\n});\n',
    },
    mode: "console",
  },
  mistakes: [
    "Expecting a failing test to stop the program. The runner reports it and moves on to the next test.",
    "Calling `test` inside another test. Register every test at the top level or inside `describe`.",
  ],
  lessons: ["debugging-and-testing/first-tests"],
});
