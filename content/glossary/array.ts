import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "array",
  title: "Array",
  definition:
    "A list of values kept in order, held in one value. `list.length` is how many items it has, and `list[0]` is the first item: positions ([indexes](/reference/index)) count from 0, as they do for the characters of a string.",
  example: {
    files: {
      "main.js":
        'const planets = ["Mercury", "Venus", "Earth"];\nconsole.log(planets.length);\nfor (let i = 0; i < planets.length; i++) {\n  console.log(i, planets[i]);\n}\n',
    },
    mode: "console",
  },
  mistakes: [
    "Reading `list[list.length]`, one past the end. The last item is at `list.length - 1`.",
    "Starting a loop at 1, which skips the first item at index 0.",
  ],
  lessons: ["functions/default-and-rest-parameters", "arrays-and-objects/creating-arrays"],
});
