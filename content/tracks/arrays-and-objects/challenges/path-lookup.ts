import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "path-lookup",
  track: "arrays-and-objects",
  title: "Look up a path",
  difficulty: "hard",
  access: "pro",
  concepts: ["nested-data", "objects", "arrays", "bracket-notation", "typeof", "for-of"],
  statement: `Nested data is often read along a **path**: a list of steps, where each step is a property name (text) or an array index (a number). Write \`getPath(data, path, fallback)\` that follows the path from \`data\` and returns what it finds at the end.

\`\`\`js
const data = { user: { name: "Rin", pets: ["cat", "fish"] } };

getPath(data, ["user", "pets", 1], "none"); // "fish"
getPath(data, ["user", "age"], "unknown");  // "unknown"
\`\`\`

Return \`fallback\` instead when the path cannot be followed:

- a step finds nothing (the value there is \`undefined\`), or
- a step tries to go **inside** something that is not an object or an array, such as \`null\`, a number or a piece of text.

Anything that **is** found is returned as it is, even \`0\`, \`""\`, \`false\` or \`null\`. An empty path returns \`data\` itself.

| Call | Returns |
| --- | --- |
| \`getPath({ a: { b: null } }, ["a", "b", "c"], "missing")\` | \`"missing"\` |
| \`getPath({ count: 0 }, ["count"], 99)\` | \`0\` |

Remember that \`typeof null\` is \`"object"\`, so check for \`null\` on its own.`,
  functionName: "getPath",
  starter: `function getPath(data, path, fallback) {
  let current = data;
  for (const key of path) {
    current = current[key];
  }
  return current || fallback;
}
`,
  visibleTests: [
    {
      args: [{ user: { name: "Rin", pets: ["cat", "fish"] } }, ["user", "pets", 1], "none"],
      expected: "fish",
    },
    { args: [{ user: { name: "Rin" } }, ["user", "age"], "unknown"], expected: "unknown" },
    { args: [{ a: { b: null } }, ["a", "b", "c"], "missing"], expected: "missing" },
  ],
  hiddenTests: [
    { args: [{ count: 0 }, ["count"], 99], expected: 0, label: "a stored 0 is a real value" },
    {
      args: [{ on: false, label: "" }, ["label"], "x"],
      expected: "",
      label: "empty text is a real value",
    },
    { args: [{ a: 1 }, [], "fallback"], expected: { a: 1 }, label: "an empty path" },
    {
      args: [{ size: 3 }, ["size", "units"], "n/a"],
      expected: "n/a",
      label: "stepping inside a number",
    },
    {
      args: [[{ id: 7 }, { id: 8 }], [1, "id"], -1],
      expected: 8,
      label: "the data starts as an array",
    },
    {
      args: [{ list: [] }, ["list", 0], "empty"],
      expected: "empty",
      label: "an index past the end",
    },
  ],
  solution: `function getPath(data, path, fallback) {
  let current = data;
  for (const key of path) {
    if (typeof current !== "object" || current === null) {
      return fallback;
    }
    current = current[key];
  }
  if (current === undefined) {
    return fallback;
  }
  return current;
}
`,
  explanation: `\`current\` walks down the data one step at a time. Before each step, the guard asks "can I look inside this?". Objects and arrays both have \`typeof\` \`"object"\`, but so does \`null\`, which is why \`current === null\` is checked too. Without the guard, \`null["c"]\` throws a TypeError, which is how the starter crashes.

The guard also covers numbers and text: \`typeof 3\` is \`"number"\`, so the path stops and the fallback comes back.

At the end, only \`undefined\` means "nothing found". The starter's \`current || fallback\` treats every **falsy** value as missing, so a stored \`0\` or \`""\` would wrongly turn into the fallback. Compare with \`=== undefined\` when you mean "missing".`,
  alternative: {
    code: `function getPath(data, path, fallback) {
  if (path.length === 0) {
    return data === undefined ? fallback : data;
  }
  if (typeof data !== "object" || data === null) {
    return fallback;
  }
  const [first, ...rest] = path;
  return getPath(data[first], rest, fallback);
}
`,
    note: "A recursive version: take the first step with array destructuring, and hand the rest of the path to a smaller call. The base case is an empty path. Each call copies the rest of the path, which is fine for short paths like these.",
  },
});
