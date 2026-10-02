import { defineChallenge } from "@/lib/content/define";

const DRIVER = `
// The tests call tryChanges. Leave it as it is.
function tryChanges(data, paths, loop) {
  if (loop) {
    data.self = data;
  }
  const result = freezeDeep(data);
  const blocked = paths.map((path) => {
    let parent = data;
    for (const key of path.slice(0, -1)) {
      parent = parent[key];
    }
    const last = path[path.length - 1];
    try {
      parent[last] = "changed";
    } catch (error) {
      // A frozen object refuses the change by throwing a TypeError.
    }
    return parent[last] !== "changed";
  });
  return { same: result === data, blocked };
}
`;

export default defineChallenge({
  id: "deep-freeze",
  track: "objects-and-classes",
  title: "Freeze all the way down",
  difficulty: "hard",
  access: "pro",
  concepts: ["immutability", "object-freeze", "recursion", "nested-data", "references"],
  statement: `\`Object.freeze(obj)\` stops anyone adding, removing or changing \`obj\`'s properties. But it is **shallow**: objects and arrays stored inside \`obj\` can still be changed.

\`\`\`js
const settings = Object.freeze({ theme: "dark", sizes: [12, 14] });
settings.theme = "light";  // refused (a TypeError in strict mode)
settings.sizes.push(16);   // works: the inner array is not frozen
\`\`\`

Write \`freezeDeep(obj)\`. It freezes \`obj\` and every object and array inside it, however deeply nested, and returns \`obj\` itself.

Watch out for two things:

- \`null\` has \`typeof\` \`"object"\` too, but there is nothing inside it to freeze.
- Data can refer back to itself. After \`data.self = data\`, following \`self\` leads round in a circle forever unless you stop somewhere. \`Object.isFrozen(value)\` tells you whether a value is already frozen.

The starter includes \`tryChanges(data, paths, loop)\`. If \`loop\` is \`true\` it first sets \`data.self = data\`. It calls \`freezeDeep(data)\`, then for each path (a list of keys) tries to set the value at the end of that path to \`"changed"\`. It returns \`same\` (did \`freezeDeep\` return \`data\` itself?) and \`blocked\`: for each path, \`true\` if the change was refused. The tests call \`tryChanges\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`tryChanges({ name: "Ada", address: { city: "Oslo" } }, [["name"], ["address", "city"]], false)\` | \`{ same: true, blocked: [true, true] }\` |
| \`tryChanges({ tags: ["a", "b"] }, [["tags", 0], ["tags", 2]], false)\` | \`{ same: true, blocked: [true, true] }\` |`,
  functionName: "tryChanges",
  starter: `function freezeDeep(obj) {
  return Object.freeze(obj);
}
${DRIVER}`,
  visibleTests: [
    {
      args: [{ name: "Ada", address: { city: "Oslo" } }, [["name"], ["address", "city"]], false],
      expected: { same: true, blocked: [true, true] },
    },
    {
      args: [
        { tags: ["a", "b"] },
        [
          ["tags", 0],
          ["tags", 2],
        ],
        false,
      ],
      expected: { same: true, blocked: [true, true] },
    },
  ],
  hiddenTests: [
    {
      args: [{ a: null, b: { c: 1 } }, [["a"], ["b", "c"]], false],
      expected: { same: true, blocked: [true, true] },
      label: "a null value inside the data",
    },
    {
      args: [
        { level1: { level2: { level3: { level4: "deep" } } } },
        [
          ["level1", "level2", "level3", "level4"],
          ["level1", "level2", "extra"],
        ],
        false,
      ],
      expected: { same: true, blocked: [true, true] },
      label: "four levels deep",
    },
    {
      args: [
        { name: "Loop", inner: { n: 1 } },
        [
          ["self", "name"],
          ["self", "inner", "n"],
        ],
        true,
      ],
      expected: { same: true, blocked: [true, true] },
      label: "data that refers to itself",
    },
    {
      args: [
        [
          [1, 2],
          [3, { x: 4 }],
        ],
        [
          [0, 0],
          [1, 1, "x"],
          [1, 2],
        ],
        false,
      ],
      expected: { same: true, blocked: [true, true, true] },
      label: "arrays inside arrays",
    },
    {
      args: [{ list: [{ done: false }, { done: true }] }, [["list", 1, "done"]], false],
      expected: { same: true, blocked: [true] },
      label: "objects inside an array",
    },
    {
      args: [{ count: 0, label: "" }, [], false],
      expected: { same: true, blocked: [] },
      label: "flat data, nothing to try",
    },
  ],
  solution: `function freezeDeep(obj) {
  Object.freeze(obj);
  for (const value of Object.values(obj)) {
    if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
      freezeDeep(value);
    }
  }
  return obj;
}
${DRIVER}`,
  explanation: `\`freezeDeep\` freezes the object it is given, then looks at every value inside with \`Object.values\` (which works for arrays too, giving their items). Each value that is an object or array gets the same treatment by a **recursive** call, so the freezing reaches every level. Numbers, text and booleans can never be changed anyway, so they are skipped.

The guard has three parts:

- \`typeof value === "object"\` picks out objects and arrays.
- \`value !== null\` skips \`null\`, which also has \`typeof\` \`"object"\`. Recursing into it would call \`Object.values(null)\`, a TypeError.
- \`!Object.isFrozen(value)\` skips anything already frozen. Because \`obj\` is frozen **before** its values are visited, \`data.self\` points at an object that is already frozen, and the loop ends there instead of calling itself until the stack overflows.

A frozen object refuses every change: in strict mode, which modules use, assigning to it throws a TypeError, and the driver catches that. Freezing is also final: there is no "unfreeze". To change frozen data, make a changed copy instead.`,
  alternative: {
    code: `function freezeDeep(obj) {
  const seen = new Set();
  const waiting = [obj];
  while (waiting.length > 0) {
    const current = waiting.pop();
    if (seen.has(current)) {
      continue;
    }
    seen.add(current);
    Object.freeze(current);
    for (const value of Object.values(current)) {
      if (typeof value === "object" && value !== null) {
        waiting.push(value);
      }
    }
  }
  return obj;
}
${DRIVER}`,
    note: "No recursion: a list of objects waiting to be frozen, and a Set of objects already visited. The Set handles loops without relying on isFrozen, so it would also reach unfrozen objects stored inside something someone froze earlier, which the recursive version skips.",
  },
});
