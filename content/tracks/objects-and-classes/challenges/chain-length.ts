import { defineChallenge } from "@/lib/content/define";

const DRIVER = `
// The tests call depthOf. Leave it as it is.
function depthOf(kind, extraLevels) {
  let start;
  if (kind === "plain") {
    start = {};
  } else if (kind === "array") {
    start = [];
  } else if (kind === "bare") {
    start = Object.create(null);
  } else {
    class Animal {}
    class Dog extends Animal {}
    start = new Dog();
  }
  for (let i = 0; i < extraLevels; i++) {
    start = Object.create(start);
  }
  return chainLength(start);
}
`;

export default defineChallenge({
  id: "chain-length",
  track: "objects-and-classes",
  title: "How long is the chain?",
  difficulty: "easy",
  access: "pro",
  concepts: ["prototypes", "prototype-chain", "object-create", "while-loops"],
  statement: `Every object has a **prototype**: another object it falls back on when a property is missing, or \`null\` when there is none. The prototype has a prototype of its own, and so on. That line of objects is the **prototype chain**, and it always ends at \`null\`.

Write \`chainLength(obj)\`. It returns how many prototypes \`obj\` has: how many steps you can take with \`Object.getPrototypeOf\` before you reach \`null\`. Do not count \`obj\` itself, and do not count \`null\`.

\`\`\`js
const plain = {};
Object.getPrototypeOf(plain) === Object.prototype;   // true
Object.getPrototypeOf(Object.prototype);             // null
chainLength(plain);                                  // 1

chainLength(Object.create(plain));                   // 2: plain, then Object.prototype
chainLength(Object.create(null));                    // 0: no prototype at all
\`\`\`

The starter includes \`depthOf(kind, extraLevels)\`. It builds a starting object: \`"plain"\` is \`{}\`, \`"array"\` is \`[]\`, \`"bare"\` is \`Object.create(null)\`, and \`"class"\` is an instance of \`class Dog extends Animal\`. Then it wraps it \`extraLevels\` times with \`Object.create\`, each time making a new object whose prototype is the last one. It returns \`chainLength\` of the result. The tests call \`depthOf\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`depthOf("plain", 0)\` | \`1\` |
| \`depthOf("plain", 2)\` | \`3\` |
| \`depthOf("bare", 0)\` | \`0\` |`,
  functionName: "depthOf",
  starter: `function chainLength(obj) {
  let depth = 0;
  let current = obj;
  while (current !== null) {
    current = Object.getPrototypeOf(current);
    depth = depth + 1;
  }
  return depth;
}
${DRIVER}`,
  visibleTests: [
    { args: ["plain", 0], expected: 1 },
    { args: ["plain", 2], expected: 3 },
    { args: ["bare", 0], expected: 0 },
  ],
  hiddenTests: [
    { args: ["array", 0], expected: 2, label: "an array: Array.prototype, then Object.prototype" },
    {
      args: ["class", 0],
      expected: 3,
      label: "a class instance: Dog.prototype, Animal.prototype, Object.prototype",
    },
    { args: ["bare", 3], expected: 3, label: "a chain that ends without Object.prototype" },
    { args: ["array", 1], expected: 3, label: "one object on top of an array" },
    { args: ["plain", 10], expected: 11, label: "a long chain" },
  ],
  solution: `function chainLength(obj) {
  let depth = 0;
  let current = Object.getPrototypeOf(obj);
  while (current !== null) {
    depth = depth + 1;
    current = Object.getPrototypeOf(current);
  }
  return depth;
}
${DRIVER}`,
  explanation: `The loop walks the chain one link at a time. The fix is where the walk starts: at \`obj\`'s prototype, not at \`obj\`. The starter counted one step for \`obj\` itself, so every answer came out one too high.

Starting from the first prototype, the loop counts each real prototype and stops the moment it reaches \`null\`, which is never counted.

Some chains worth knowing:

- \`{}\` → \`Object.prototype\` → \`null\`: 1.
- \`[]\` → \`Array.prototype\` → \`Object.prototype\` → \`null\`: 2. Arrays get \`push\` and \`map\` from \`Array.prototype\`.
- an instance of \`Dog extends Animal\` → \`Dog.prototype\` → \`Animal.prototype\` → \`Object.prototype\` → \`null\`: 3. \`extends\` links the prototypes of two classes.
- \`Object.create(null)\` has no prototype, so it does not even have \`toString\`.

\`Object.create(proto)\` makes a new, empty object whose prototype is \`proto\`, which is how \`depthOf\` adds levels.`,
  alternative: {
    code: `function chainLength(obj) {
  const proto = Object.getPrototypeOf(obj);
  if (proto === null) {
    return 0;
  }
  return 1 + chainLength(proto);
}
${DRIVER}`,
    note: "A recursive version: an object with no prototype has length 0, and any other object has one more than its prototype. The base case is reaching null. Chains are short in practice, so the depth of recursion is never a problem.",
  },
});
