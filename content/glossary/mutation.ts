import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "mutation",
  title: "Mutation",
  definition:
    "Changing an object or array in place: assigning, adding or deleting a property, or calling a method such as `push` that changes the array. Every [reference](/reference/reference) to that object sees the change. Numbers, strings and booleans cannot be mutated.",
  example: {
    files: {
      "main.js":
        "const list = [1, 2];\nconst sameList = list;\nsameList.push(3);\nconsole.log(list);\n\nconst box = { open: false };\nbox.open = true;\nconsole.log(box);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Mutating an object a function was given, when the caller still needs the old version. Copy it first and return the copy.",
    "Thinking `const` prevents mutation. It only prevents reassigning the variable.",
  ],
  lessons: [
    "arrays-and-objects/changing-arrays",
    "arrays-and-objects/nested-data",
    "objects-and-classes/immutability",
  ],
});
