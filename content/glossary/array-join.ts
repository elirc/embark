import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "array-join",
  title: "join (array method)",
  definition:
    '`list.join(separator)` glues the items of an [array](/reference/array) into one string, with `separator` between each pair: `["a", "b", "c"].join(", ")` is `"a, b, c"`. `join("")` puts nothing between them. The array is not changed.',
  example: {
    files: {
      "main.js":
        'const items = ["tent", "torch", "rope"];\nconsole.log(items.join(", "));\nconsole.log(items.join(" | "));\nconsole.log(["h", "e", "y"].join(""));\n',
    },
    mode: "console",
  },
  mistakes: [
    'Leaving out the argument. `join()` with nothing uses a comma with no space, so the result reads `"tent,torch,rope"`.',
    "Calling it on a string. Only arrays have `join`; a string has `split`, which goes the other way.",
  ],
  lessons: ["arrays-and-objects/creating-arrays"],
});
