import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "drop-falsy",
  track: "arrays-and-objects",
  title: "Drop the falsy values",
  difficulty: "easy",
  access: "pro",
  concepts: ["arrays", "for-of", "truthy-and-falsy", "push"],
  statement: `Write \`compact(values)\` so it returns a **new** array with every falsy value left out. The values that stay keep their order.

The falsy values are \`false\`, \`0\`, \`""\` (empty text), \`null\`, \`undefined\` and \`NaN\`. Everything else is truthy and stays.

| Call | Returns |
| --- | --- |
| \`compact([0, 1, 2, "", 3])\` | \`[1, 2, 3]\` |
| \`compact(["a", null, "b", false])\` | \`["a", "b"]\` |

Watch out for values that only **look** empty: the text \`"0"\`, a single space \`" "\` and an empty array \`[]\` are all truthy.`,
  functionName: "compact",
  starter: `function compact(values) {
  const kept = [];
  for (const value of values) {
    // Add value to kept only when it is truthy.
  }
  return kept;
}
`,
  visibleTests: [
    { args: [[0, 1, 2, "", 3]], expected: [1, 2, 3] },
    { args: [["a", null, "b", false]], expected: ["a", "b"] },
  ],
  hiddenTests: [
    { args: [[]], expected: [], label: "an empty array" },
    { args: [[0, "", null, false]], expected: [], label: "nothing survives" },
    {
      args: [[NaN, 7, undefined, "0"]],
      expected: [7, "0"],
      label: "NaN, undefined and the text 0",
    },
    {
      args: [[true, -1, " ", []]],
      expected: [true, -1, " ", []],
      label: "truthy values that look empty",
    },
    { args: [[4, 0, 4]], expected: [4, 4], label: "repeats stay in order" },
  ],
  solution: `function compact(values) {
  const kept = [];
  for (const value of values) {
    if (value) {
      kept.push(value);
    }
  }
  return kept;
}
`,
  explanation: `\`if (value)\` asks JavaScript to treat \`value\` as a boolean. Falsy values count as \`false\`, so they are skipped; every other value is pushed onto \`kept\`.

Listing the falsy values one by one (\`value !== 0 && value !== "" && ...\`) is longer and easy to get wrong: \`value !== NaN\` is **always** true, because \`NaN\` is not equal to anything, not even itself. Letting \`if\` do the truthiness test covers all six at once.

The function builds a new array and never changes \`values\`, so the caller's array is left as it was.`,
  alternative: {
    code: `function compact(values) {
  return values.filter((value) => value);
}
`,
    note: "filter keeps every item for which the callback returns something truthy, and returning the value itself is exactly the test you want. You may also see values.filter(Boolean): Boolean is a built-in function that turns a value into true or false.",
  },
});
