import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "deep-equality",
  title: "Deep equality",
  definition:
    "Two values are deeply equal when they have the same contents: arrays with the same items in the same order, objects with the same keys and values, all the way down. `===` and `toBe` ask whether two values are the very same object; `toEqual` checks deep equality.",
  example: {
    files: {
      "main.js":
        'const a = { name: "Tea", tags: ["hot"] };\nconst b = { name: "Tea", tags: ["hot"] };\nconsole.log(a === b); // false: two different objects\nconsole.log(JSON.stringify(a) === JSON.stringify(b)); // true: same contents\n',
    },
    mode: "console",
  },
  mistakes: [
    "Comparing two arrays with `===` or `toBe` and expecting `true` because they look the same.",
  ],
  lessons: ["debugging-and-testing/first-tests"],
});
