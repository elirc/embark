import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "dot-notation",
  title: "Dot notation",
  definition:
    'Reading or setting a [property](/reference/property) with a dot and the key typed as a plain name: `plant.title`, `plant.title = "Fern"`. Use it when you know the key while writing the code; otherwise use [bracket notation](/reference/bracket-notation).',
  example: {
    files: {
      "main.js":
        'const plant = { title: "Fern", light: "bright" };\nconsole.log(plant.light);\nplant.light = "shade";\nconsole.log(plant.light);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Using a dot with a variable that holds the key: `stock.fruit` looks for a key called fruit. Write `stock[fruit]`.",
    "Using a dot with a key that has a space or starts with a digit. Those need brackets.",
  ],
  lessons: ["arrays-and-objects/objects"],
});
