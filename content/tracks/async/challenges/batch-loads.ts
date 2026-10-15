import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// A pretend database. Leave everything below as it is.
const ITEMS = { a: "Apple", b: "Bread", c: "Cheese", d: "Dates" };

// The tests call runRounds. Each round is a list of ids asked for at the same
// moment; each round starts when the one before it has settled.
async function runRounds(rounds) {
  const batches = [];
  const loadMany = async (ids) => {
    batches.push([...ids]);
    await null;
    if (ids.includes("boom")) {
      throw new Error("Database is down");
    }
    return ids.map((id) => (ITEMS[id] === undefined ? null : ITEMS[id]));
  };
  const load = makeBatchLoader(loadMany);
  const results = [];
  for (const round of rounds) {
    const settled = await Promise.allSettled(round.map((id) => load(id)));
    results.push(
      settled.map((s) => (s.status === "fulfilled" ? s.value : \`error: \${s.reason.message}\`)),
    );
  }
  return { results, batches };
}
`;

export default defineChallenge({
  id: "batch-loads",
  track: "async",
  title: "Batch the requests",
  difficulty: "hard",
  access: "pro",
  concepts: ["promises", "microtask-queue", "closures", "map-collection", "error-handling"],
  statement: `A page often asks for many items at once: every row of a list loads its own product. Sending one request per row is slow; the database would rather get **one** request with every id. A **batch loader** collects the requests made at the same moment and sends them together.

Write \`makeBatchLoader(loadMany)\`. \`loadMany(ids)\` returns a promise of an array with one entry per id, in the same order, where \`null\` means "no such item". \`makeBatchLoader\` returns a function, \`load(id)\`, that returns a promise of **one** item:

1. Every \`load\` call made while the current code is still running joins the same batch. Send the batch once that code has finished, from the microtask queue: \`queueMicrotask(callback)\` runs \`callback\` as soon as the current code is done.
2. A batch asks for each id **once**, in the order the ids were first asked for.
3. Each \`load\` fulfils with its item. If the item is \`null\`, it rejects with \`new Error("No item <id>")\`.
4. If \`loadMany\` rejects, every \`load\` in that batch rejects with that error.
5. Calls made after a batch was sent start a new batch. Nothing is remembered between batches.

The tests call \`runRounds(rounds)\`. In each round, every id is loaded at the same moment, and the next round waits until they have all settled. It returns each round's \`results\` (a value, or \`"error: <message>"\`) and the \`batches\` your loader sent. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`runRounds([["a", "b", "a"]])\` | \`{ results: [["Apple", "Bread", "Apple"]], batches: [["a", "b"]] }\` |
| \`runRounds([["a"], ["b", "c"]])\` | \`{ results: [["Apple"], ["Bread", "Cheese"]], batches: [["a"], ["b", "c"]] }\` |
| \`runRounds([["a", "zz"]])\` | \`{ results: [["Apple", "error: No item zz"]], batches: [["a", "zz"]] }\` |`,
  functionName: "runRounds",
  starter: `function makeBatchLoader(loadMany) {
  // 1. Keep the batch being collected: a Map from id to the list of
  //    callers waiting for it (each with its resolve and reject), or null.
  // 2. load(id) returns a new Promise. If no batch is being collected, start
  //    one and use queueMicrotask to send it once the current code is done.
  // 3. Add the caller to the batch under its id.
  // 4. Sending: take the batch (and set it back to null), call loadMany with
  //    its ids, then resolve or reject every waiting caller.
  return (id) => loadMany([id]).then((items) => items[0]); // one request per id
}

${DRIVER}`,
  visibleTests: [
    {
      args: [[["a", "b", "a"]]],
      expected: { results: [["Apple", "Bread", "Apple"]], batches: [["a", "b"]] },
    },
    {
      args: [[["a"], ["b", "c"]]],
      expected: {
        results: [["Apple"], ["Bread", "Cheese"]],
        batches: [["a"], ["b", "c"]],
      },
    },
    {
      args: [[["a", "zz"]]],
      expected: { results: [["Apple", "error: No item zz"]], batches: [["a", "zz"]] },
    },
  ],
  hiddenTests: [
    { args: [[[]]], expected: { results: [[]], batches: [] }, label: "a round with no ids" },
    {
      args: [[["c", "a", "c", "b", "a"]]],
      expected: {
        results: [["Cheese", "Apple", "Cheese", "Bread", "Apple"]],
        batches: [["c", "a", "b"]],
      },
      label: "ids are sent once, in the order first asked for",
    },
    {
      args: [[["a", "boom"], ["c"]]],
      expected: {
        results: [["error: Database is down", "error: Database is down"], ["Cheese"]],
        batches: [["a", "boom"], ["c"]],
      },
      label: "a failed batch fails every load in it, and the next batch still works",
    },
    {
      args: [[["x", "x", "d"]]],
      expected: {
        results: [["error: No item x", "error: No item x", "Dates"]],
        batches: [["x", "d"]],
      },
      label: "a missing item asked for twice",
    },
    {
      args: [[["a"], ["a"], ["a"]]],
      expected: {
        results: [["Apple"], ["Apple"], ["Apple"]],
        batches: [["a"], ["a"], ["a"]],
      },
      label: "nothing is remembered between batches",
    },
    {
      args: [[["d", "c", "b", "a"]]],
      expected: {
        results: [["Dates", "Cheese", "Bread", "Apple"]],
        batches: [["d", "c", "b", "a"]],
      },
      label: "every item in one batch",
    },
  ],
  solution: `function makeBatchLoader(loadMany) {
  let batch = null; // Map: id -> [{ resolve, reject }, ...]

  function send(waiting) {
    const ids = [...waiting.keys()];
    loadMany(ids).then(
      (items) => {
        ids.forEach((id, index) => {
          for (const caller of waiting.get(id)) {
            if (items[index] === null) {
              caller.reject(new Error(\`No item \${id}\`));
            } else {
              caller.resolve(items[index]);
            }
          }
        });
      },
      (error) => {
        for (const callers of waiting.values()) {
          for (const caller of callers) {
            caller.reject(error);
          }
        }
      },
    );
  }

  return (id) =>
    new Promise((resolve, reject) => {
      if (batch === null) {
        const waiting = new Map();
        batch = waiting;
        queueMicrotask(() => {
          batch = null;
          send(waiting);
        });
      }
      if (!batch.has(id)) {
        batch.set(id, []);
      }
      batch.get(id).push({ resolve, reject });
    });
}

${DRIVER}`,
  explanation: `The trick is **when** to send. A \`load\` call cannot know whether more calls are about to follow, but the event loop can tell you: code that is running now always finishes before any microtask runs. So the first \`load\` of a batch schedules the sending with \`queueMicrotask\`, and every \`load\` made before that microtask runs joins the same batch.

The batch is a \`Map\` from id to the callers waiting for it. A Map keeps keys in the order they were first added, and adding a caller to an existing key does not add the id again, so \`[...waiting.keys()]\` is exactly "each id once, in first-asked order".

Each caller gets its own promise. \`new Promise((resolve, reject) => ...)\` hands you its \`resolve\` and \`reject\`, and the solution stores them so it can settle the promise **later**, once the batch has come back. Then:

- the item at the same index as the id goes to every caller of that id, or a \`No item\` error if it is \`null\`;
- if \`loadMany\` rejects, the second callback of \`then\` rejects every caller in the batch.

Setting \`batch = null\` inside the microtask, before sending, is what starts a fresh batch for later calls. A version that sends straight away from \`load\` sends one id per batch; one that waits with \`setTimeout\` works too, but makes every page wait for a whole timer task.

Libraries such as DataLoader use exactly this pattern to turn many small database queries into one.`,
  alternative: {
    code: `function makeBatchLoader(loadMany) {
  let ids = null; // the ids of the batch being collected, or null
  let shared = null; // Map: id -> promise of its item
  let response = null; // promise of loadMany's answer for this batch

  return (id) => {
    if (ids === null) {
      const batchIds = [];
      ids = batchIds;
      shared = new Map();
      response = new Promise((resolve) => {
        queueMicrotask(() => {
          ids = null;
          resolve(loadMany(batchIds));
        });
      });
    }
    if (!shared.has(id)) {
      const index = ids.length;
      ids.push(id);
      shared.set(
        id,
        response.then((items) => {
          if (items[index] === null) {
            throw new Error(\`No item \${id}\`);
          }
          return items[index];
        }),
      );
    }
    return shared.get(id);
  };
}

${DRIVER}`,
    note: "Here each id gets one shared promise, built in advance from the batch's single response promise: it picks its own item by the index it had when it joined. Callers asking for the same id get the very same promise, and a failed loadMany rejects them all through the chain.",
  },
});
