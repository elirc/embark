import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "generator",
  title: "Generator",
  definition:
    "A function written with `function*` that hands out values with [yield](/reference/yield). Calling it runs none of its body: it returns a generator object, which is an [iterator](/reference/iterator) and an [iterable](/reference/iterable). Each `next()` runs the body up to the next `yield` and pauses there.",
  example: {
    files: {
      "main.js":
        'function* seasons() {\n  yield "spring";\n  yield "summer";\n  yield "autumn";\n  yield "winter";\n}\n\nfor (const season of seasons()) {\n  console.log(season);\n}\n',
    },
    mode: "console",
  },
  mistakes: [
    "Forgetting the `*` after `function`, which makes `yield` a SyntaxError.",
    "Looping over the same generator object twice. The second loop finds it already done; call the function again for a fresh one.",
  ],
  lessons: ["modern-javascript/iterators-and-generators"],
});
