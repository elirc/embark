import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// Leave everything below as it is.
// A pretend job: it settles after \`turns\` turns of the microtask queue.
async function job(spec) {
  for (let turn = 0; turn < spec.turns; turn++) {
    await null;
  }
  if (spec.error !== undefined) {
    throw new Error(spec.error);
  }
  return spec.value;
}

// The tests call runBatch. It counts how many jobs run at once
// and records the order in which they finish.
async function runBatch(specs, limit) {
  let running = 0;
  let mostAtOnce = 0;
  const finished = [];
  const worker = async (spec) => {
    running++;
    mostAtOnce = Math.max(mostAtOnce, running);
    try {
      const value = await job(spec);
      running--;
      finished.push(spec.value);
      return value;
    } catch (error) {
      running--;
      throw error;
    }
  };
  try {
    const results = await mapLimit(specs, limit, worker);
    return { results, mostAtOnce, finished };
  } catch (error) {
    return { error: error.message, mostAtOnce };
  }
}
`;

const photos = [
  { turns: 30, value: "big.jpg" },
  { turns: 1, value: "a.jpg" },
  { turns: 1, value: "b.jpg" },
  { turns: 1, value: "c.jpg" },
];

export default defineChallenge({
  id: "map-limit",
  track: "async",
  title: "A few at a time",
  difficulty: "hard",
  access: "pro",
  concepts: ["async-await", "promises", "concurrency", "closures", "arrays"],
  statement: `Uploading 200 photos at once can overwhelm a server; uploading them one by one is slow. The usual answer is a **limit**: run a few at a time.

Write the async function \`mapLimit(items, limit, worker)\`. \`worker(item)\` returns a promise. \`mapLimit\` calls \`worker\` for every item and returns (a promise of) the array of results, **in the order of \`items\`**, with these rules:

- Never have more than \`limit\` workers running at the same time.
- Start the first \`limit\` items at once. Each time a worker finishes, start the next item that has not started yet, **straight away**: do not wait for the rest of a group.
- Start items in their array order.
- If a worker fails, \`mapLimit\` rejects with that error.

The tests call \`runBatch(specs, limit)\`. It passes pretend jobs to your \`mapLimit\` and reports the results, \`mostAtOnce\` (the most workers running at the same time) and \`finished\` (the order in which the jobs finished). Leave it as it is.

\`\`\`js
runBatch([
  { turns: 30, value: "big.jpg" },
  { turns: 1, value: "a.jpg" },
  { turns: 1, value: "b.jpg" },
  { turns: 1, value: "c.jpg" },
], 2);
// {
//   results: ["big.jpg", "a.jpg", "b.jpg", "c.jpg"],
//   mostAtOnce: 2,
//   finished: ["a.jpg", "b.jpg", "c.jpg", "big.jpg"],
// }
\`\`\`

Here the slow upload keeps one place busy while the other place handles the three small ones, one after another.`,
  functionName: "runBatch",
  starter: `async function mapLimit(items, limit, worker) {
  // This starts every worker at once and ignores the limit.
  return Promise.all(items.map((item) => worker(item)));
}

${DRIVER}`,
  visibleTests: [
    {
      args: [photos, 2],
      expected: {
        results: ["big.jpg", "a.jpg", "b.jpg", "c.jpg"],
        mostAtOnce: 2,
        finished: ["a.jpg", "b.jpg", "c.jpg", "big.jpg"],
      },
    },
    {
      args: [
        [
          { turns: 2, value: 1 },
          { turns: 2, value: 2 },
          { turns: 2, value: 3 },
        ],
        1,
      ],
      expected: { results: [1, 2, 3], mostAtOnce: 1, finished: [1, 2, 3] },
    },
  ],
  hiddenTests: [
    {
      args: [[], 3],
      expected: { results: [], mostAtOnce: 0, finished: [] },
      label: "no items at all",
    },
    {
      args: [
        [
          { turns: 3, value: "x" },
          { turns: 1, value: "y" },
        ],
        5,
      ],
      expected: { results: ["x", "y"], mostAtOnce: 2, finished: ["y", "x"] },
      label: "a limit bigger than the number of items",
    },
    {
      args: [
        [
          { turns: 40, value: "p" },
          { turns: 40, value: "q" },
          { turns: 1, value: "r" },
          { turns: 1, value: "s" },
          { turns: 1, value: "t" },
          { turns: 1, value: "u" },
        ],
        3,
      ],
      expected: {
        results: ["p", "q", "r", "s", "t", "u"],
        mostAtOnce: 3,
        finished: ["r", "s", "t", "u", "p", "q"],
      },
      label: "two slow jobs; the third place handles the rest",
    },
    {
      args: [
        [
          { turns: 1, value: "ok" },
          { turns: 2, error: "upload failed" },
          { turns: 1, value: "later" },
        ],
        2,
      ],
      expected: { error: "upload failed", mostAtOnce: 2 },
      label: "a failing worker",
    },
    {
      args: [
        [
          { turns: 4, value: 10 },
          { turns: 1, value: 20 },
          { turns: 15, value: 30 },
          { turns: 1, value: 40 },
          { turns: 1, value: 50 },
        ],
        2,
      ],
      expected: {
        results: [10, 20, 30, 40, 50],
        mostAtOnce: 2,
        finished: [20, 10, 40, 50, 30],
      },
      label: "results follow the items, not the finishing order",
    },
  ],
  solution: `async function mapLimit(items, limit, worker) {
  const results = [];
  let nextIndex = 0;

  // One lane works through items, one at a time, until none are left.
  async function lane() {
    while (nextIndex < items.length) {
      const index = nextIndex;
      nextIndex++;
      results[index] = await worker(items[index]);
    }
  }

  const lanes = [];
  for (let i = 0; i < Math.min(limit, items.length); i++) {
    lanes.push(lane());
  }
  await Promise.all(lanes);
  return results;
}

${DRIVER}`,
  explanation: `Think of \`limit\` checkout lanes in a shop and one queue of customers. Each lane serves a customer, and as soon as it is free it calls the next one from the front of the queue.

In the solution, each **lane** is an async function with a \`while\` loop. It takes the next index, waits for that item's worker, stores the result, and goes round again until no items are left. The lanes share \`nextIndex\` and \`results\` through closure.

- **No item is taken twice.** \`const index = nextIndex; nextIndex++;\` happens before the \`await\`, with no pause in between, and only one piece of JavaScript runs at a time. So two lanes can never read the same index.
- **Results stay in order** because each one is stored at its own \`index\`, whatever order the workers finish in.
- **The limit holds** because there are at most \`limit\` lanes, and a lane runs one worker at a time.
- **Nothing waits for a group.** A lane that finishes a small job takes the next item at once. A version that splits the items into groups of \`limit\` and runs \`Promise.all\` on each group passes the limit test but finishes later: \`finished\` would show the small jobs stuck behind the slow one.

\`Promise.all(lanes)\` waits until every lane is done, and rejects as soon as one lane's worker fails.

Real libraries also stop starting new items after a failure. You could add that with one more shared variable, such as \`let failed = false\`, checked in the \`while\` condition.`,
  alternative: {
    code: `function mapLimit(items, limit, worker) {
  return new Promise((resolve, reject) => {
    const results = [];
    let started = 0;
    let done = 0;
    if (items.length === 0) {
      resolve(results);
      return;
    }
    function startNext() {
      const index = started;
      started++;
      worker(items[index]).then((value) => {
        results[index] = value;
        done++;
        if (done === items.length) {
          resolve(results);
        } else if (started < items.length) {
          startNext();
        }
      }, reject);
    }
    for (let i = 0; i < Math.min(limit, items.length); i++) {
      startNext();
    }
  });
}

${DRIVER}`,
    note: "Without async functions: start limit workers, and let each finishing worker start the next item. Counting started and done items tells you when to start more and when everything is finished. reject is passed straight to then, so the first failure rejects the whole promise; later calls to resolve or reject are ignored.",
  },
});
