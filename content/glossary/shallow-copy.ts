import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "shallow-copy",
  title: "Shallow copy",
  definition:
    "A new object or array with the same top-level values as the original, such as `{ ...a }` or `[...list]`. Objects and arrays inside it are not copied: the copy and the original share them. Compare a [deep copy](/reference/deep-copy).",
  example: {
    files: {
      "main.js":
        'const a = { title: "Trip", tags: ["sea"] };\nconst b = { ...a };\nb.title = "Copy";\nb.tags.push("hills");\nconsole.log(a);\nconsole.log(b);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Changing an inner array of a shallow copy and expecting the original to stay the same.",
  ],
  lessons: ["arrays-and-objects/destructuring-and-spread", "objects-and-classes/immutability"],
});
