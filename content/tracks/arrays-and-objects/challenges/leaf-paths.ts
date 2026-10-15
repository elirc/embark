import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "leaf-paths",
  track: "arrays-and-objects",
  title: "Every path to a value",
  difficulty: "hard",
  access: "pro",
  concepts: ["nested-data", "objects", "arrays", "recursion", "typeof"],
  statement: `A settings screen shows every value of a nested settings object on its own line, labelled with its **path**: the keys you follow to reach it, joined with dots.

\`\`\`js
const settings = { theme: "dark", editor: { size: 14, keys: { save: "Ctrl+S" } } };
leafPaths(settings); // ["theme", "editor.size", "editor.keys.save"]
\`\`\`

Write \`leafPaths(data)\` so it returns the path of every **leaf**: a value that is not an object or an array.

- Array items are reached by their index: \`{ tags: ["a", "b"] }\` gives \`["tags.0", "tags.1"]\`.
- An empty object or array holds no leaves, so it adds no path.
- \`null\` is a leaf, even though \`typeof null\` is \`"object"\`.
- List paths in order: keys in the order the object holds them, and everything inside one key before the next key.

| Call | Returns |
| --- | --- |
| \`leafPaths({ a: 1, b: { c: 2, d: { e: 3 } } })\` | \`["a", "b.c", "b.d.e"]\` |
| \`leafPaths({ tags: ["x", "y"] })\` | \`["tags.0", "tags.1"]\` |
| \`leafPaths({})\` | \`[]\` |

\`data\` itself is always an object.`,
  functionName: "leafPaths",
  starter: `function leafPaths(data) {
  const paths = [];
  // 1. Go through every key and value of data.
  // 2. A leaf adds its path to paths.
  // 3. An object or array is smaller data of the same kind: find its paths
  //    and put this key and a dot in front of each.
  for (const key of Object.keys(data)) {
    paths.push(key);
  }
  return paths;
}
`,
  visibleTests: [
    { args: [{ a: 1, b: { c: 2, d: { e: 3 } } }], expected: ["a", "b.c", "b.d.e"] },
    { args: [{ tags: ["x", "y"] }], expected: ["tags.0", "tags.1"] },
    { args: [{}], expected: [] },
  ],
  hiddenTests: [
    { args: [{ a: null }], expected: ["a"], label: "null is a leaf" },
    { args: [{ a: {}, b: [] }], expected: [], label: "empty objects and arrays add nothing" },
    {
      args: [{ list: [{ id: 1 }, { id: 2 }] }],
      expected: ["list.0.id", "list.1.id"],
      label: "objects inside an array",
    },
    {
      args: [{ x: false, y: "", z: 0 }],
      expected: ["x", "y", "z"],
      label: "falsy leaves still count",
    },
    {
      args: [{ a: { b: { c: { d: { e: 0 } } } } }],
      expected: ["a.b.c.d.e"],
      label: "five levels deep",
    },
    {
      args: [{ "first name": "Ada", grid: [[1, 2], [3]] }],
      expected: ["first name", "grid.0.0", "grid.0.1", "grid.1.0"],
      label: "a key with a space, and arrays inside arrays",
    },
  ],
  solution: `function isContainer(value) {
  return typeof value === "object" && value !== null;
}

function leafPaths(data) {
  const paths = [];
  for (const [key, value] of Object.entries(data)) {
    if (isContainer(value)) {
      for (const inner of leafPaths(value)) {
        paths.push(\`\${key}.\${inner}\`);
      }
    } else {
      paths.push(key);
    }
  }
  return paths;
}
`,
  explanation: `Nested data is a tree, and each object or array inside it is a smaller tree of the same shape. So \`leafPaths\` calls itself on every container value and puts \`key.\` in front of each path that comes back.

- \`Object.entries\` works on arrays too, giving the indexes \`"0"\`, \`"1"\`, ... as keys, so one loop handles both.
- An empty container returns \`[]\` from its call, so it adds nothing without any special case.
- \`typeof value === "object"\` is true for objects and arrays, and also for \`null\`. Leave out the \`value !== null\` check and \`Object.entries(null)\` throws a \`TypeError\`.

Checking for a leaf with \`if (value)\` instead is the other usual slip: it treats \`0\`, \`""\` and \`false\` as if they were not there.`,
  alternative: {
    code: `function leafPaths(data, prefix = "") {
  const paths = [];
  for (const [key, value] of Object.entries(data)) {
    const path = prefix === "" ? key : \`\${prefix}.\${key}\`;
    if (typeof value === "object" && value !== null) {
      paths.push(...leafPaths(value, path));
    } else {
      paths.push(path);
    }
  }
  return paths;
}
`,
    note: "Pass the path so far down into each call instead of adding to the results on the way back up. Every leaf then knows its full path immediately, and the default parameter means callers still pass just the data.",
  },
});
