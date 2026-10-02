import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "spread-syntax",
  title: "Spread syntax",
  definition:
    "Three dots before an array or object in a value, which lay out its items or properties one by one: `[...a, ...b]` joins arrays, `{ ...defaults, ...choices }` merges objects (the later key wins), and `f(...list)` passes items as separate arguments. A copy made this way is a [shallow copy](/reference/shallow-copy).",
  example: {
    files: {
      "main.js":
        'const a = [1, 2];\nconst b = [...a, 3];\nconsole.log(b);\n\nconst defaults = { theme: "light", size: 12 };\nconsole.log({ ...defaults, size: 16 });\nconsole.log(Math.max(...b));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Merging in the wrong order, as in `{ ...choices, ...defaults }`, so the defaults overwrite every choice.",
    "Expecting a spread copy to copy the arrays and objects inside it. They stay shared; use `structuredClone` for a deep copy.",
  ],
  lessons: ["arrays-and-objects/destructuring-and-spread"],
});
