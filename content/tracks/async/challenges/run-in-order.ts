import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// A pretend job: it settles after \`turns\` turns of the microtask queue,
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

// The tests call trace. It makes one task per spec and records when each starts and ends.
async function trace(specs) {
  const log = [];
  const tasks = specs.map((spec) => () => {
    log.push(\`start \${spec.name}\`);
    return job(spec).then((value) => {
      log.push(\`end \${spec.name}\`);
      return value;
    });
  });
  try {
    const results = await runInOrder(tasks);
    return { results, log };
  } catch (error) {
    return { error: error.message, log };
  }
}
`;

const three = [
  { name: "wash", turns: 3, value: "clean" },
  { name: "dry", turns: 1, value: "dry" },
  { name: "fold", turns: 2, value: "folded" },
];

export default defineChallenge({
  id: "run-in-order",
  track: "async",
  title: "One after another",
  difficulty: "medium",
  access: "pro",
  concepts: ["async-await", "promises", "loops", "error-handling"],
  statement: `Some jobs must not overlap: you dry the laundry after washing it, not at the same time. Write the async function \`runInOrder(tasks)\`.

\`tasks\` is an array of functions. Calling a task **starts** its job and returns a promise of its result. Start each task only after the one before it has finished, and return (a promise of) the array of results, in order.

If a task fails, do not start the tasks after it: \`runInOrder\` rejects with that task's error.

The starter includes \`trace(specs)\`, which builds the tasks, calls your function and returns the results (or the error message) with a \`log\` of when each job started and ended. The tests call \`trace\`. Leave it as it is.

\`\`\`js
trace([
  { name: "wash", turns: 3, value: "clean" },
  { name: "dry", turns: 1, value: "dry" },
  { name: "fold", turns: 2, value: "folded" },
]);
// {
//   results: ["clean", "dry", "folded"],
//   log: ["start wash", "end wash", "start dry", "end dry", "start fold", "end fold"],
// }
\`\`\`

A spec with \`error\` instead of \`value\` fails with that message.`,
  functionName: "trace",
  starter: `async function runInOrder(tasks) {
  // This starts every task at once.
  return Promise.all(tasks.map((task) => task()));
}

${DRIVER}`,
  visibleTests: [
    {
      args: [three],
      expected: {
        results: ["clean", "dry", "folded"],
        log: ["start wash", "end wash", "start dry", "end dry", "start fold", "end fold"],
      },
    },
    {
      args: [
        [
          { name: "boil", turns: 2, value: "hot water" },
          { name: "brew", turns: 1, error: "no tea left" },
          { name: "pour", turns: 1, value: "a cup" },
        ],
      ],
      expected: {
        error: "no tea left",
        log: ["start boil", "end boil", "start brew"],
      },
    },
  ],
  hiddenTests: [
    { args: [[]], expected: { results: [], log: [] }, label: "no tasks at all" },
    {
      args: [[{ name: "only", turns: 0, value: 7 }]],
      expected: { results: [7], log: ["start only", "end only"] },
      label: "one task",
    },
    {
      args: [
        [
          { name: "first", turns: 1, error: "broken" },
          { name: "second", turns: 1, value: "never" },
        ],
      ],
      expected: { error: "broken", log: ["start first"] },
      label: "the first task fails: nothing else starts",
    },
    {
      args: [
        [
          { name: "a", turns: 5, value: 1 },
          { name: "b", turns: 0, value: 2 },
          { name: "c", turns: 3, value: 3 },
          { name: "d", turns: 1, value: 4 },
        ],
      ],
      expected: {
        results: [1, 2, 3, 4],
        log: ["start a", "end a", "start b", "end b", "start c", "end c", "start d", "end d"],
      },
      label: "a quick task still waits for the slow one before it",
    },
  ],
  solution: `async function runInOrder(tasks) {
  const results = [];
  for (const task of tasks) {
    results.push(await task());
  }
  return results;
}

${DRIVER}`,
  explanation: `This is the one place where \`await\` inside a loop is exactly right. Each pass of the \`for...of\` loop calls a task and waits for it before the loop moves on, so the next task cannot start early.

The order of the words matters: \`task()\` starts the job, \`await\` waits for it, \`results.push(...)\` stores the value. A task that was never called has not started. That is why the tasks are **functions** and not promises: a promise means the job is already running.

Failure needs no extra code. When a task's promise rejects, \`await\` throws, the loop stops, and an \`async\` function that throws returns a rejected promise. The tasks after it are never called.

The starter, \`Promise.all(tasks.map((task) => task()))\`, calls every task straight away, so all jobs overlap: the log starts with every \`start\`. Use that when the jobs are independent; it is much faster. Use a loop like this one when each job needs the one before it.`,
  alternative: {
    code: `function runInOrder(tasks) {
  return tasks.reduce(
    (chain, task) => chain.then((results) => task().then((value) => [...results, value])),
    Promise.resolve([]),
  );
}

${DRIVER}`,
    note: "The same order without await: reduce builds one long promise chain. Each link waits for the results so far, only then calls the next task, and adds its value to a new array. A rejection skips every later then callback, so the remaining tasks are never called.",
  },
});
