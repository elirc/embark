import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "shadowing",
  title: "Shadowing",
  definition:
    "Declaring a variable in an inner scope with the same name as one in an outer scope. Inside the inner scope the new variable hides the outer one; the outer variable is not changed and is visible again once the inner scope ends.",
  example: {
    files: {
      "main.js":
        'const colour = "red";\n\nfunction paint() {\n  const colour = "blue";\n  console.log(colour);\n}\n\npaint();\nconsole.log(colour);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Writing `let total = ...` inside a function when you meant to change the outer `total`. The outer one stays the same.",
    "Reusing an outer name for something unrelated, which makes the code hard to follow.",
  ],
  lessons: ["functions/scope"],
});
