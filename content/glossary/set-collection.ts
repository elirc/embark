import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "set-collection",
  title: "Set",
  commonWord: true,
  definition:
    "A built-in collection in which each value appears at most once, made with `new Set()` or `new Set(array)`. Use `add`, `has` and `delete`, and read `size`. Values stay in the order they were first added. `[...new Set(list)]` removes repeats from an array.",
  example: {
    files: {
      "main.js":
        'const tags = ["red", "blue", "red", "green"];\nconst unique = new Set(tags);\nconsole.log(unique.size, unique.has("blue"));\nconsole.log([...unique]);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Writing `[new Set(list)]` without the dots. That makes an array with one item, the Set itself.",
    "Reading `set[0]`. A Set has no indexes; spread it into an array first.",
  ],
  lessons: ["arrays-and-objects/map-and-set"],
});
