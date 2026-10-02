import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "property",
  title: "Property",
  definition:
    'A named value that belongs to another value, read with a dot and the name, such as `word.length`. An [object](/reference/object) is built from properties you name yourself: `{ title: "Fern", waterEvery: 3 }` has two. A property that holds a function is called a [method](/reference/method).',
  example: {
    files: {
      "main.js": 'const word = "Hoist";\nconsole.log(word.length);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Adding brackets after a property that is not a method, such as `word.length()`.",
    "Spelling the property name wrong, such as `word.lenght`, which gives undefined instead of an error.",
  ],
  lessons: ["first-steps/strings", "arrays-and-objects/objects"],
});
