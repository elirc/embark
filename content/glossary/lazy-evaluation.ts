import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "lazy-evaluation",
  title: "Lazy evaluation",
  definition:
    "Working out a value only when something asks for it. [Generators](/reference/generator) are lazy: each item is made when `next()` is called, so a generator can describe a sequence with no end, as long as the code using it stops asking.",
  example: {
    files: {
      "main.js":
        "function* naturals() {\n  let n = 1;\n  while (true) {\n    yield n;\n    n += 1;\n  }\n}\n\nfor (const n of naturals()) {\n  if (n > 3) break;\n  console.log(n);\n}\n",
    },
    mode: "console",
  },
  mistakes: [
    "Spreading or `Array.from`-ing an endless generator, which asks for every item and never finishes.",
    "Expecting a generator's code to run when it is called rather than when its items are asked for.",
  ],
  lessons: ["modern-javascript/iterators-and-generators"],
});
