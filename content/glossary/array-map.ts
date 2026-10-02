import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "array-map",
  title: "map (array method)",
  definition:
    "`list.map(callback)` calls the [callback](/reference/callback) once for every item and returns a new array of the results, in the same order and with the same length. The original array is not changed.",
  example: {
    files: {
      "main.js":
        "const cm = [12, 30, 7];\nconst mm = cm.map((length) => length * 10);\nconsole.log(mm);\nconsole.log(cm);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Using braces in the arrow function without `return`, so every item of the new array is `undefined`.",
    "Expecting `map` to change the original array. Store the array it returns.",
  ],
  lessons: ["arrays-and-objects/map-filter-find"],
});
