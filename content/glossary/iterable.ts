import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "iterable",
  title: "Iterable",
  definition:
    "A value that [for...of](/reference/for-of-loop), spread and `Array.from` can walk through, one item at a time. Arrays, strings, Maps, Sets and generator objects are iterable. Any object becomes iterable when it has a `[Symbol.iterator]()` method that returns an [iterator](/reference/iterator).",
  example: {
    files: {
      "main.js":
        'const word = "hey";\nfor (const letter of word) {\n  console.log(letter);\n}\nconsole.log([...new Set([1, 1, 2])]);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Using `for...of` on a plain object such as `{ a: 1 }`, which throws `TypeError: ... is not iterable`. Loop over `Object.keys(obj)` or `Object.entries(obj)` instead.",
    "Spreading an iterable that never ends, which never finishes.",
  ],
  lessons: ["modern-javascript/iterators-and-generators"],
});
