import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "yield",
  title: "yield",
  definition:
    "The keyword that hands out one value from a [generator](/reference/generator) and pauses it. The generator carries on from the same place, with its variables kept, the next time `next()` is called. `yield` can only be used inside a `function*`.",
  example: {
    files: {
      "main.js":
        "function* squares(count) {\n  for (let n = 1; n <= count; n += 1) {\n    yield n * n;\n  }\n}\n\nconsole.log([...squares(4)]);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Using `return` where `yield` was meant, which ends the generator after the first value.",
    "Using `yield` inside an ordinary callback, such as an arrow passed to `forEach`. It only works directly inside the generator function.",
  ],
  lessons: ["modern-javascript/iterators-and-generators"],
});
