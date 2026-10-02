import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "scope-chain",
  title: "Scope chain",
  definition:
    "The order in which JavaScript looks for a name: first in the innermost [scope](/reference/scope), then in each scope around it, out to the global scope. If no scope has the name, the program stops with a ReferenceError. The search only goes outwards.",
  example: {
    files: {
      "main.js":
        'const team = "Owls";\n\nfunction report(score) {\n  if (score > 3) {\n    const word = "won";\n    console.log(`${team} ${word} with ${score}`);\n  }\n}\n\nreport(5);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Expecting outer code to see a variable declared inside a function. The chain goes from inside out, never the other way.",
    "Assigning to a name without `let` or `const` and changing an outer variable by accident.",
  ],
  lessons: ["functions/scope"],
});
