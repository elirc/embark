import { defineChallenge } from "@/lib/content/define";

const SERVICE = `// A pretend profile service. Leave everything below as it is.
// A profile arrives after a few turns of the microtask queue; some take longer than others.
const PROFILES = {
  1: { name: "Ada", turns: 3 },
  2: { name: "Bo", turns: 1 },
  3: { name: "Cy", turns: 2 },
  4: { name: "Dee", turns: 1 },
  5: { name: "Eli", turns: 4 },
};
let inFlight = 0;
let mostAtOnce = 0;

async function getProfile(id) {
  inFlight++;
  mostAtOnce = Math.max(mostAtOnce, inFlight);
  for (let turn = 0; turn < PROFILES[id].turns; turn++) {
    await null;
  }
  inFlight--;
  return { id, name: PROFILES[id].name };
}

// The tests call namesFor.
async function namesFor(ids) {
  inFlight = 0;
  mostAtOnce = 0;
  const names = await loadNames(ids);
  return { names, mostAtOnce };
}
`;

export default defineChallenge({
  id: "load-all-names",
  track: "async",
  title: "Load every name at once",
  difficulty: "easy",
  access: "pro",
  concepts: ["promises", "async-await", "promise-all", "arrays"],
  statement: `The starter has a pretend profile service: \`getProfile(id)\` returns a promise of an object such as \`{ id: 1, name: "Ada" }\`. Some profiles arrive sooner than others.

Write the async function \`loadNames(ids)\` so it returns (a promise of) the names, **in the same order as \`ids\`**. Start every request before you wait for any of them: the requests should run at the same time, not one after another.

The starter also includes \`namesFor(ids)\`, which calls your function and reports the names and \`mostAtOnce\`, the largest number of requests that were running at the same time. The tests call \`namesFor\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`namesFor([1, 2])\` | \`{ names: ["Ada", "Bo"], mostAtOnce: 2 }\` |
| \`namesFor([3, 1, 2])\` | \`{ names: ["Cy", "Ada", "Bo"], mostAtOnce: 3 }\` |

\`Promise.all(promises)\` takes an array of promises and returns one promise of an array of their values, in the same order as the array you gave it.`,
  functionName: "namesFor",
  starter: `async function loadNames(ids) {
  const names = [];
  ids.forEach(async (id) => {
    const profile = await getProfile(id);
    names.push(profile.name);
  });
  return names;
}

${SERVICE}`,
  visibleTests: [
    { args: [[1, 2]], expected: { names: ["Ada", "Bo"], mostAtOnce: 2 } },
    { args: [[3, 1, 2]], expected: { names: ["Cy", "Ada", "Bo"], mostAtOnce: 3 } },
  ],
  hiddenTests: [
    { args: [[]], expected: { names: [], mostAtOnce: 0 }, label: "no ids at all" },
    { args: [[4]], expected: { names: ["Dee"], mostAtOnce: 1 }, label: "one id" },
    {
      args: [[5, 4, 3, 2, 1]],
      expected: { names: ["Eli", "Dee", "Cy", "Bo", "Ada"], mostAtOnce: 5 },
      label: "the slowest first: the order still follows ids",
    },
    {
      args: [[2, 2, 1]],
      expected: { names: ["Bo", "Bo", "Ada"], mostAtOnce: 3 },
      label: "the same id twice",
    },
  ],
  solution: `async function loadNames(ids) {
  const profiles = await Promise.all(ids.map((id) => getProfile(id)));
  return profiles.map((profile) => profile.name);
}

${SERVICE}`,
  explanation: `\`ids.map((id) => getProfile(id))\` calls \`getProfile\` once per id, straight away, so every request starts before anything waits. The result is an array of promises. \`Promise.all\` turns that array into one promise, which fulfils with all the profiles **in the order of the array**, however late each one arrived. One \`await\` waits for all of them, then a normal \`map\` picks out the names.

The starter shows a trap: \`forEach\` with an async callback. \`forEach\` does not wait for the promises the callback returns, so \`loadNames\` returns the empty \`names\` array before a single profile has arrived. Even if it waited, \`push\` would add the names in the order they **arrived**, which is not the order of \`ids\`.

A \`for...of\` loop with \`await\` inside would give the right names too, but it waits for each request before starting the next (\`mostAtOnce\` would be 1). With five requests that each take a second, that is five seconds instead of one. Wait in a loop only when each step needs the one before it.`,
  alternative: {
    code: `async function loadNames(ids) {
  const requests = [];
  for (const id of ids) {
    requests.push(getProfile(id));
  }
  const names = [];
  for (const request of requests) {
    const profile = await request;
    names.push(profile.name);
  }
  return names;
}

${SERVICE}`,
    note: "Start every request first and keep the promises in an array, then await them one by one in their array order. The requests still run at the same time. Promise.all is shorter and also stops waiting as soon as one request fails; this loop only notices a failure when it reaches that promise.",
  },
});
