import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// The tests call diffAfter. Leave everything below as it is.
// It makes \`after\` from \`before\` the way immutable code does: each update copies
// only the objects on its path, so everything else is shared. An update is
// [path, value], or [path] alone to delete. With withCache, both versions also
// share a "cache" object that refers to itself.
const DELETE = {};

function setIn(obj, path, value) {
  const [key, ...rest] = path;
  const copy = Array.isArray(obj) ? [...obj] : { ...obj };
  if (rest.length === 0) {
    if (value !== DELETE) {
      copy[key] = value;
    } else if (Array.isArray(copy)) {
      copy.splice(key, 1);
    } else {
      delete copy[key];
    }
    return copy;
  }
  const inner = typeof obj[key] === "object" && obj[key] !== null ? obj[key] : {};
  copy[key] = setIn(inner, rest, value);
  return copy;
}

function diffAfter(before, updates, withCache) {
  let start = before;
  if (withCache) {
    const cache = { size: 2 };
    cache.self = cache;
    start = { ...before, cache };
  }
  let after = start;
  for (const update of updates) {
    after = setIn(after, update[0], update.length === 1 ? DELETE : update[1]);
  }
  return changedPaths(start, after);
}
`;

const state = { user: { name: "Ada", age: 36 }, settings: { theme: "dark" } };

export default defineChallenge({
  id: "changed-paths",
  track: "objects-and-classes",
  title: "What changed? Trust the references",
  difficulty: "hard",
  access: "pro",
  concepts: ["immutability", "references", "recursion", "nested-data", "shallow-copy"],
  statement: `When code never changes data in place, every update makes a new version that **shares** every part it did not touch. That makes "what changed?" cheap to answer: if two parts are the very same object (\`===\`), nothing inside them changed, and there is no need to look inside.

Write \`changedPaths(before, after)\` that compares two versions of some data (plain objects, arrays, numbers, strings, booleans and \`null\`) and returns a list of changes, each one of:

- \`"changed <path>"\`: a value is different (including a value of a different kind, such as an object replaced by text);
- \`"added <path>"\`: a key or index exists only in \`after\`;
- \`"removed <path>"\`: a key or index exists only in \`before\`.

**Paths** join object keys with dots and write array indexes in brackets: \`user.name\`, \`items[2].qty\`.

**Rules**, at every level:

1. If the two values are the same (\`===\`), there are no changes there. **Never look inside a shared object**: it may be huge, or even refer to itself.
2. Two plain objects: go through the keys of \`before\` in order (a missing key in \`after\` is removed; otherwise compare the two values), then report the keys only \`after\` has, in \`after\`'s order.
3. Two arrays: compare index by index. Indexes past the end of one array are added or removed.
4. Anything else that is not \`===\` is changed, and you do not look inside.

The tests call \`diffAfter(before, updates, withCache)\`. It builds \`after\` from \`before\` with immutable updates (\`[path, value]\`, or \`[path]\` to delete), copying only the objects on each path, then calls your function. With \`withCache\`, both versions share a \`cache\` object that refers to itself. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`diffAfter({ user: { name: "Ada", age: 36 }, settings: { theme: "dark" } }, [[["user", "age"], 37]], false)\` | \`["changed user.age"]\` |
| \`diffAfter({ tags: ["a", "b"] }, [[["tags", 2], "c"], [["note"], "hi"]], false)\` | \`["added tags[2]", "added note"]\` |
| \`diffAfter({ user: { name: "Ada", email: "a@x.org" } }, [[["user", "email"]]], false)\` | \`["removed user.email"]\` |`,
  functionName: "diffAfter",
  starter: `function changedPaths(before, after) {
  const changes = [];
  // 1. Write a helper walk(a, b, path) that adds to changes.
  // 2. If a === b, return at once: shared means unchanged.
  // 3. Two arrays: walk each index; past the end of one is added or removed.
  // 4. Two plain objects: walk the keys of a (Object.hasOwn(b, key) says whether
  //    b has it), then add the keys only b has.
  // 5. Anything else: "changed <path>".
  // Paths: key alone at the top, path.key below, path[index] for arrays.
  return changes;
}

${DRIVER}`,
  visibleTests: [
    { args: [state, [[["user", "age"], 37]], false], expected: ["changed user.age"] },
    {
      args: [{ tags: ["a", "b"] }, [[["tags", 2], "c"], [["note"], "hi"]], false],
      expected: ["added tags[2]", "added note"],
    },
    {
      args: [{ user: { name: "Ada", email: "a@x.org" } }, [[["user", "email"]]], false],
      expected: ["removed user.email"],
    },
  ],
  hiddenTests: [
    { args: [state, [], false], expected: [], label: "no updates: nothing changed" },
    {
      args: [state, [[["settings", "theme"], "light"]], true],
      expected: ["changed settings.theme"],
      label: "a shared object that refers to itself is never entered",
    },
    {
      args: [state, [[["user", "age"], 36]], false],
      expected: [],
      label: "the path was copied, but every value is the same",
    },
    {
      args: [state, [[["user"], "gone"]], false],
      expected: ["changed user"],
      label: "an object replaced by text is one change, not one per key",
    },
    {
      args: [
        { items: [{ sku: "A", qty: 1 }, { sku: "B", qty: 2 }] },
        [[["items", 1, "qty"], 5], [["items", 0, "note"], "gift"]],
        true,
      ],
      expected: ["added items[0].note", "changed items[1].qty"],
      label: "changes inside an array of objects come out in order",
    },
    {
      args: [{ tags: ["a", "b", "c"] }, [[["tags", 0]]], false],
      expected: ["changed tags[0]", "changed tags[1]", "removed tags[2]"],
      label: "deleting from the front of an array shifts every item",
    },
    {
      args: [
        { a: 1, b: { c: [1, 2] }, d: null },
        [[["d"], { e: 0 }], [["a"]], [["b", "c", 1], 3], [["z"], false]],
        true,
      ],
      expected: ["removed a", "changed b.c[1]", "changed d", "added z"],
      label: "several kinds of change at once",
    },
  ],
  solution: `function changedPaths(before, after) {
  const changes = [];
  const isPlainObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
  const keyPath = (path, key) => (path === "" ? key : \`\${path}.\${key}\`);

  function walk(a, b, path) {
    if (a === b) {
      return;
    }
    if (Array.isArray(a) && Array.isArray(b)) {
      for (let i = 0; i < Math.max(a.length, b.length); i++) {
        const p = \`\${path}[\${i}]\`;
        if (i >= b.length) {
          changes.push(\`removed \${p}\`);
        } else if (i >= a.length) {
          changes.push(\`added \${p}\`);
        } else {
          walk(a[i], b[i], p);
        }
      }
    } else if (isPlainObject(a) && isPlainObject(b)) {
      for (const key of Object.keys(a)) {
        if (Object.hasOwn(b, key)) {
          walk(a[key], b[key], keyPath(path, key));
        } else {
          changes.push(\`removed \${keyPath(path, key)}\`);
        }
      }
      for (const key of Object.keys(b)) {
        if (!Object.hasOwn(a, key)) {
          changes.push(\`added \${keyPath(path, key)}\`);
        }
      }
    } else {
      changes.push(\`changed \${path}\`);
    }
  }

  walk(before, after, "");
  return changes;
}

${DRIVER}`,
  explanation: `The first line of \`walk\`, \`if (a === b) return;\`, is the whole idea. Immutable updates copy only the objects **on the path** of a change, so a part that is still the same object is guaranteed unchanged, however big it is. Comparing references is one step; comparing contents could mean visiting millions of values.

It also keeps the function safe. The shared \`cache\` refers to itself. A diff that always looks inside objects follows \`cache.self\` forever and crashes with "Maximum call stack size exceeded". The reference check stops at the door.

The opposite case matters too: **different references do not prove a change**. Setting \`age\` to the value it already had still copies \`user\`, so \`walk\` goes inside, compares \`36\` with \`36\`, and reports nothing. A diff that reported every copied object would claim \`user\` changed.

The rest is careful bookkeeping:

- Objects: keys of \`before\` first, in order, so removals and changes come out where they belong, then the keys only \`after\` has. \`Object.hasOwn\` tells "missing" apart from "present but \`undefined\`".
- Arrays: by index. Deleting the first item shifts the others, so a naive index diff reports each shifted item as changed. Smarter diffs match items by an id, at a much higher cost.
- Anything else, including an object against an array, or an object against text, is a single \`changed\`, without looking inside.

User interface libraries rely on exactly this: when state is updated immutably, deciding what to redraw starts with \`===\`.`,
  alternative: {
    code: `function changedPaths(before, after, path = "") {
  if (before === after) {
    return [];
  }
  const kind = (v) => (Array.isArray(v) ? "array" : v !== null && typeof v === "object" ? "object" : "value");
  if (kind(before) !== kind(after) || kind(before) === "value") {
    return [\`changed \${path}\`];
  }
  const isArray = kind(before) === "array";
  const name = (key) => (isArray ? \`\${path}[\${key}]\` : path === "" ? key : \`\${path}.\${key}\`);
  const keysA = Object.keys(before);
  const keysB = Object.keys(after).filter((key) => !Object.hasOwn(before, key));
  const changes = [];
  for (const key of keysA) {
    if (!Object.hasOwn(after, key)) {
      changes.push(\`removed \${name(key)}\`);
    } else {
      changes.push(...changedPaths(before[key], after[key], name(key)));
    }
  }
  for (const key of keysB) {
    changes.push(\`added \${name(key)}\`);
  }
  return changes;
}

${DRIVER}`,
    note: "A recursive version that returns lists and joins them with spread. Arrays and objects share one loop: Object.keys of an array gives its indexes as text, in order, so the same removed-then-added logic covers both, with only the path format differing.",
  },
});
