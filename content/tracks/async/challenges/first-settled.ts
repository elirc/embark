import { defineChallenge } from "@/lib/content/define";

const JOBS = `// A pretend job: it settles after \`turns\` turns of the microtask queue,
// so a job with fewer turns finishes sooner. Leave everything below as it is.
async function job(spec) {
  for (let turn = 0; turn < spec.turns; turn++) {
    await null;
  }
  if (spec.error !== undefined) {
    throw new Error(spec.error);
  }
  return spec.value;
}

// The tests call firstOf.
function firstOf(specs) {
  return firstSettled(specs.map((spec) => job(spec)));
}
`;

export default defineChallenge({
  id: "first-settled",
  track: "async",
  title: "Whoever answers first",
  difficulty: "medium",
  access: "pro",
  concepts: ["promises", "promise-combinators", "promise-race", "arrays"],
  statement: `\`Promise.race(promises)\` settles the same way as the first promise to settle: it fulfils if that one fulfils and **rejects** if that one rejects. It also does not say **which** promise won.

Write \`firstSettled(promises)\` that returns a promise which never rejects. It fulfils with a report on the first promise to settle:

- \`{ index, status: "fulfilled", value }\` if that promise fulfilled;
- \`{ index, status: "rejected", reason }\` if it rejected, where \`reason\` is the error's \`message\`.

\`index\` is the promise's position in the array. For an empty array, fulfil with \`null\`. If two promises settle at the same moment, the one earlier in the array wins, as it does with \`Promise.race\`.

The starter makes the promises with a pretend \`job(spec)\` that settles after \`turns\` turns of the microtask queue. The tests call \`firstOf(specs)\`, which passes those promises to your function. Leave it as it is.

\`\`\`js
firstOf([
  { turns: 3, value: "slow mirror" },
  { turns: 1, value: "fast mirror" },
]);
// { index: 1, status: "fulfilled", value: "fast mirror" }

firstOf([
  { turns: 3, value: "slow mirror" },
  { turns: 1, error: "fast mirror is down" },
]);
// { index: 1, status: "rejected", reason: "fast mirror is down" }
\`\`\``,
  functionName: "firstOf",
  starter: `async function firstSettled(promises) {
  if (promises.length === 0) {
    return null; // Promise.race([]) would never settle
  }
  // race rejects when the first promise rejects, and it does not say which one won.
  const value = await Promise.race(promises);
  return { index: 0, status: "fulfilled", value };
}

${JOBS}`,
  visibleTests: [
    {
      args: [
        [
          { turns: 3, value: "slow mirror" },
          { turns: 1, value: "fast mirror" },
        ],
      ],
      expected: { index: 1, status: "fulfilled", value: "fast mirror" },
    },
    {
      args: [
        [
          { turns: 3, value: "slow mirror" },
          { turns: 1, error: "fast mirror is down" },
        ],
      ],
      expected: { index: 1, status: "rejected", reason: "fast mirror is down" },
    },
  ],
  hiddenTests: [
    { args: [[]], expected: null, label: "no promises at all" },
    {
      args: [[{ turns: 2, value: 42 }]],
      expected: { index: 0, status: "fulfilled", value: 42 },
      label: "a single promise",
    },
    {
      args: [
        [
          { turns: 4, value: "a" },
          { turns: 2, value: "b" },
          { turns: 2, value: "c" },
          { turns: 6, error: "d failed" },
        ],
      ],
      expected: { index: 1, status: "fulfilled", value: "b" },
      label: "a tie goes to the earlier promise",
    },
    {
      args: [
        [
          { turns: 1, error: "first is broken" },
          { turns: 5, value: "late" },
        ],
      ],
      expected: { index: 0, status: "rejected", reason: "first is broken" },
      label: "a rejection at index 0",
    },
    {
      args: [
        [
          { turns: 6, error: "late failure" },
          { turns: 3, value: 0 },
        ],
      ],
      expected: { index: 1, status: "fulfilled", value: 0 },
      label: "a fulfilment with a falsy value beats a later failure",
    },
  ],
  solution: `function firstSettled(promises) {
  if (promises.length === 0) {
    return Promise.resolve(null);
  }
  const reports = promises.map((promise, index) =>
    promise.then(
      (value) => ({ index, status: "fulfilled", value }),
      (error) => ({ index, status: "rejected", reason: error.message }),
    ),
  );
  return Promise.race(reports);
}

${JOBS}`,
  explanation: `The trick is to change the promises **before** they race. \`map\` wraps each promise in a new one with \`.then(onFulfilled, onRejected)\`:

- if the original fulfils, the wrapper fulfils with a report that holds the value;
- if it rejects, the second callback catches the error and the wrapper **fulfils** with a report that holds the message.

Each callback is a closure, so it remembers its own \`index\` from \`map\`. Now every wrapper fulfils, and none can reject. \`Promise.race\` then takes the first report to arrive, and the race can no longer reject either.

Every wrapper adds the same small delay to its promise, so the order of settling is kept, and ties still go to the earlier position.

The empty array needs its own case: \`Promise.race([])\` stays pending for ever, because no promise will ever settle. Code that awaits it would wait for ever too.`,
  alternative: {
    code: `function firstSettled(promises) {
  return new Promise((resolve) => {
    if (promises.length === 0) {
      resolve(null);
    }
    promises.forEach((promise, index) => {
      promise.then(
        (value) => resolve({ index, status: "fulfilled", value }),
        (error) => resolve({ index, status: "rejected", reason: error.message }),
      );
    });
  });
}

${JOBS}`,
    note: "Build the race by hand: one new promise, and every input calls its resolve. Only the first call to resolve counts; later calls are ignored, which is exactly the rule of a race.",
  },
});
