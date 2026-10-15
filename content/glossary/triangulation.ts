import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "triangulation",
  title: "Triangulation",
  definition:
    "In [test-driven development](/reference/test-driven-development), adding a second example test so that a hard-coded answer can no longer pass. With one test, `return 2;` may be enough; a second test with a different input forces the general code.",
  example: {
    files: {
      "main.js":
        'import { test, expect } from "hoist/test";\n\nfunction fare(zones) {\n  return zones * 2; // `return 2;` would pass only the first test\n}\n\ntest("one zone costs 2", () => {\n  expect(fare(1)).toBe(2);\n});\n\ntest("three zones cost 6", () => {\n  expect(fare(3)).toBe(6);\n});\n',
    },
    mode: "console",
  },
  mistakes: [
    "Adding a second test with an input that gives the same answer, which forces nothing.",
  ],
  lessons: ["debugging-and-testing/test-driven-development"],
});
