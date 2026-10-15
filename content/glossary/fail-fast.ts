import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "fail-fast",
  title: "Fail fast",
  definition:
    "Stopping with a clear error as soon as a value is wrong, instead of carrying on and producing a strange result later. The error then points at the real cause, close to where it happened.",
  example: {
    files: {
      "main.js":
        'function perPerson(total, people) {\n  if (!Number.isInteger(people) || people < 1) {\n    throw new RangeError(`people must be a whole number of at least 1, got ${people}`);\n  }\n  return total / people;\n}\n\nconsole.log(perPerson(60, 3));\ntry {\n  perPerson(60, 0);\n} catch (error) {\n  console.log(error.name, "-", error.message);\n}\n',
    },
    mode: "console",
  },
  mistakes: [
    "Returning `0` or `null` for bad input, so the problem shows up much later as a wrong total.",
    "Throwing an error whose message does not say which value was wrong or what was expected.",
  ],
  lessons: ["debugging-and-testing/validation-and-defensive-code"],
});
