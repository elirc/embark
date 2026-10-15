import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// A pretend job: it settles after \`turns\` turns of the microtask queue.
// Leave everything below as it is.
async function job(spec) {
  for (let turn = 0; turn < spec.turns; turn++) {
    await null;
  }
  if (spec.error !== undefined) {
    throw new Error(spec.error);
  }
  return spec.value;
}

// The tests call probe. It starts a job, lets \`waitTurns\` turns pass,
// asks your stateOf, then waits for the job to see how it really ended.
async function probe(spec, waitTurns) {
  const promise = job(spec);
  for (let turn = 0; turn < waitTurns; turn++) {
    await null;
  }
  const state = await stateOf(promise);
  try {
    return { state, value: await promise };
  } catch (error) {
    return { state, error: error.message };
  }
}
`;

export default defineChallenge({
  id: "promise-state-probe",
  track: "async",
  title: "Is it settled yet?",
  difficulty: "medium",
  access: "pro",
  concepts: ["promises", "promise-state", "promise-race", "microtasks"],
  statement: `A promise is always in one of three **states**: \`"pending"\`, \`"fulfilled"\` or \`"rejected"\`. JavaScript has no method that tells you which, because code should normally just wait. But a debugging tool might want to peek without waiting.

Write the async function \`stateOf(promise)\` that returns (a promise of) the state of \`promise\` **right now**:

- It must answer quickly, within a turn or two of the microtask queue. If \`promise\` is still pending, do not wait for it.
- It must not change \`promise\` or how it ends.
- It never rejects, even when \`promise\` has rejected.

A hint: \`Promise.race\` reacts to whichever of its promises is ready first, and a promise that is **already** settled is ready sooner than one made a moment later. A plain value passed to \`Promise.race\` counts as an already-fulfilled promise.

The tests call \`probe(spec, waitTurns)\`. It starts a pretend job that settles after \`spec.turns\` turns, lets \`waitTurns\` turns pass, asks your \`stateOf\`, then waits for the job and reports how it ended. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`probe({ turns: 10, value: "photo" }, 1)\` | \`{ state: "pending", value: "photo" }\` |
| \`probe({ turns: 1, value: "photo" }, 10)\` | \`{ state: "fulfilled", value: "photo" }\` |
| \`probe({ turns: 1, error: "Disk full" }, 10)\` | \`{ state: "rejected", error: "Disk full" }\` |`,
  functionName: "probe",
  starter: `async function stateOf(promise) {
  // 1. Make a marker value that no promise could ever fulfil with, such as a new {}.
  // 2. Race the promise against the marker. A settled promise reacts first;
  //    a pending one loses to the marker.
  // 3. If the race gives the marker back, the promise is pending; any other
  //    value means fulfilled. If the race rejects, it was rejected.
  await promise; // This waits for the promise, so it can never say "pending".
  return "fulfilled";
}

${DRIVER}`,
  visibleTests: [
    { args: [{ turns: 10, value: "photo" }, 1], expected: { state: "pending", value: "photo" } },
    { args: [{ turns: 1, value: "photo" }, 10], expected: { state: "fulfilled", value: "photo" } },
    {
      args: [{ turns: 1, error: "Disk full" }, 10],
      expected: { state: "rejected", error: "Disk full" },
    },
  ],
  hiddenTests: [
    {
      args: [{ turns: 0, value: "ready" }, 0],
      expected: { state: "fulfilled", value: "ready" },
      label: "a promise that is already fulfilled when you ask",
    },
    {
      args: [{ turns: 0, error: "Refused" }, 0],
      expected: { state: "rejected", error: "Refused" },
      label: "a promise that is already rejected when you ask",
    },
    {
      args: [{ turns: 40, error: "Too slow" }, 2],
      expected: { state: "pending", error: "Too slow" },
      label: "pending now, rejected later: the probe must not wait",
    },
    {
      args: [{ turns: 1, value: 0 }, 10],
      expected: { state: "fulfilled", value: 0 },
      label: "fulfilled with a falsy value",
    },
    {
      args: [{ turns: 1, value: false }, 10],
      expected: { state: "fulfilled", value: false },
      label: "fulfilled with false",
    },
    {
      args: [{ turns: 25, value: "later" }, 0],
      expected: { state: "pending", value: "later" },
      label: "asked straight away about a slow job",
    },
  ],
  solution: `async function stateOf(promise) {
  const marker = {};
  try {
    const winner = await Promise.race([promise, marker]);
    return winner === marker ? "pending" : "fulfilled";
  } catch (error) {
    return "rejected";
  }
}

${DRIVER}`,
  explanation: `\`Promise.race([promise, marker])\` attaches a callback to each entry, in order. The marker is a plain value, so it counts as a promise that is already fulfilled, and its callback joins the microtask queue straight away.

- If \`promise\` has **already settled**, its callback was queued first, so it wins the race: the race gives back its value, or rejects with its error.
- If \`promise\` is still **pending**, nothing is queued for it yet, so the marker wins.

The marker is a fresh empty object. \`===\` compares objects by reference, so no value a job could fulfil with is ever equal to it. Comparing against a value such as \`undefined\` would be wrong, because a promise can fulfil with \`undefined\` too.

The order inside the array matters: \`Promise.race([marker, promise])\` would let the marker win every time. And the probe really does not change \`promise\`: attaching a callback to a promise only listens; the job still ends the way it was going to, which is what the \`value\` and \`error\` in each result show.

Use this for debugging and tests only. Code that makes decisions by peeking at a state usually has a race condition waiting to happen; awaiting the promise is almost always the better design.`,
  alternative: {
    code: `function stateOf(promise) {
  let state = "pending";
  promise.then(
    () => {
      state = "fulfilled";
    },
    () => {
      state = "rejected";
    },
  );
  return Promise.resolve().then(() => state);
}

${DRIVER}`,
    note: "Attach callbacks that record the state, then read it one microtask later. If the promise had already settled, its callback was queued first and has run by then; if not, state is still pending.",
  },
});
