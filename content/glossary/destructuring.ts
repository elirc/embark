import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "destructuring",
  title: "Destructuring",
  definition:
    "Unpacking values from an object or array into variables in one step, with a pattern on the left of `=`. `const { title, year } = film;` takes properties by key; `const [first, second] = list;` takes items by position. Patterns can rename (`title: filmTitle`), give defaults (`rating = 0`), nest, and gather the rest (`...others`).",
  example: {
    files: {
      "main.js":
        'const film = { title: "Night Tide", year: 1961 };\nconst { title, year, rating = 0 } = film;\nconsole.log(title, year, rating);\n\nconst [gold, ...others] = ["Ana", "Ben", "Cleo"];\nconsole.log(gold, others);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Using square brackets for an object or curly brackets for an array. Objects unpack by key with `{ }`, arrays by position with `[ ]`.",
    'Expecting a default to replace `0`, `""` or `false`. Defaults only replace `undefined`.',
    "Writing `{ filmTitle } = film` to rename. The name must match the key unless you write `title: filmTitle`.",
  ],
  lessons: ["arrays-and-objects/destructuring-and-spread"],
});
