import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "arrange-act-assert",
  title: "Arrange, act, assert",
  definition:
    "The usual shape of a test. Arrange: set up the input. Act: call the code under test once and keep the result. Assert: check the result with `expect`. Keeping the three parts apart makes a test easy to read.",
  example: {
    files: {
      "main.js":
        'import { test, expect } from "hoist/test";\n\nfunction addTax(price) {\n  return price * 1.2;\n}\n\ntest("adds 20% tax", () => {\n  const price = 50; // arrange\n  const result = addTax(price); // act\n  expect(result).toBe(60); // assert\n});\n',
    },
    mode: "console",
  },
  mistakes: [
    "Acting several times in one test, so a failure does not say which call went wrong.",
    "Asserting before acting, which reads a result that does not exist yet.",
  ],
  lessons: ["debugging-and-testing/first-tests"],
});
