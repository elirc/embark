import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "map-collection",
  title: "Map",
  definition:
    'A built-in collection of key-value pairs, made with `new Map()`. Use `set(key, value)`, `get(key)`, `has(key)` and `delete(key)`, and read `size` for the number of pairs. Keys can be any type (`1` and `"1"` are different keys), and they stay in the order they were first added. Good for lookup tables and counting.',
  example: {
    files: {
      "main.js":
        'const counts = new Map();\nfor (const word of ["tea", "jam", "tea"]) {\n  counts.set(word, counts.has(word) ? counts.get(word) + 1 : 1);\n}\nconsole.log(counts);\nconsole.log(counts.get("tea"), counts.size);\nconsole.log([...counts]);\n',
    },
    mode: "console",
  },
  mistakes: [
    'Using brackets, as in `counts["tea"] = 1`. That adds an ordinary property; `get`, `has` and `size` do not see it.',
    "Reading `counts.length`. A Map has `size`.",
    'Expecting `get("1")` to find a value stored under the number `1`.',
  ],
  lessons: ["arrays-and-objects/map-and-set"],
});
