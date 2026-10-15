import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// The tests call cloneCheck. Leave everything below as it is.
// Each scenario builds some data, clones it with your cloneDeep, and reports facts.
const SCENARIOS = {
  nested() {
    const original = { name: "Ada", tags: ["x", "y"], address: { city: "Oslo" } };
    const copy = cloneDeep(original);
    const facts = {
      newObject: copy !== original,
      newInside: copy.tags !== original.tags && copy.address !== original.address,
      json: JSON.stringify(copy),
    };
    copy.address.city = "Lima";
    copy.tags.push("z");
    facts.originalAfter = JSON.stringify(original);
    return facts;
  },
  primitives() {
    return [cloneDeep(42), cloneDeep("hi"), cloneDeep(null), cloneDeep(true)];
  },
  map() {
    const original = new Map([["a", { n: 1 }], ["b", { n: 2 }]]);
    const copy = cloneDeep(original);
    return {
      isMap: copy instanceof Map,
      newMap: copy !== original,
      entries: [...copy].map(([key, value]) => [key, value.n]),
      valuesCopied: copy.get("a") !== original.get("a"),
    };
  },
  set() {
    const inner = { three: 3 };
    const original = new Set([1, "two", inner]);
    const copy = cloneDeep(original);
    const items = [...copy];
    return {
      isSet: copy instanceof Set,
      size: copy.size,
      first: items[0],
      objectCopied: items[2] !== inner && items[2].three === 3,
    };
  },
  shared() {
    const point = { x: 1 };
    const original = { a: point, b: point, list: [point] };
    const copy = cloneDeep(original);
    return {
      stillShared: copy.a === copy.b && copy.list[0] === copy.a,
      notTheOriginal: copy.a !== point,
      x: copy.b.x,
    };
  },
  cycle() {
    const node = { name: "loop" };
    node.self = node;
    node.items = [node];
    const copy = cloneDeep(node);
    return {
      selfIsTheCopy: copy.self === copy,
      notTheOriginal: copy.self !== node,
      inArray: copy.items[0] === copy,
      name: copy.name,
    };
  },
  mapCycle() {
    const original = new Map();
    original.set("me", original);
    original.set("list", [original]);
    const copy = cloneDeep(original);
    return {
      selfIsTheCopy: copy.get("me") === copy,
      inArray: copy.get("list")[0] === copy,
      notTheOriginal: copy !== original,
    };
  },
  deep() {
    let original = { level: 0 };
    for (let i = 1; i <= 500; i++) {
      original = { level: i, child: original };
    }
    const copy = cloneDeep(original);
    let node = copy;
    let depth = 0;
    let copied = true;
    let from = original;
    while (node.child !== undefined) {
      copied = copied && node.child !== from.child;
      node = node.child;
      from = from.child;
      depth++;
    }
    return { depth, copied, bottom: node.level };
  },
};

function cloneCheck(scenario) {
  return SCENARIOS[scenario]();
}
`;

export default defineChallenge({
  id: "deep-clone",
  track: "objects-and-classes",
  title: "A deep copy that survives loops",
  difficulty: "hard",
  access: "pro",
  concepts: ["deep-copy", "references", "recursion", "map-collection", "set-collection"],
  statement: `Spread (\`{ ...obj }\`) makes a **shallow** copy: objects inside are still shared. A **deep copy** copies everything inside too, so changing the copy can never change the original.

Write \`cloneDeep(value)\`:

- Numbers, strings, booleans, \`null\` and \`undefined\` come back as they are.
- Arrays and plain objects are copied, and so is everything inside them, however deep.
- A \`Map\` becomes a new \`Map\` with the same keys (keys are kept as they are) and copied values. A \`Set\` becomes a new \`Set\` with copied items, in the same order.
- **Sharing is kept.** If the same object appears twice in the original, the copy contains one copy of it, appearing twice.
- **Loops are kept.** Data can refer back to itself (\`node.self = node\`). The copy then refers back to **itself**, never to the original, and \`cloneDeep\` must not run forever.

\`JSON.parse(JSON.stringify(value))\` is a popular shortcut, and the starter uses it. It loses Maps and Sets, turns shared objects into separate ones, and throws on loops.

Keep a \`Map\` from each original object to its copy. Before copying an object, check whether it was already copied; and record the new copy **before** you copy its contents.

The tests call \`cloneCheck(scenario)\`. Each scenario builds some data, clones it with your function and reports facts about the copy, such as whether an inner object is a new one. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`cloneCheck("nested")\` | \`{ newObject: true, newInside: true, json: '{"name":"Ada","tags":["x","y"],"address":{"city":"Oslo"}}', originalAfter: '{"name":"Ada","tags":["x","y"],"address":{"city":"Oslo"}}' }\` |
| \`cloneCheck("map")\` | \`{ isMap: true, newMap: true, entries: [["a", 1], ["b", 2]], valuesCopied: true }\` |`,
  functionName: "cloneCheck",
  starter: `function cloneDeep(value) {
  // 1. Values that are not objects (or are null) come back as they are.
  // 2. Keep a Map from each original object to its copy. If value is already
  //    in it, return that copy: this keeps sharing and stops loops.
  // 3. Map: make a new Map, record it, then copy each value into it.
  //    Set: the same with a new Set.
  // 4. Array or plain object: make [] or {}, record it, then copy every key.
  //    (A helper with the Map as a second parameter makes recursion easy.)
  return JSON.parse(JSON.stringify(value));
}

${DRIVER}`,
  visibleTests: [
    {
      args: ["nested"],
      expected: {
        newObject: true,
        newInside: true,
        json: '{"name":"Ada","tags":["x","y"],"address":{"city":"Oslo"}}',
        originalAfter: '{"name":"Ada","tags":["x","y"],"address":{"city":"Oslo"}}',
      },
    },
    { args: ["primitives"], expected: [42, "hi", null, true] },
    {
      args: ["map"],
      expected: {
        isMap: true,
        newMap: true,
        entries: [
          ["a", 1],
          ["b", 2],
        ],
        valuesCopied: true,
      },
    },
  ],
  hiddenTests: [
    {
      args: ["set"],
      expected: { isSet: true, size: 3, first: 1, objectCopied: true },
      label: "a Set with an object inside",
    },
    {
      args: ["shared"],
      expected: { stillShared: true, notTheOriginal: true, x: 1 },
      label: "one object used three times stays one object",
    },
    {
      args: ["cycle"],
      expected: { selfIsTheCopy: true, notTheOriginal: true, inArray: true, name: "loop" },
      label: "an object that refers to itself",
    },
    {
      args: ["mapCycle"],
      expected: { selfIsTheCopy: true, inArray: true, notTheOriginal: true },
      label: "a Map that contains itself",
    },
    {
      args: ["deep"],
      expected: { depth: 500, copied: true, bottom: 0 },
      label: "500 levels deep",
    },
  ],
  solution: `function cloneDeep(value, copies = new Map()) {
  if (typeof value !== "object" || value === null) {
    return value;
  }
  if (copies.has(value)) {
    return copies.get(value);
  }
  if (value instanceof Map) {
    const copy = new Map();
    copies.set(value, copy);
    for (const [key, item] of value) {
      copy.set(key, cloneDeep(item, copies));
    }
    return copy;
  }
  if (value instanceof Set) {
    const copy = new Set();
    copies.set(value, copy);
    for (const item of value) {
      copy.add(cloneDeep(item, copies));
    }
    return copy;
  }
  const copy = Array.isArray(value) ? [] : {};
  copies.set(value, copy);
  for (const key of Object.keys(value)) {
    copy[key] = cloneDeep(value[key], copies);
  }
  return copy;
}

${DRIVER}`,
  explanation: `The plain recursive idea, "copy each property, and for objects copy them recursively", works for trees. Real data is often not a tree: two fields can point at the same object, and an object can point back at itself. The \`copies\` Map handles both with one rule: **each original object is copied exactly once**.

- When \`cloneDeep\` meets an object it has already copied, it returns that copy. So a point used three times becomes one new point used three times.
- The new copy is stored in \`copies\` **before** its contents are copied. When the recursion follows \`node.self\` back to \`node\`, the Map already has \`node\`'s copy, so it returns it instead of starting again. Recording it afterwards is the classic mistake: the loop is followed forever, until the stack overflows.

The Map is passed down as a default parameter, so the first call creates it and every recursive call shares it. A \`Map\` can use objects as keys and compares them by reference, which is exactly what is needed here; a plain object would turn every key into the text \`"[object Object]"\`.

Maps and Sets are checked before arrays and plain objects, because \`Object.keys\` of a Map is empty: treated as a plain object, a Map would be copied as \`{}\`.

Browsers also have a built-in \`structuredClone(value)\` that follows these same rules (and more types, such as dates). Writing it yourself is how you learn why those rules are needed.`,
  alternative: {
    code: `function cloneDeep(value) {
  return structuredClone(value);
}

${DRIVER}`,
    note: "The browser's built-in deep copy. It keeps sharing and loops, and copies Maps, Sets, arrays and plain objects, like the hand-written version. It refuses functions, and class instances lose their class, so knowing the rules still matters when you use it.",
  },
});
