import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "defensive-code",
  title: "Defensive code",
  definition:
    "Code that expects bad input and handles it on purpose: it checks values where they enter the program, throws clear errors or uses safe defaults, and never assumes that data from outside is in the right shape.",
  example: {
    files: {
      "main.js":
        'function firstItem(list) {\n  if (!Array.isArray(list)) {\n    throw new TypeError(`firstItem needs an array, but got ${typeof list}`);\n  }\n  return list[0] ?? "(empty list)";\n}\n\nconsole.log(firstItem(["kite", "ball"]));\nconsole.log(firstItem([]));\ntry {\n  firstItem("kite");\n} catch (error) {\n  console.log(error.message);\n}\n',
    },
    mode: "console",
  },
  mistakes: [
    'Checking with `typeof value === "number"`, which lets `NaN` through. Use `Number.isFinite`.',
    "Catching an error and carrying on silently, which hides the bad data instead of reporting it.",
  ],
  lessons: ["debugging-and-testing/validation-and-defensive-code"],
});
