import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "early-return",
  title: "Early return",
  definition:
    "A `return` inside an `if` that hands back an answer as soon as it is known, before the end of the function body. The first `return` the program reaches ends the call, so the rest of the body is skipped.",
  example: {
    files: {
      "main.js":
        'function sign(n) {\n  if (n < 0) {\n    return "negative";\n  }\n  if (n === 0) {\n    return "zero";\n  }\n  return "positive";\n}\n\nconsole.log(sign(-4), sign(0), sign(9));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Putting the checks in an order where an earlier one catches values meant for a later one.",
    "Forgetting the final `return` for the case that no `if` handled, so those calls give back `undefined`.",
  ],
  lessons: ["functions/parameters-and-return", "debugging-and-testing/naming-and-readability"],
});
