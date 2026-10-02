import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "deep-copy",
  title: "Deep copy",
  definition:
    "A copy of an object that also copies every object and array inside it, so nothing is shared with the original. `structuredClone(value)` makes one. Compare a [shallow copy](/reference/shallow-copy), which shares the objects inside.",
  example: {
    files: {
      "main.js":
        'const trip = { title: "Coast walk", stops: ["cove", "pier"] };\nconst copy = structuredClone(trip);\ncopy.stops.push("cliff");\nconsole.log(trip.stops);\nconsole.log(copy.stops);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Writing `const copy = original;`, which copies only the reference.",
    "Trying to deep-copy an object that holds functions. `structuredClone` stops with an error, because functions cannot be copied.",
  ],
  lessons: [
    "arrays-and-objects/nested-data",
    "arrays-and-objects/destructuring-and-spread",
    "objects-and-classes/immutability",
  ],
});
