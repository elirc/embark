import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "object",
  title: "Object",
  definition:
    'A value that groups other values under names. Each entry is a [property](/reference/property): a [key](/reference/key), a colon and a value, written inside curly brackets, as in `{ title: "Fern", waterEvery: 3 }`. Read a property with a dot (`plant.title`) or with brackets (`plant["title"]`).',
  example: {
    files: {
      "main.js":
        'const plant = { title: "Fern", waterEvery: 3 };\nconsole.log(plant.title);\nplant.indoor = true;\nconsole.log(plant);\nconsole.log(Object.keys(plant));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Using `=` instead of `:` between a key and its value inside the curly brackets.",
    "Forgetting the comma between two properties, which is a SyntaxError.",
    "Expecting `const` to freeze the object. It only stops the variable from being reassigned; properties can still change.",
  ],
  lessons: ["arrays-and-objects/objects"],
});
