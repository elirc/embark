import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "unit-test",
  title: "Unit test",
  definition:
    "A small piece of code that runs one unit of a program, usually one function, with a chosen input and checks the result with an [assertion](/reference/assertion). Unit tests prove the code works now and keep proving it after every change.",
  example: {
    files: {
      "main.js":
        'import { test, expect } from "hoist/test";\n\nfunction double(n) {\n  return n * 2;\n}\n\ntest("doubles a number", () => {\n  expect(double(4)).toBe(8);\n});\n',
    },
    mode: "console",
  },
  mistakes: [
    "Testing many behaviours in one test, so a failure does not say which one broke.",
    "Testing only inputs where a broken version would give the same answer, such as a name that is already in capitals.",
  ],
  lessons: ["debugging-and-testing/first-tests"],
});
