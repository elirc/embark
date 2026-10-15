import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "trust-boundary",
  title: "Trust boundary",
  definition:
    "The place where data enters your code from somewhere you do not control: a form, a saved file, a server's reply, another programmer's call. Validate data once at the boundary; inside it, your functions can trust what they receive.",
  example: {
    files: {
      "main.js":
        '// The boundary: text from outside becomes a checked number.\nfunction readAge(text) {\n  const age = Number(text);\n  if (!Number.isInteger(age) || age < 0) {\n    throw new RangeError(`"${text}" is not an age`);\n  }\n  return age;\n}\n\n// Inside: age is already known to be good.\nfunction isAdult(age) {\n  return age >= 18;\n}\n\nconsole.log(isAdult(readAge("21")));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Checking the same value again in every function, instead of once where it comes in.",
    "Trusting the browser's own form rules (`min`, `required`) as the only check.",
  ],
  lessons: ["debugging-and-testing/validation-and-defensive-code"],
});
