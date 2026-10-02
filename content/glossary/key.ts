import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "key",
  title: "Object key",
  definition:
    'The name of a [property](/reference/property) in an [object](/reference/object): `title` in `{ title: "Fern" }`. Object keys are strings. Keys that are not plain names, such as `"font size"`, go in quotes and are read with brackets. A [Map](/reference/map-collection) can use any value as a key.',
  example: {
    files: {
      "main.js":
        'const settings = { theme: "dark", "font size": 16 };\nconsole.log(Object.keys(settings));\nconsole.log(settings["font size"]);\n',
    },
    mode: "console",
  },
  mistakes: [
    'Reading a key with a space using a dot, as in `settings.font size`. Use `settings["font size"]`.',
    "Misspelling a key. A missing key reads as `undefined`, with no error to warn you.",
  ],
  lessons: ["arrays-and-objects/objects", "arrays-and-objects/map-and-set"],
});
