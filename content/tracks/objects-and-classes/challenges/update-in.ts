import { defineChallenge } from "@/lib/content/define";

const DRIVER = `
// The tests call tryUpdate. Leave it as it is.
function tryUpdate(data, path, value) {
  const before = JSON.stringify(data);
  const result = updateIn(data, path, value);
  const branches = Object.keys(data).filter(
    (key) => typeof data[key] === "object" && data[key] !== null,
  );
  return {
    result,
    inputUnchanged: JSON.stringify(data) === before,
    sameRoot: result === data,
    shared: branches.filter((key) => result[key] === data[key]),
  };
}
`;

export default defineChallenge({
  id: "update-in",
  track: "objects-and-classes",
  title: "Update deep data without changing it",
  difficulty: "hard",
  access: "pro",
  concepts: ["immutability", "copying", "references", "recursion", "spread", "nested-data"],
  statement: `Apps that never change their data in place (so old versions stay valid) update nested data by **copying only the path that changes** and sharing everything else. That sharing is called **structural sharing**: it is fast, and code can tell what changed with a quick \`===\`.

Write \`updateIn(obj, path, value)\`. \`path\` is a list of keys (property names or array indexes). Return a new version of \`obj\` where the value at the end of \`path\` is \`value\`:

- \`obj\`, and everything inside it, must not change.
- Every object or array **on the path** is a new copy; arrays stay arrays.
- Everything **off the path** is the very same object as before (shared, not copied).
- If a step on the path is missing, create a plain object \`{}\` there.
- If the value at the path is already \`value\` (\`===\`), nothing changes: return \`obj\` itself.
- An empty path returns \`value\`.

\`\`\`js
const state = { user: { name: "Ada", age: 36 }, settings: { theme: "dark" } };
const next = updateIn(state, ["user", "age"], 37);
next.user.age;                        // 37
state.user.age;                       // 36
next.settings === state.settings;     // true: shared
updateIn(state, ["user", "age"], 36) === state; // true: nothing changed
\`\`\`

\`Array.isArray(value)\` tells you whether a value is an array.

The starter includes \`tryUpdate(data, path, value)\`. It calls your \`updateIn\` and returns the \`result\`, \`inputUnchanged\`, \`sameRoot\` (is the result \`data\` itself?) and \`shared\`: the top-level keys of \`data\` holding an object or array that the result still shares. The tests call \`tryUpdate\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`tryUpdate(state, ["user", "age"], 37)\` | \`{ result: { user: { name: "Ada", age: 37 }, settings: { theme: "dark" } }, inputUnchanged: true, sameRoot: false, shared: ["settings"] }\` |`,
  functionName: "tryUpdate",
  starter: `function updateIn(obj, path, value) {
  const copy = structuredClone(obj);
  let current = copy;
  for (const key of path.slice(0, -1)) {
    current = current[key];
  }
  current[path[path.length - 1]] = value;
  return copy;
}
${DRIVER}`,
  visibleTests: [
    {
      args: [{ user: { name: "Ada", age: 36 }, settings: { theme: "dark" } }, ["user", "age"], 37],
      expected: {
        result: { user: { name: "Ada", age: 37 }, settings: { theme: "dark" } },
        inputUnchanged: true,
        sameRoot: false,
        shared: ["settings"],
      },
    },
    {
      args: [{ list: [1, 2, 3], meta: { count: 3 } }, ["list", 1], 20],
      expected: {
        result: { list: [1, 20, 3], meta: { count: 3 } },
        inputUnchanged: true,
        sameRoot: false,
        shared: ["meta"],
      },
    },
  ],
  hiddenTests: [
    {
      args: [{ a: { b: 1 }, c: { d: 2 } }, ["a", "b"], 1],
      expected: {
        result: { a: { b: 1 }, c: { d: 2 } },
        inputUnchanged: true,
        sameRoot: true,
        shared: ["a", "c"],
      },
      label: "the value is already there",
    },
    {
      args: [{ a: {}, z: [0] }, ["a", "x", "y"], 5],
      expected: {
        result: { a: { x: { y: 5 } }, z: [0] },
        inputUnchanged: true,
        sameRoot: false,
        shared: ["z"],
      },
      label: "missing steps are created",
    },
    {
      args: [[{ n: 1 }, { n: 2 }], [1, "n"], 9],
      expected: {
        result: [{ n: 1 }, { n: 9 }],
        inputUnchanged: true,
        sameRoot: false,
        shared: ["0"],
      },
      label: "an array at the top",
    },
    {
      args: [
        { shop: { open: true, staff: ["Kai"] }, stock: { tea: 4 }, log: [] },
        ["shop", "staff", 1],
        "Lee",
      ],
      expected: {
        result: { shop: { open: true, staff: ["Kai", "Lee"] }, stock: { tea: 4 }, log: [] },
        inputUnchanged: true,
        sameRoot: false,
        shared: ["stock", "log"],
      },
      label: "adding to an array two levels down",
    },
    {
      args: [{ a: 1, b: { c: 2 } }, [], { fresh: true }],
      expected: { result: { fresh: true }, inputUnchanged: true, sameRoot: false, shared: [] },
      label: "an empty path",
    },
    {
      args: [{ count: 0, nested: { flag: false } }, ["count"], 1],
      expected: {
        result: { count: 1, nested: { flag: false } },
        inputUnchanged: true,
        sameRoot: false,
        shared: ["nested"],
      },
      label: "a top-level value",
    },
  ],
  solution: `function updateIn(obj, path, value) {
  if (path.length === 0) {
    return value;
  }
  const [key, ...rest] = path;
  let child = obj[key];
  if (child === undefined && rest.length > 0) {
    child = {};
  }
  const newChild = updateIn(child, rest, value);
  if (newChild === obj[key]) {
    return obj;
  }
  const copy = Array.isArray(obj) ? [...obj] : { ...obj };
  copy[key] = newChild;
  return copy;
}
${DRIVER}`,
  explanation: `The recursion follows the path one key at a time. Each call handles one level:

1. **Base case.** An empty path means "this is the spot": return \`value\`.
2. **Recurse.** Update the child under \`key\` with the rest of the path. A missing child becomes \`{}\` so there is something to go into.
3. **Nothing changed?** If the updated child is the same reference as the old one, this level has nothing new either, so return \`obj\` itself. This check ripples up level by level, which is how a no-op update returns the original root.
4. **Copy one level.** Otherwise make a **shallow copy** of this level, \`[...obj]\` or \`{ ...obj }\`, and put the new child in it. A shallow copy is exactly right here: it copies the references to every sibling, so they stay shared.

The starter's \`structuredClone\` made a **deep copy**. The result was correct and \`data\` stayed untouched, but nothing was shared: every branch became a new object, so code comparing with \`===\` would think everything had changed.

Only the levels on the path are copied, so an update costs as many copies as the path is long, whatever the size of the data.`,
  alternative: {
    code: `function updateIn(obj, path, value) {
  if (path.length === 0) {
    return value;
  }
  const copies = [];
  let current = obj;
  for (const key of path) {
    copies.push(current);
    current = current === undefined ? undefined : current[key];
  }
  if (current === value) {
    return obj;
  }
  let result = value;
  for (let i = path.length - 1; i >= 0; i--) {
    const level = copies[i] === undefined ? {} : copies[i];
    const copy = Array.isArray(level) ? [...level] : { ...level };
    copy[path[i]] = result;
    result = copy;
  }
  return result;
}
${DRIVER}`,
    note: "A loop version: walk down once, remembering each level on the path (undefined where it is missing), then build the new levels from the bottom up, copying each one and slotting in the level below. The no-change check happens once, at the bottom, before any copying.",
  },
});
