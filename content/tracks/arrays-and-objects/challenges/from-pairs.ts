import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "from-pairs",
  track: "arrays-and-objects",
  title: "Pairs to an object",
  difficulty: "easy",
  access: "pro",
  concepts: ["arrays", "objects", "destructuring", "bracket-notation", "for-of"],
  statement: `Data often arrives as a list of \`[key, value]\` pairs. Write \`fromPairs(pairs)\` so it returns an object with one property for each pair.

| Call | Returns |
| --- | --- |
| \`fromPairs([["a", 1], ["b", 2]])\` | \`{ a: 1, b: 2 }\` |
| \`fromPairs([["done", true]])\` | \`{ done: true }\` |
| \`fromPairs([])\` | \`{}\` |

When the same key appears more than once, the **last** pair wins. Values can be anything, including arrays and objects.`,
  functionName: "fromPairs",
  starter: `function fromPairs(pairs) {
  const result = {};
  // 1. Go through the pairs.
  // 2. Store each value under its key.
  return result;
}
`,
  visibleTests: [
    {
      args: [
        [
          ["a", 1],
          ["b", 2],
        ],
      ],
      expected: { a: 1, b: 2 },
    },
    { args: [[["done", true]]], expected: { done: true } },
    { args: [[]], expected: {} },
  ],
  hiddenTests: [
    {
      args: [
        [
          ["a", 1],
          ["a", 2],
        ],
      ],
      expected: { a: 2 },
      label: "the last pair with the same key wins",
    },
    { args: [[["first name", "Ada"]]], expected: { "first name": "Ada" }, label: "a key with a space" },
    { args: [[["1", "one"]]], expected: { 1: "one" }, label: "a key that looks like a number" },
    {
      args: [
        [
          ["tags", ["x", "y"]],
          ["pos", { x: 0 }],
        ],
      ],
      expected: { tags: ["x", "y"], pos: { x: 0 } },
      label: "values that are arrays and objects",
    },
    {
      args: [
        [
          ["empty", null],
          ["zero", 0],
        ],
      ],
      expected: { empty: null, zero: 0 },
      label: "null and zero are values too",
    },
  ],
  solution: `function fromPairs(pairs) {
  const result = {};
  for (const [key, value] of pairs) {
    result[key] = value;
  }
  return result;
}
`,
  explanation: `Destructuring in the loop, \`const [key, value] of pairs\`, unpacks each pair into two names, so the body reads like the task: store \`value\` under \`key\`.

The key comes from data, so it must go in brackets: \`result[key]\`. Writing \`result.key\` would create one property literally named \`key\`. A later pair with the same key simply overwrites the earlier value, which is why the last one wins.`,
  alternative: {
    code: `function fromPairs(pairs) {
  return Object.fromEntries(pairs);
}
`,
    note: "Object.entries turns an object into exactly this kind of list, and Object.fromEntries goes the other way. Knowing the loop behind it helps when you need to change keys or values on the way.",
  },
});
