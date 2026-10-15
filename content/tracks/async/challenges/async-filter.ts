import { defineChallenge } from "@/lib/content/define";

const SERVICE = `// A pretend opening-hours service. Leave everything below as it is.
// isOpen(name) answers after a few turns of the microtask queue.
const SHOPS = {
  bakery: { open: true, turns: 3 },
  florist: { open: false, turns: 1 },
  library: { open: true, turns: 1 },
  pharmacy: { open: true, turns: 2 },
  tailor: { open: false, turns: 4 },
};

async function isOpen(name) {
  const shop = SHOPS[name];
  const turns = shop === undefined ? 1 : shop.turns;
  for (let turn = 0; turn < turns; turn++) {
    await null;
  }
  return shop !== undefined && shop.open;
}
`;

export default defineChallenge({
  id: "async-filter",
  track: "async",
  title: "Filter with an async test",
  difficulty: "easy",
  access: "pro",
  concepts: ["async-await", "promise-all", "array-filter", "promises"],
  statement: `A map app only shows shops that are open right now. The starter has a pretend service: \`isOpen(name)\` returns a **promise** of \`true\` or \`false\`. An unknown shop is never open.

Write the async function \`keepOpen(names)\` that returns (a promise of) the names of the open shops, in the same order as \`names\`. Ask about every shop at the same time, not one after another.

| Call | Returns |
| --- | --- |
| \`keepOpen(["bakery", "florist", "library"])\` | \`["bakery", "library"]\` |
| \`keepOpen(["tailor", "pharmacy"])\` | \`["pharmacy"]\` |
| \`keepOpen(["florist"])\` | \`[]\` |

The starter passes an async callback to \`filter\`. It runs without an error, but it keeps every shop. Work out why before you fix it.`,
  functionName: "keepOpen",
  starter: `async function keepOpen(names) {
  // 1. Start one isOpen check per name, all at once, and keep the promises.
  // 2. Wait for all the answers together. They come back in the order of names.
  // 3. Keep each name whose answer is true.
  return names.filter(async (name) => await isOpen(name));
}

${SERVICE}`,
  visibleTests: [
    { args: [["bakery", "florist", "library"]], expected: ["bakery", "library"] },
    { args: [["tailor", "pharmacy"]], expected: ["pharmacy"] },
    { args: [["florist"]], expected: [] },
  ],
  hiddenTests: [
    { args: [[]], expected: [], label: "no shops at all" },
    {
      args: [["tailor", "bakery", "pharmacy", "library"]],
      expected: ["bakery", "pharmacy", "library"],
      label: "slow and fast answers: the order still follows names",
    },
    {
      args: [["museum", "library"]],
      expected: ["library"],
      label: "an unknown shop is not open",
    },
    {
      args: [["library", "library", "florist"]],
      expected: ["library", "library"],
      label: "the same shop twice",
    },
    {
      args: [["florist", "tailor"]],
      expected: [],
      label: "every shop is closed",
    },
  ],
  solution: `async function keepOpen(names) {
  const answers = await Promise.all(names.map((name) => isOpen(name)));
  return names.filter((name, index) => answers[index]);
}

${SERVICE}`,
  explanation: `\`filter\` keeps an item when its callback returns a **truthy** value, and it uses that value straight away. An \`async\` callback always returns a promise, a promise is an object, and every object is truthy. So the starter's \`filter\` keeps every name without waiting for a single answer.

The fix is to get the answers first and filter afterwards:

1. \`names.map((name) => isOpen(name))\` starts every check at once and gives an array of promises.
2. \`await Promise.all(...)\` waits for all of them and gives an array of booleans **in the same order as \`names\`**.
3. A normal, synchronous \`filter\` keeps the names whose answer at the same index is \`true\`. \`filter\` passes the index as the callback's second argument.

The same trap catches \`forEach\`, \`some\`, \`every\` and \`find\`: none of them waits for a promise returned by its callback. \`map\` is the one that helps with an async callback, because it hands back the promises for you to wait on.`,
  alternative: {
    code: `async function keepOpen(names) {
  const checks = names.map((name) => isOpen(name));
  const open = [];
  for (let i = 0; i < names.length; i++) {
    if (await checks[i]) {
      open.push(names[i]);
    }
  }
  return open;
}

${SERVICE}`,
    note: "Start every check first and keep the promises, then await them one by one in the order of names. The checks still run at the same time, because they all started before the loop; the loop only decides the order in which you read the answers.",
  },
});
