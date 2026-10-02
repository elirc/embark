import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "reference",
  title: "Reference",
  definition:
    "What a variable holds for an object or array: an arrow to the value in memory, not the value itself. `const b = a;` copies the reference, so `a` and `b` point at one object and a change through either name shows through both. `===` on objects compares references.",
  example: {
    files: {
      "main.js":
        "const a = { score: 1 };\nconst b = a;\nb.score = 5;\nconsole.log(a.score);\nconsole.log(a === b);\nconsole.log(a === { score: 5 });\n",
    },
    mode: "console",
  },
  mistakes: [
    "Expecting `const copy = original;` to make a copy. It makes a second name for the same object.",
    "Comparing two objects with `===` to check that their contents match. Two separate objects are never `===`, even when they look the same.",
  ],
  lessons: ["arrays-and-objects/nested-data", "objects-and-classes/immutability"],
});
