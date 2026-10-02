import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "iterator",
  title: "Iterator",
  definition:
    "An object with a `next()` method that hands out a sequence one item per call. Each call returns `{ value, done }`: while `done` is `false`, `value` is the next item; `done: true` means the sequence has ended. An [iterable](/reference/iterable) gives a fresh iterator from its `[Symbol.iterator]()` method.",
  example: {
    files: {
      "main.js":
        'const it = ["a", "b"][Symbol.iterator]();\nconsole.log(it.next());\nconsole.log(it.next());\nconsole.log(it.next());\n',
    },
    mode: "console",
  },
  mistakes: [
    "Returning the item itself from `next()` instead of `{ value, done }`.",
    "Never returning `done: true`, so a loop over it never ends.",
  ],
  lessons: ["modern-javascript/iterators-and-generators"],
});
