import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "array-from",
  title: "Array.from",
  definition:
    "Builds a new array from anything with a `length` or anything you can loop over. With `{ length: n }` and a function, it calls the function once per position with `(item, index)` and keeps what it gives back, which makes rows of starting values, lists of positions and empty boards.",
  example: {
    files: {
      "main.js":
        'console.log(Array.from({ length: 4 }, (_, i) => i * 10));\nconsole.log(Array.from({ length: 3 }, () => 0));\nconsole.log(Array.from("abc"));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Writing `Array.from(5)`, which gives an empty array. Pass `{ length: 5 }` instead.",
    "Filling a board with `Array.from({ length: 3 }, () => row)` using one shared `row` array, so changing one row changes them all. Build a new array inside the function.",
  ],
  lessons: [
    "objects-and-classes/private-and-static",
    "modern-javascript/iterators-and-generators",
    "algorithms/string-and-array-patterns",
  ],
});
