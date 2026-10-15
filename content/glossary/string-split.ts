import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "string-split",
  title: "split (string method)",
  definition:
    '`text.split(separator)` cuts a string at every `separator` and returns an [array](/reference/array) of the pieces: `"a, b, c".split(", ")` is `["a", "b", "c"]`. `split("")` gives every character as its own item. The original string is not changed.',
  example: {
    files: {
      "main.js":
        'const note = "tent, torch, rope";\nconst items = note.split(", ");\nconsole.log(items);\nconsole.log(items.length);\nconsole.log("hey".split(""));\n',
    },
    mode: "console",
  },
  mistakes: [
    'Splitting on `","` when the text has a space after each comma. The pieces then keep a leading space: `" torch"`.',
    "Expecting a string back. `split` always returns an array, even when the separator is not found (one item: the whole string).",
  ],
  lessons: ["arrays-and-objects/creating-arrays"],
});
