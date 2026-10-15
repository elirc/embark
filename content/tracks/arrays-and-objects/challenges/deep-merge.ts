import { defineChallenge } from "@/lib/content/define";

const CHECK = `// The tests call mergeSafely. Leave it as it is.
function mergeSafely(base, override) {
  const baseBefore = JSON.stringify(base);
  const overrideBefore = JSON.stringify(override);
  const result = merge(base, override);
  const untouched =
    JSON.stringify(base) === baseBefore && JSON.stringify(override) === overrideBefore;
  return { result, untouched };
}
`;

export default defineChallenge({
  id: "deep-merge",
  track: "arrays-and-objects",
  title: "Merge settings deeply",
  difficulty: "hard",
  access: "pro",
  concepts: ["nested-data", "objects", "spread", "recursion", "copying"],
  statement: `An app has default settings, and each person saves only the settings they changed. To find the settings in use, the saved ones are merged **over** the defaults.

Spread, \`{ ...base, ...override }\`, only merges the top level: a saved \`{ editor: { size: 18 } }\` would replace the whole default \`editor\` object and lose its other settings. Write \`merge(base, override)\` so it merges at every level:

- a key only in \`base\` keeps its value;
- a key only in \`override\` is added;
- when **both** values are plain objects (not arrays, not \`null\`), they are merged the same way;
- otherwise the value from \`override\` wins. Arrays are replaced, never merged.

Neither \`base\` nor \`override\` may change. \`Array.isArray(value)\` tells you whether a value is an array.

The starter's \`mergeSafely(base, override)\` calls your \`merge\` and also reports \`untouched\`: \`true\` only if neither argument was changed. The tests call \`mergeSafely\`.

\`\`\`js
mergeSafely({ theme: "light", editor: { size: 14, wrap: true } }, { editor: { size: 18 } });
// { result: { theme: "light", editor: { size: 18, wrap: true } }, untouched: true }
\`\`\``,
  functionName: "mergeSafely",
  starter: `function merge(base, override) {
  // 1. Start from a copy of base.
  // 2. For each key of override: if both sides are plain objects, merge them;
  //    otherwise the override value wins.
  return { ...base, ...override };
}

${CHECK}`,
  visibleTests: [
    {
      args: [{ theme: "light", editor: { size: 14, wrap: true } }, { editor: { size: 18 } }],
      expected: { result: { theme: "light", editor: { size: 18, wrap: true } }, untouched: true },
    },
    {
      args: [{ list: [1, 2] }, { list: [3] }],
      expected: { result: { list: [3] }, untouched: true },
    },
    { args: [{}, { x: 1 }], expected: { result: { x: 1 }, untouched: true } },
  ],
  hiddenTests: [
    {
      args: [{ a: { b: { c: 1, d: 2 } } }, { a: { b: { d: 3, e: 4 } } }],
      expected: { result: { a: { b: { c: 1, d: 3, e: 4 } } }, untouched: true },
      label: "three levels deep",
    },
    {
      args: [{ keep: true }, {}],
      expected: { result: { keep: true }, untouched: true },
      label: "an empty override changes nothing",
    },
    {
      args: [{ a: { b: 1 } }, { a: {} }],
      expected: { result: { a: { b: 1 } }, untouched: true },
      label: "an empty object merges without removing anything",
    },
    {
      args: [{ a: { b: 1 } }, { a: null }],
      expected: { result: { a: null }, untouched: true },
      label: "null replaces an object",
    },
    {
      args: [{ a: 1 }, { a: { b: 2 } }],
      expected: { result: { a: { b: 2 } }, untouched: true },
      label: "an object replaces a number",
    },
    {
      args: [{ a: [1, { x: 1 }] }, { a: { x: 2 } }],
      expected: { result: { a: { x: 2 } }, untouched: true },
      label: "an object replaces an array",
    },
    {
      args: [{ a: { x: 1 } }, { a: [1] }],
      expected: { result: { a: [1] }, untouched: true },
      label: "an array replaces an object",
    },
  ],
  solution: `function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function merge(base, override) {
  const result = { ...base };
  for (const [key, value] of Object.entries(override)) {
    if (isPlainObject(value) && isPlainObject(base[key])) {
      result[key] = merge(base[key], value);
    } else {
      result[key] = value;
    }
  }
  return result;
}

${CHECK}`,
  explanation: `\`{ ...base }\` makes a new top-level object, so adding keys to \`result\` never touches \`base\`. For each key of \`override\` there are two cases:

- both values are plain objects: the answer for that key is itself a merge, so \`merge\` calls itself on the two smaller objects and gets back a **new** inner object;
- anything else: the override value simply wins.

The plain-object test needs all three parts. \`typeof\` says \`"object"\` for arrays and for \`null\` too, so without \`!Array.isArray(value)\` arrays would be merged index by index, and without \`value !== null\` the recursion would try to read entries of \`null\`.

The tempting shortcut is to write into \`base[key]\` directly. The answer looks right, but the defaults are now changed for everyone, which \`untouched: false\` reports.`,
  alternative: {
    code: `function merge(base, override) {
  const isPlain = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
  const keys = new Set([...Object.keys(base), ...Object.keys(override)]);
  const result = {};
  for (const key of keys) {
    if (!Object.keys(override).includes(key)) {
      result[key] = base[key];
    } else if (isPlain(base[key]) && isPlain(override[key])) {
      result[key] = merge(base[key], override[key]);
    } else {
      result[key] = override[key];
    }
  }
  return result;
}

${CHECK}`,
    note: "Walk the combined set of keys from both objects and decide each one in a single place: only in base, merge, or override wins. It builds result from nothing rather than from a spread copy, which makes the three cases explicit.",
  },
});
