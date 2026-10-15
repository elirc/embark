import { defineChallenge } from "@/lib/content/define";

const JOBS = `// A pretend delivery: it settles after \`turns\` turns of the microtask queue,
// so a job with fewer turns arrives sooner. Leave everything below as it is.
async function job(spec) {
  for (let turn = 0; turn < spec.turns; turn++) {
    await null;
  }
  if (spec.error !== undefined) {
    throw new Error(spec.error);
  }
  return spec.value;
}

// The tests call arrivals.
function arrivals(specs) {
  return inArrivalOrder(specs.map((spec) => job(spec)));
}
`;

export default defineChallenge({
  id: "arrival-order",
  track: "async",
  title: "First come, first listed",
  difficulty: "easy",
  access: "pro",
  concepts: ["promises", "promise-then", "promise-all-settled", "arrays"],
  statement: `A delivery app shows parcels in the order they **arrive**, not the order they were sent. Write the async function \`inArrivalOrder(promises)\`:

- Wait until every promise has settled.
- Return the fulfilled values in the order the promises **fulfilled**.
- Leave out promises that rejected. \`inArrivalOrder\` itself never rejects.

\`Promise.all\` keeps the order of the array, which is the wrong order here. A \`.then\` callback, on the other hand, runs at the moment its promise fulfils.

The starter makes the promises with a pretend \`job(spec)\`: \`{ turns: 3, value: "lamp" }\` fulfils with \`"lamp"\` after 3 turns of the microtask queue, and \`{ turns: 1, error: "lost" }\` rejects. The tests call \`arrivals(specs)\`, which passes those promises to your function. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`arrivals([{ turns: 3, value: "lamp" }, { turns: 1, value: "mug" }])\` | \`["mug", "lamp"]\` |
| \`arrivals([{ turns: 2, value: "rug" }, { turns: 1, error: "lost" }, { turns: 4, value: "pot" }])\` | \`["rug", "pot"]\` |`,
  functionName: "arrivals",
  starter: `async function inArrivalOrder(promises) {
  const arrived = [];
  // 1. For each promise, attach a callback that pushes its value into
  //    arrived at the moment it fulfils.
  // 2. Make sure a rejection does not stop everything: it should be skipped.
  // 3. Wait until every promise has settled, then return arrived.
  return arrived;
}

${JOBS}`,
  visibleTests: [
    {
      args: [
        [
          { turns: 3, value: "lamp" },
          { turns: 1, value: "mug" },
        ],
      ],
      expected: ["mug", "lamp"],
    },
    {
      args: [
        [
          { turns: 2, value: "rug" },
          { turns: 1, error: "lost" },
          { turns: 4, value: "pot" },
        ],
      ],
      expected: ["rug", "pot"],
    },
  ],
  hiddenTests: [
    { args: [[]], expected: [], label: "no parcels at all" },
    {
      args: [
        [
          { turns: 6, value: "a" },
          { turns: 4, value: "b" },
          { turns: 2, value: "c" },
          { turns: 0, value: "d" },
        ],
      ],
      expected: ["d", "c", "b", "a"],
      label: "exactly the reverse of the array order",
    },
    {
      args: [
        [
          { turns: 1, error: "x" },
          { turns: 2, error: "y" },
        ],
      ],
      expected: [],
      label: "every parcel is lost",
    },
    {
      args: [
        [
          { turns: 3, value: "kite" },
          { turns: 3, value: "ball" },
        ],
      ],
      expected: ["kite", "ball"],
      label: "a tie keeps the array order",
    },
    {
      args: [
        [
          { turns: 5, value: 0 },
          { turns: 1, error: "torn" },
          { turns: 2, value: false },
        ],
      ],
      expected: [false, 0],
      label: "falsy values are still parcels",
    },
    {
      args: [
        [
          { turns: 8, value: "slow" },
          { turns: 1, error: "early failure" },
          { turns: 3, value: "quick" },
        ],
      ],
      expected: ["quick", "slow"],
      label: "an early failure does not stop the wait",
    },
  ],
  solution: `async function inArrivalOrder(promises) {
  const arrived = [];
  const watched = promises.map((promise) =>
    promise.then((value) => {
      arrived.push(value);
    }),
  );
  await Promise.allSettled(watched);
  return arrived;
}

${JOBS}`,
  explanation: `Two different orders are in play. **Array order** is where each promise sits in the list. **Arrival order** is when each one fulfils. \`Promise.all\` and \`Promise.allSettled\` always report in array order, so they cannot give you arrival order on their own.

A \`.then\` callback can, because it runs at the moment its promise fulfils. The solution attaches one to every promise. Each callback pushes its value into \`arrived\`, so the array fills up in arrival order.

\`.then\` returns a new promise, and the solution keeps those in \`watched\`. \`Promise.allSettled(watched)\` then waits until every one has settled. It never rejects, so a lost parcel cannot cut the wait short, and its value is never pushed because a \`.then\` callback only runs on fulfilment.

\`Promise.all(watched)\` would be a classic mistake here: it rejects at the first failure, so \`inArrivalOrder\` would reject too, before the slower parcels arrive.`,
  alternative: {
    code: `function inArrivalOrder(promises) {
  return new Promise((resolve) => {
    const arrived = [];
    let settled = 0;
    if (promises.length === 0) {
      resolve(arrived);
    }
    const done = () => {
      settled++;
      if (settled === promises.length) {
        resolve(arrived);
      }
    };
    for (const promise of promises) {
      promise.then((value) => {
        arrived.push(value);
        done();
      }, done);
    }
  });
}

${JOBS}`,
    note: "Count settled promises by hand instead of using allSettled. Both callbacks of then call done, so failures are counted but not listed, and the last promise to settle resolves the result.",
  },
});
