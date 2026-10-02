import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "tally-items",
  track: "arrays-and-objects",
  title: "Tally the items",
  difficulty: "medium",
  access: "pro",
  concepts: ["arrays", "objects", "for-of", "bracket-notation", "counting"],
  statement: `Write \`tally(items)\` so it counts how many times each piece of text appears in the array. Return an object with one key per different item, whose value is how many times that item appears.

| Call | Returns |
| --- | --- |
| \`tally(["apple", "pear", "apple"])\` | \`{ apple: 2, pear: 1 }\` |
| \`tally([])\` | \`{}\` |

Capitals matter: \`"Yes"\` and \`"yes"\` are counted separately. The order of the keys does not matter to the tests.`,
  functionName: "tally",
  starter: `function tally(items) {
  const counts = {};
  for (const item of items) {
    counts[item] = 1;
  }
  return counts;
}
`,
  visibleTests: [
    { args: [["apple", "pear", "apple"]], expected: { apple: 2, pear: 1 } },
    { args: [[]], expected: {} },
  ],
  hiddenTests: [
    { args: [["x"]], expected: { x: 1 }, label: "a single item" },
    { args: [["a", "b", "a", "c", "a"]], expected: { a: 3, b: 1, c: 1 }, label: "one item wins" },
    { args: [["Yes", "yes"]], expected: { Yes: 1, yes: 1 }, label: "capitals count separately" },
    { args: [["red", "red", "red", "red"]], expected: { red: 4 }, label: "all the same" },
    {
      args: [["one", "two", "three", "two", "three", "three"]],
      expected: { one: 1, two: 2, three: 3 },
      label: "repeats spread out",
    },
  ],
  solution: `function tally(items) {
  const counts = {};
  for (const item of items) {
    if (counts[item] === undefined) {
      counts[item] = 1;
    } else {
      counts[item] = counts[item] + 1;
    }
  }
  return counts;
}
`,
  explanation: `The object works as a table of counters, one per item. \`counts[item]\` uses **bracket notation** because the key is in a variable.

The first time you meet an item, its counter does not exist yet, so reading \`counts[item]\` gives \`undefined\`. Adding 1 to \`undefined\` gives \`NaN\`, so you start the counter at \`1\` instead. Every later time, you add 1 to what is there.

The starter sets every counter to \`1\` on each pass, so repeats never get past 1.`,
  alternative: {
    code: `function tally(items) {
  return items.reduce((counts, item) => {
    counts[item] = (counts[item] || 0) + 1;
    return counts;
  }, {});
}
`,
    note: "reduce starts from an empty object and passes it along. counts[item] || 0 reads the counter, or 0 when it is missing (undefined is falsy), so one line covers both cases. Counters are never 0 once they exist, so || is safe here.",
  },
});
