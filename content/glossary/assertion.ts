import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "assertion",
  title: "Assertion",
  definition:
    "A statement about a program that must be true, checked by code. `console.assert(condition, ...details)` prints `Assertion failed:` and the details only when the condition is false. In a test, `expect(value).toBe(expected)` is an assertion that fails the test.",
  example: {
    files: {
      "main.js":
        'const ages = [34, -2, 51];\nfor (const age of ages) {\n  console.assert(age >= 0, "an age is negative:", age);\n}\nconsole.log("checked", ages.length, "ages");\n',
    },
    mode: "console",
  },
  mistakes: [
    "Writing the condition for the bad case. An assertion's condition describes what should be true; it speaks up when that is false.",
    "Expecting `console.assert` to stop the program. It only prints a line and carries on.",
  ],
  lessons: ["debugging-and-testing/debugging-method", "debugging-and-testing/first-tests"],
});
