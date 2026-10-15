import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// The tests call saveAll. Leave everything below as it is.
// plan lists the saves in the order they are asked for. Each save takes \`turns\`
// turns of the microtask queue, may fail, and \`gap\` turns pass before the next
// save is asked for.
async function saveAll(plan) {
  const log = [];
  let running = 0;
  let mostAtOnce = 0;
  const save = async (doc) => {
    const step = plan.find((s) => s.doc === doc);
    running++;
    mostAtOnce = Math.max(mostAtOnce, running);
    log.push(\`start \${doc}\`);
    for (let turn = 0; turn < step.turns; turn++) {
      await null;
    }
    running--;
    log.push(\`end \${doc}\`);
    if (step.fails) {
      throw new Error(\`Could not save \${doc}\`);
    }
    return \`\${doc} saved\`;
  };

  const enqueue = makeSaveQueue(save);
  const outcomes = [];
  const waiting = [];
  for (let i = 0; i < plan.length; i++) {
    waiting.push(
      enqueue(plan[i].doc).then(
        (value) => {
          outcomes[i] = value;
        },
        (error) => {
          outcomes[i] = \`error: \${error.message}\`;
        },
      ),
    );
    for (let turn = 0; turn < plan[i].gap; turn++) {
      await null;
    }
  }
  await Promise.all(waiting);
  return { outcomes, log, mostAtOnce };
}
`;

export default defineChallenge({
  id: "save-queue",
  track: "async",
  title: "One save at a time",
  difficulty: "medium",
  access: "pro",
  concepts: ["promises", "promise-chain", "closures", "error-handling", "race-condition"],
  statement: `A notes app saves to a server every time you press save. If two saves of the same notes overlap, an older one can arrive last and overwrite newer work. So the app puts saves in a **queue**: each save starts only after the one before it has finished.

Write \`makeSaveQueue(save)\`. \`save(doc)\` returns a promise. \`makeSaveQueue\` returns a function, \`enqueue(doc)\`, that:

- returns a promise that settles like **this** save: it fulfils with the save's result or rejects with its error;
- starts the save only when every save asked for earlier has finished, so saves never overlap and run in the order they were asked for. If nothing is running, it starts straight away.

A failed save rejects only its own promise. The saves after it still run.

The tests call \`saveAll(plan)\`. It asks for one save per step, waiting \`gap\` turns between requests, and returns each save's outcome, a \`log\` of when saves started and ended, and \`mostAtOnce\`, the most saves that ran at the same time. Leave it as it is.

\`\`\`js
saveAll([
  { doc: "a", turns: 2, gap: 0 },
  { doc: "b", turns: 1, gap: 0, fails: true },
  { doc: "c", turns: 1, gap: 0 },
]);
// {
//   outcomes: ["a saved", "error: Could not save b", "c saved"],
//   log: ["start a", "end a", "start b", "end b", "start c", "end c"],
//   mostAtOnce: 1,
// }
\`\`\``,
  functionName: "saveAll",
  starter: `function makeSaveQueue(save) {
  // 1. Keep a promise, tail, for "everything asked for so far has finished".
  //    At first nothing is running: Promise.resolve().
  // 2. In enqueue, start this save only after tail: tail.then(() => save(doc)).
  //    Return that promise to the caller.
  // 3. Move tail on to this save, but make sure a failure does not stop the
  //    saves after it: the next save must wait for this one, not fail with it.
  return (doc) => save(doc); // starts every save at once
}

${DRIVER}`,
  visibleTests: [
    {
      args: [
        [
          { doc: "a", turns: 3, gap: 0 },
          { doc: "b", turns: 1, gap: 0 },
          { doc: "c", turns: 2, gap: 0 },
        ],
      ],
      expected: {
        outcomes: ["a saved", "b saved", "c saved"],
        log: ["start a", "end a", "start b", "end b", "start c", "end c"],
        mostAtOnce: 1,
      },
    },
    {
      args: [
        [
          { doc: "a", turns: 2, gap: 0 },
          { doc: "b", turns: 1, gap: 0, fails: true },
          { doc: "c", turns: 1, gap: 0 },
        ],
      ],
      expected: {
        outcomes: ["a saved", "error: Could not save b", "c saved"],
        log: ["start a", "end a", "start b", "end b", "start c", "end c"],
        mostAtOnce: 1,
      },
    },
  ],
  hiddenTests: [
    { args: [[]], expected: { outcomes: [], log: [], mostAtOnce: 0 }, label: "no saves at all" },
    {
      args: [[{ doc: "solo", turns: 2, gap: 0 }]],
      expected: { outcomes: ["solo saved"], log: ["start solo", "end solo"], mostAtOnce: 1 },
      label: "a single save",
    },
    {
      args: [
        [
          { doc: "x", turns: 1, gap: 0, fails: true },
          { doc: "y", turns: 1, gap: 0 },
          { doc: "z", turns: 1, gap: 0 },
        ],
      ],
      expected: {
        outcomes: ["error: Could not save x", "y saved", "z saved"],
        log: ["start x", "end x", "start y", "end y", "start z", "end z"],
        mostAtOnce: 1,
      },
      label: "the first save fails: the rest still run",
    },
    {
      args: [
        [
          { doc: "p", turns: 1, gap: 0, fails: true },
          { doc: "q", turns: 1, gap: 0, fails: true },
        ],
      ],
      expected: {
        outcomes: ["error: Could not save p", "error: Could not save q"],
        log: ["start p", "end p", "start q", "end q"],
        mostAtOnce: 1,
      },
      label: "every save fails, each with its own error",
    },
    {
      args: [
        [
          { doc: "one", turns: 1, gap: 10 },
          { doc: "two", turns: 6, gap: 2 },
          { doc: "three", turns: 1, gap: 0 },
        ],
      ],
      expected: {
        outcomes: ["one saved", "two saved", "three saved"],
        log: ["start one", "end one", "start two", "end two", "start three", "end three"],
        mostAtOnce: 1,
      },
      label: "a save asked for while the queue is idle, then one while it is busy",
    },
    {
      args: [
        [
          { doc: "slow", turns: 12, gap: 1 },
          { doc: "quick", turns: 1, gap: 1 },
          { doc: "broken", turns: 2, gap: 1, fails: true },
          { doc: "last", turns: 1, gap: 0 },
        ],
      ],
      expected: {
        outcomes: ["slow saved", "quick saved", "error: Could not save broken", "last saved"],
        log: [
          "start slow",
          "end slow",
          "start quick",
          "end quick",
          "start broken",
          "end broken",
          "start last",
          "end last",
        ],
        mostAtOnce: 1,
      },
      label: "a quick save waits behind a slow one",
    },
  ],
  solution: `function makeSaveQueue(save) {
  let tail = Promise.resolve();
  return (doc) => {
    const result = tail.then(() => save(doc));
    tail = result.catch(() => {});
    return result;
  };
}

${DRIVER}`,
  explanation: `The queue is one promise, \`tail\`, that stands for "every save asked for so far has finished". Each call to \`enqueue\`:

1. builds \`result = tail.then(() => save(doc))\`. The callback, and so the save, only runs once \`tail\` has settled, which means after the previous save;
2. moves \`tail\` along, so the next save waits for this one;
3. returns \`result\`, so the caller sees this save's own value or error.

The important line is \`tail = result.catch(() => {})\`. Without the \`.catch\`, a failed save would leave \`tail\` rejected. A \`.then\` callback never runs on a rejected promise, so every later save would be skipped and would reject with the **old** error: one failure would break the app until a reload. The \`.catch\` gives the queue a version of the promise that always fulfils, while the caller still gets the original \`result\` with its error.

Nothing in this code loops or counts. The chain of \`.then\` calls **is** the queue, and closures keep \`tail\` private to each queue.`,
  alternative: {
    code: `function makeSaveQueue(save) {
  const waiting = [];
  let busy = false;

  async function runNext() {
    if (busy || waiting.length === 0) {
      return;
    }
    busy = true;
    const job = waiting.shift();
    try {
      job.resolve(await save(job.doc));
    } catch (error) {
      job.reject(error);
    }
    busy = false;
    runNext();
  }

  return (doc) =>
    new Promise((resolve, reject) => {
      waiting.push({ doc, resolve, reject });
      runNext();
    });
}

${DRIVER}`,
    note: "The same queue spelled out with an array and a busy flag. Each request stores its doc with its promise's resolve and reject; runNext saves the front item when nothing is running and calls itself again when that save finishes.",
  },
});
