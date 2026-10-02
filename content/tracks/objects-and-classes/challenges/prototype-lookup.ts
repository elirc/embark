import { defineChallenge } from "@/lib/content/define";

const ANIMALS = {
  animal: { parent: null, props: { legs: 4, sound: "..." } },
  dog: { parent: "animal", props: { sound: "woof" } },
  rex: { parent: "dog", props: { name: "Rex" } },
  snake: { parent: "animal", props: { legs: 0, sound: "hiss" } },
};

export default defineChallenge({
  id: "prototype-lookup",
  track: "objects-and-classes",
  title: "Walk the prototype chain by hand",
  difficulty: "medium",
  access: "pro",
  concepts: ["prototypes", "prototype-chain", "own-properties", "objects", "while-loops"],
  statement: `When you read \`rex.sound\`, JavaScript first looks at \`rex\`'s **own** properties. If \`sound\` is not there, it looks at \`rex\`'s prototype, then at that object's prototype, and so on until it finds the name or runs out of chain. In this challenge you act out that search on plain data.

\`objects\` describes a chain like the one \`Object.create\` builds. Each entry has a \`parent\` (the name of its prototype, or \`null\`) and its own \`props\`:

\`\`\`js
const objects = {
  animal: { parent: null, props: { legs: 4, sound: "..." } },
  dog: { parent: "animal", props: { sound: "woof" } },
  rex: { parent: "dog", props: { name: "Rex" } },
  snake: { parent: "animal", props: { legs: 0, sound: "hiss" } },
};
\`\`\`

Write \`lookup(objects, start, key)\`. Starting at the entry named \`start\`, check each entry's own \`props\` for \`key\`, following \`parent\` until you find it. Return an object with:

- \`value\`: the value found, or \`null\` if no entry has the key;
- \`owner\`: the name of the entry it was found on, or \`null\`;
- \`checked\`: the names of every entry you looked at, in order.

| Call | Returns |
| --- | --- |
| \`lookup(objects, "rex", "sound")\` | \`{ value: "woof", owner: "dog", checked: ["rex", "dog"] }\` |
| \`lookup(objects, "rex", "wings")\` | \`{ value: null, owner: null, checked: ["rex", "dog", "animal"] }\` |
| \`lookup(objects, "snake", "legs")\` | \`{ value: 0, owner: "snake", checked: ["snake"] }\` |

A key that is present counts as found whatever its value, even \`0\`, \`""\` or \`false\`. Only the entries' **own** \`props\` count. Careful: each \`props\` object is a real JavaScript object with a real prototype of its own, which has names like \`toString\` on it. \`Object.hasOwn(obj, key)\` returns \`true\` only when \`key\` is one of \`obj\`'s own properties.`,
  functionName: "lookup",
  starter: `function lookup(objects, start, key) {
  const checked = [];
  let name = start;
  while (name !== null) {
    checked.push(name);
    const props = objects[name].props;
    if (props[key]) {
      return { value: props[key], owner: name, checked };
    }
    name = objects[name].parent;
  }
  return { value: null, owner: null, checked };
}
`,
  visibleTests: [
    {
      args: [ANIMALS, "rex", "sound"],
      expected: { value: "woof", owner: "dog", checked: ["rex", "dog"] },
    },
    {
      args: [ANIMALS, "rex", "wings"],
      expected: { value: null, owner: null, checked: ["rex", "dog", "animal"] },
    },
    {
      args: [ANIMALS, "snake", "legs"],
      expected: { value: 0, owner: "snake", checked: ["snake"] },
    },
  ],
  hiddenTests: [
    {
      args: [ANIMALS, "rex", "legs"],
      expected: { value: 4, owner: "animal", checked: ["rex", "dog", "animal"] },
      label: "found at the end of the chain",
    },
    {
      args: [ANIMALS, "rex", "toString"],
      expected: { value: null, owner: null, checked: ["rex", "dog", "animal"] },
      label: "a name every real object inherits",
    },
    {
      args: [ANIMALS, "animal", "name"],
      expected: { value: null, owner: null, checked: ["animal"] },
      label: "starting at the top of the chain",
    },
    {
      args: [
        {
          base: { parent: null, props: { visible: true } },
          hidden: { parent: "base", props: { visible: false } },
          child: { parent: "hidden", props: {} },
        },
        "child",
        "visible",
      ],
      expected: { value: false, owner: "hidden", checked: ["child", "hidden"] },
      label: "a stored false shadows a true further up",
    },
    {
      args: [
        {
          root: { parent: null, props: { note: "root" } },
          mid: { parent: "root", props: { note: null } },
          leaf: { parent: "mid", props: {} },
        },
        "leaf",
        "note",
      ],
      expected: { value: null, owner: "mid", checked: ["leaf", "mid"] },
      label: "a stored null is still found",
    },
    {
      args: [
        {
          a: { parent: null, props: { label: "" } },
          b: { parent: "a", props: {} },
        },
        "b",
        "label",
      ],
      expected: { value: "", owner: "a", checked: ["b", "a"] },
      label: "empty text counts as found",
    },
  ],
  solution: `function lookup(objects, start, key) {
  const checked = [];
  let name = start;
  while (name !== null) {
    checked.push(name);
    const entry = objects[name];
    if (Object.hasOwn(entry.props, key)) {
      return { value: entry.props[key], owner: name, checked };
    }
    name = entry.parent;
  }
  return { value: null, owner: null, checked };
}
`,
  explanation: `The loop is the real lookup in slow motion: check this object, then move to its parent, and stop at \`null\`.

The question at each step is **"does this object have the key as its own property?"**, not "is the value truthy?". The starter's \`if (props[key])\` skipped the snake's \`legs: 0\` because \`0\` is falsy, carried on to \`animal\` and wrongly answered \`4\`. The same mistake would skip \`""\`, \`false\` and \`null\`.

\`Object.hasOwn(obj, key)\` answers exactly the right question. Two tempting checks get it wrong:

- \`props[key] !== undefined\` finds \`toString\`, because reading \`props.toString\` falls back on the props object's own prototype, \`Object.prototype\`.
- \`key in props\` also follows the prototype chain, so it says \`"toString" in {}\` is \`true\`.

That is the same rule the real engine uses: an object's own property **shadows** (hides) any property with the same name further up the chain, whatever its value. The snake's \`legs: 0\` hides the animal's \`legs: 4\`.`,
  alternative: {
    code: `function lookup(objects, start, key, checked = []) {
  if (start === null) {
    return { value: null, owner: null, checked };
  }
  checked.push(start);
  const { parent, props } = objects[start];
  if (Object.keys(props).includes(key)) {
    return { value: props[key], owner: start, checked };
  }
  return lookup(objects, parent, key, checked);
}
`,
    note: "A recursive version that passes the checked list along. `Object.keys` lists only an object's own keys, so `includes` on it is another correct own-property test, though it builds an array on every step. The default parameter starts the list empty on the first call.",
  },
});
