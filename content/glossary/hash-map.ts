import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "hash-map",
  title: "Hash map",
  definition:
    "A collection of key-value pairs that turns each key into a storage position with a quick calculation, so looking up, adding and removing a key take about the same time however many entries there are: O(1) on average. JavaScript's [Map](/reference/map-collection) and plain objects are hash maps. Use one to replace a search inside a loop with a lookup.",
  example: {
    files: {
      "main.js":
        'const priceOf = new Map([\n  ["tea", 3],\n  ["cake", 4],\n  ["soup", 6],\n]);\nconst order = ["soup", "tea", "tea"];\nlet total = 0;\nfor (const item of order) {\n  total += priceOf.get(item); // a lookup, not a search\n}\nconsole.log(total);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Using an array key, such as `[...word].sort()`, and expecting another array with the same items to find it. Map keys are compared like `===`; turn arrays into text first.",
    "Searching with `includes` or `indexOf` inside a loop when a Map lookup would do.",
  ],
  lessons: ["algorithms/hash-maps"],
});
