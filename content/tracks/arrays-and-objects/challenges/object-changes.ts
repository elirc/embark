import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "object-changes",
  track: "arrays-and-objects",
  title: "What changed in the record?",
  difficulty: "hard",
  access: "pro",
  concepts: ["objects", "object-keys", "nested-data", "bracket-notation", "for-of"],
  statement: `An app keeps a history of edits to a profile. To show one edit, compare the record before and after it.

Write \`objectChanges(before, after)\` so it returns an object with three parts:

- \`added\`: an object with every key that is only in \`after\`, and its new value;
- \`removed\`: an array of the keys that are only in \`before\`, in the order they appear in \`before\`;
- \`changed\`: an object with every key that is in both but whose value is different, each as \`{ from, to }\`.

\`\`\`js
objectChanges({ name: "Ada", city: "Leeds", age: 36 }, { name: "Ada", city: "York", pet: "cat" });
// {
//   added: { pet: "cat" },
//   removed: ["age"],
//   changed: { city: { from: "Leeds", to: "York" } },
// }
\`\`\`

Values are numbers, strings, booleans or \`null\`, and are compared with \`===\`, so \`1\` and \`"1"\` are different. A key whose value is \`0\`, \`""\`, \`false\` or \`null\` is still **there**. Keys that are in both with the same value appear nowhere.`,
  functionName: "objectChanges",
  starter: `function objectChanges(before, after) {
  const added = {};
  const removed = [];
  const changed = {};
  // 1. For each key of before: is it gone from after, or different there?
  // 2. For each key of after: was it missing from before?
  return { added, removed, changed };
}
`,
  visibleTests: [
    {
      args: [
        { name: "Ada", city: "Leeds", age: 36 },
        { name: "Ada", city: "York", pet: "cat" },
      ],
      expected: {
        added: { pet: "cat" },
        removed: ["age"],
        changed: { city: { from: "Leeds", to: "York" } },
      },
    },
    { args: [{}, {}], expected: { added: {}, removed: [], changed: {} } },
    { args: [{ x: true }, {}], expected: { added: {}, removed: ["x"], changed: {} } },
  ],
  hiddenTests: [
    {
      args: [{ a: 1, b: 2 }, { b: 2, a: 1 }],
      expected: { added: {}, removed: [], changed: {} },
      label: "the same keys in a different order",
    },
    {
      args: [{ score: 0, note: "" }, { score: 0, note: "" }],
      expected: { added: {}, removed: [], changed: {} },
      label: "falsy values that stay the same are still there",
    },
    {
      args: [{ a: 1 }, { a: "1" }],
      expected: { added: {}, removed: [], changed: { a: { from: 1, to: "1" } } },
      label: "a number that became text",
    },
    {
      args: [{ a: 1 }, { a: null }],
      expected: { added: {}, removed: [], changed: { a: { from: 1, to: null } } },
      label: "null is a value, not a removal",
    },
    {
      args: [{}, { on: false, count: 0 }],
      expected: { added: { on: false, count: 0 }, removed: [], changed: {} },
      label: "added keys with falsy values",
    },
    {
      args: [{ c: 3, a: 1, b: 2 }, {}],
      expected: { added: {}, removed: ["c", "a", "b"], changed: {} },
      label: "removed keys keep their order",
    },
    {
      args: [{ "first name": "Ada" }, { "first name": "Grace" }],
      expected: { added: {}, removed: [], changed: { "first name": { from: "Ada", to: "Grace" } } },
      label: "a key with a space",
    },
  ],
  solution: `function objectChanges(before, after) {
  const added = {};
  const removed = [];
  const changed = {};
  const afterKeys = Object.keys(after);
  const beforeKeys = Object.keys(before);
  for (const key of beforeKeys) {
    if (!afterKeys.includes(key)) {
      removed.push(key);
    } else if (before[key] !== after[key]) {
      changed[key] = { from: before[key], to: after[key] };
    }
  }
  for (const key of afterKeys) {
    if (!beforeKeys.includes(key)) {
      added[key] = after[key];
    }
  }
  return { added, removed, changed };
}
`,
  explanation: `Ask whether a **key** exists, not whether its value is truthy. \`if (!after[key])\` reads \`0\`, \`""\`, \`false\` and \`null\` as "missing", so a score of \`0\` would be reported as removed. \`Object.keys(after).includes(key)\` asks the real question.

With that settled, the work is two loops:

- over the keys of \`before\`: a key missing from \`after\` was removed; a key with a different value changed. Looping over \`before\` is what keeps \`removed\` in its order.
- over the keys of \`after\`: a key missing from \`before\` was added.

The three results are built with bracket notation, because the keys come from the data.`,
  alternative: {
    code: `function objectChanges(before, after) {
  const beforeKeys = new Set(Object.keys(before));
  const afterKeys = new Set(Object.keys(after));
  const added = Object.fromEntries(Object.entries(after).filter(([key]) => !beforeKeys.has(key)));
  const removed = [...beforeKeys].filter((key) => !afterKeys.has(key));
  const changed = Object.fromEntries(
    [...beforeKeys]
      .filter((key) => afterKeys.has(key) && before[key] !== after[key])
      .map((key) => [key, { from: before[key], to: after[key] }]),
  );
  return { added, removed, changed };
}
`,
    note: "Each part as one chain of array methods. Putting the keys in Sets makes every \"is this key there?\" question a quick has() instead of a search through an array. A Set keeps the order items were added, so removed still follows before.",
  },
});
