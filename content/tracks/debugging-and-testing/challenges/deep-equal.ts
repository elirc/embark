import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "deep-equal",
  track: "debugging-and-testing",
  title: "Deep equality that says where",
  difficulty: "hard",
  access: "pro",
  concepts: ["recursion", "nested-data", "testing-tools", "deep-equality"],
  statement: `\`toEqual\` in a test library compares two values **by content**, however deeply they are nested. A good one also tells you **where** they differ. Write \`deepEqual(a, b)\` that returns \`{ equal: true }\`, or \`{ equal: false, path }\` with the path to the **first** difference.

The values are JSON-like: numbers, strings, booleans, \`null\`, arrays and plain objects, nested in any way.

**Paths.** The whole value is \`"value"\`. An object key adds \`.key\`, an array index adds \`[index]\`: \`"value.items[1].qty"\`.

**Rules**, applied at every level:

1. Two numbers, strings, booleans or \`null\`s are equal when \`===\` says so, except that \`NaN\` is equal to \`NaN\`.
2. Two arrays: if their lengths differ, they differ **at the array's own path**. Otherwise compare the items from index 0 up; the first difference found inside wins.
3. Two plain objects: the order of keys does not matter. Go through the keys of \`a\` in order. A key that \`b\` does not have is a difference at that key's path; otherwise compare the two values and stop at the first difference inside. Then, if \`b\` has a key that \`a\` does not, the first such key (in \`b\`'s order) is the difference.
4. Anything else (an array and an object, \`null\` and an object, a number and a string...) is a difference at the current path.

\`\`\`js
deepEqual({ a: 1, b: [1, 2] }, { b: [1, 2], a: 1 });
// { equal: true }
deepEqual({ name: "Ana", tags: ["x", "y"] }, { name: "Ana", tags: ["x", "z"] });
// { equal: false, path: "value.tags[1]" }
deepEqual([1, 2, 3], [1, 2]);
// { equal: false, path: "value" }
\`\`\`

The starter compares the two values as JSON text. That is a popular shortcut, and it is wrong in more than one way.`,
  functionName: "deepEqual",
  starter: `function deepEqual(a, b) {
  if (JSON.stringify(a) === JSON.stringify(b)) {
    return { equal: true };
  }
  return { equal: false, path: "value" };
}
`,
  visibleTests: [
    {
      args: [
        { a: 1, b: [1, 2] },
        { b: [1, 2], a: 1 },
      ],
      expected: { equal: true },
    },
    {
      args: [
        { name: "Ana", tags: ["x", "y"] },
        { name: "Ana", tags: ["x", "z"] },
      ],
      expected: { equal: false, path: "value.tags[1]" },
    },
    {
      args: [
        [1, 2, 3],
        [1, 2],
      ],
      expected: { equal: false, path: "value" },
    },
  ],
  hiddenTests: [
    { args: [NaN, NaN], expected: { equal: true }, label: "NaN equals NaN" },
    {
      args: [[NaN], [null]],
      expected: { equal: false, path: "value[0]" },
      label: "NaN is not null (JSON turns NaN into null)",
    },
    {
      args: [{ a: null }, { a: {} }],
      expected: { equal: false, path: "value.a" },
      label: "null and an empty object",
    },
    {
      args: [{ list: [] }, { list: {} }],
      expected: { equal: false, path: "value.list" },
      label: "an empty array and an empty object",
    },
    {
      args: [
        { a: 1, b: 2 },
        { a: 1, c: 2 },
      ],
      expected: { equal: false, path: "value.b" },
      label: "a key missing from b comes first",
    },
    {
      args: [{ a: 1 }, { a: 1, extra: true }],
      expected: { equal: false, path: "value.extra" },
      label: "an extra key in b",
    },
    {
      args: [
        { order: { id: "A7", items: [{ sku: "T1", qty: 2 }] } },
        { order: { items: [{ qty: 3, sku: "T1" }], id: "A7" } },
      ],
      expected: { equal: false, path: "value.order.items[0].qty" },
      label: "deeply nested, keys in another order",
    },
    { args: [1, "1"], expected: { equal: false, path: "value" }, label: "a number and a string" },
  ],
  solution: `function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function deepEqual(a, b, path = "value") {
  if (a === b || (Number.isNaN(a) && Number.isNaN(b))) {
    return { equal: true };
  }

  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) {
      return { equal: false, path };
    }
    for (let i = 0; i < a.length; i += 1) {
      const result = deepEqual(a[i], b[i], \`\${path}[\${i}]\`);
      if (!result.equal) {
        return result;
      }
    }
    return { equal: true };
  }

  if (isPlainObject(a) && isPlainObject(b)) {
    for (const key of Object.keys(a)) {
      if (!Object.hasOwn(b, key)) {
        return { equal: false, path: \`\${path}.\${key}\` };
      }
      const result = deepEqual(a[key], b[key], \`\${path}.\${key}\`);
      if (!result.equal) {
        return result;
      }
    }
    for (const key of Object.keys(b)) {
      if (!Object.hasOwn(a, key)) {
        return { equal: false, path: \`\${path}.\${key}\` };
      }
    }
    return { equal: true };
  }

  return { equal: false, path };
}
`,
  explanation: `Comparing JSON text breaks in at least three ways:

- \`JSON.stringify\` writes keys in the order they were added, so \`{ a: 1, b: 2 }\` and \`{ b: 2, a: 1 }\` give different text although they hold the same data;
- it turns \`NaN\` into \`null\`, so \`[NaN]\` and \`[null]\` look the same;
- the text says **that** the values differ, not **where**, so you still have to hunt for the difference by eye.

The solution is a **recursive** function: to compare two arrays or objects, it compares their parts with itself, passing a longer path each time. The **base cases** are the simple ones: values that are \`===\` (or both \`NaN\`) are equal, and two values of different kinds are not.

A few details that are easy to get wrong:

- \`typeof null\` is \`"object"\` and \`typeof []\` is \`"object"\` too, so \`isPlainObject\` checks for both before treating a value as an object;
- checking the length of two arrays first means the loop can safely read \`b[i]\` for every \`i\`;
- an object check needs **both** directions: \`{ a: 1 }\` against \`{ a: 1, extra: true }\` finds nothing wrong while walking the keys of \`a\`, so the second loop looks for keys only \`b\` has;
- \`Object.hasOwn(b, key)\` tells a missing key apart from a key whose value is a real \`null\`.

Each recursive call returns as soon as it finds a difference, so the first difference found is the one reported and the rest of the data is never visited.`,
  alternative: {
    code: `function kind(value) {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  return typeof value;
}

function deepEqual(a, b, path = "value") {
  if (kind(a) !== kind(b)) return { equal: false, path };

  if (kind(a) === "array") {
    if (a.length !== b.length) return { equal: false, path };
    for (const [i, item] of a.entries()) {
      const result = deepEqual(item, b[i], \`\${path}[\${i}]\`);
      if (!result.equal) return result;
    }
    return { equal: true };
  }

  if (kind(a) === "object") {
    const keys = [...Object.keys(a), ...Object.keys(b).filter((key) => !(key in a))];
    for (const key of keys) {
      const where = \`\${path}.\${key}\`;
      if (!(key in a) || !(key in b)) return { equal: false, path: where };
      const result = deepEqual(a[key], b[key], where);
      if (!result.equal) return result;
    }
    return { equal: true };
  }

  return Object.is(a, b) || a === b ? { equal: true } : { equal: false, path };
}
`,
    note: "Works out the kind of each value first (null and array get their own kinds), so the rest of the function can switch on one word. The key list puts a's keys first, then b's extra keys, so one loop covers both directions. Object.is treats NaN as equal to NaN.",
  },
});
