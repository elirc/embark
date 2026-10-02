import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "immutability",
  title: "Immutability",
  definition:
    "Treating a value as fixed once it is made. Instead of changing an object or array in place ([mutation](/reference/mutation)), you build a new one with the change, for example with `{ ...task, done: true }`, `[...list, item]`, `map` or `filter`, and leave the old one as it was.",
  example: {
    files: {
      "main.js":
        'const before = { title: "Dishes", done: false };\nconst after = { ...before, done: true };\nconsole.log(before.done, after.done);\nconsole.log(before === after);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Thinking `const` makes an object immutable. It only stops the variable being reassigned.",
    "Changing an item inside `map` (`task.done = true; return task;`). The new array then holds the same, now changed, objects as the old one.",
  ],
  lessons: ["objects-and-classes/immutability"],
});
