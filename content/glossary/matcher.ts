import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "matcher",
  title: "Matcher",
  definition:
    "The method after `expect(value)` that decides whether a test passes: `toBe` (the same value), `toEqual` (the same contents), `toBeCloseTo` (decimals), `toContain`, `toHaveLength`, `toThrow` and more. Put `.not` before a matcher to check the opposite.",
  example: {
    files: {
      "main.js":
        'import { test, expect } from "hoist/test";\n\ntest("matchers", () => {\n  expect(2 + 2).toBe(4);\n  expect([1, 2]).toEqual([1, 2]);\n  expect(0.1 + 0.2).toBeCloseTo(0.3);\n  expect("teapot").toContain("pot");\n  expect("tea").not.toBe("Tea");\n});\n',
    },
    mode: "console",
  },
  mistakes: [
    "Using `toBe` for arrays and objects. Two lists with the same items are different objects; use `toEqual`.",
    "Using `toBe` for decimal results such as `0.1 + 0.2`. Use `toBeCloseTo`.",
  ],
  lessons: ["debugging-and-testing/first-tests"],
});
