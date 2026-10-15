import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "deep-flatten",
  track: "arrays-and-objects",
  title: "Flatten every level",
  difficulty: "medium",
  access: "pro",
  concepts: ["arrays", "nested-arrays", "recursion", "push", "spread"],
  statement: `Write \`flatten(items)\` so it returns a new, flat array of every value inside \`items\`, however deeply the arrays are nested, in the order you would read them.

| Call | Returns |
| --- | --- |
| \`flatten([1, [2, 3], [4, [5]]])\` | \`[1, 2, 3, 4, 5]\` |
| \`flatten([[["deep"]]])\` | \`["deep"]\` |
| \`flatten([])\` | \`[]\` |

Only arrays are opened up. Objects, strings and every other value go into the result as they are. \`Array.isArray(value)\` tells you whether a value is an array.`,
  functionName: "flatten",
  starter: `function flatten(items) {
  const result = [];
  // 1. Go through the items.
  // 2. A value that is not an array goes straight into result.
  // 3. An array is a smaller problem of the same kind: flatten it too.
  return result;
}
`,
  visibleTests: [
    { args: [[1, [2, 3], [4, [5]]]], expected: [1, 2, 3, 4, 5] },
    { args: [[[["deep"]]]], expected: ["deep"] },
    { args: [[]], expected: [] },
  ],
  hiddenTests: [
    { args: [[1, 2, 3]], expected: [1, 2, 3], label: "already flat" },
    { args: [[[], [[]], []]], expected: [], label: "nothing but empty arrays" },
    {
      args: [[0, [false, [null, [""]]]]],
      expected: [0, false, null, ""],
      label: "falsy values are kept",
    },
    {
      args: [[{ a: 1 }, [{ b: [2] }]]],
      expected: [{ a: 1 }, { b: [2] }],
      label: "objects are values, even with arrays inside",
    },
    { args: [["ab", ["cd"]]], expected: ["ab", "cd"], label: "strings are not split" },
    {
      args: [[[1, [2, [3, [4, [5, [6]]]]]]]],
      expected: [1, 2, 3, 4, 5, 6],
      label: "six levels deep",
    },
  ],
  solution: `function flatten(items) {
  const result = [];
  for (const item of items) {
    if (Array.isArray(item)) {
      result.push(...flatten(item));
    } else {
      result.push(item);
    }
  }
  return result;
}
`,
  explanation: `Each item is either a plain value or an array, and an array is just a smaller version of the whole problem. So the function calls itself on it, and spreads the flat result into \`result\` with \`push(...)\`. The **base case** needs no special code: an array with no nested arrays never makes another call.

Test with \`Array.isArray\`, not \`typeof item === "object"\`: objects and \`null\` also have the type \`"object"\`, and you would try to loop over them. Dropping falsy values with a check like \`if (item)\` is another slip: \`0\`, \`false\` and \`""\` are real values.`,
  alternative: {
    code: `function flatten(items) {
  return items.flat(Infinity);
}
`,
    note: "Arrays have flat built in. With no argument it opens one level; passing Infinity opens every level. Writing the recursion yourself shows what flat does, and works the same way for trees that are not arrays.",
  },
});
