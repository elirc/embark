import { defineChallenge } from "@/lib/content/define";

const HELPERS = `// Leave everything below as it is.
// A pretend clock: wait(turns) fulfils after that many turns of the microtask queue.
// In these tests, turns stand in for milliseconds.
async function wait(turns) {
  for (let turn = 0; turn < turns; turn++) {
    await null;
  }
}

// A pretend job that takes spec.turns turns, then fulfils with spec.value
// or rejects with spec.error.
async function job(spec) {
  await wait(spec.turns);
  if (spec.error !== undefined) {
    throw new Error(spec.error);
  }
  return spec.value;
}

// The tests call attempt.
async function attempt(spec, limit) {
  try {
    return { value: await withTimeout(job(spec), limit) };
  } catch (error) {
    return { error: error.message };
  }
}
`;

export default defineChallenge({
  id: "with-timeout",
  track: "async",
  title: "Give up after a while",
  difficulty: "medium",
  access: "pro",
  concepts: ["promises", "promise-race", "timeouts", "error-handling"],
  statement: `A request that never answers would leave a page spinning for ever. A **timeout** puts a limit on the wait. Write \`withTimeout(work, limit)\`:

- \`work\` is a promise.
- Return a promise that settles like \`work\` (same value, or same error) if \`work\` settles first.
- If \`limit\` runs out first, reject with \`new Error("Timed out after <limit>")\`, such as \`"Timed out after 5"\`.

Real code measures the limit with \`setTimeout\`. These tests use a pretend clock instead, so they are quick and always give the same result: the starter's \`wait(turns)\` returns a promise that fulfils after that many turns of the microtask queue. Use \`wait(limit)\` as your timer.

\`Promise.race(promises)\` settles the same way as whichever promise settles first.

The tests call \`attempt(spec, limit)\`. It runs a pretend job that takes \`spec.turns\` turns, passes it to your function and reports what came back. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`attempt({ turns: 2, value: "tides" }, 10)\` | \`{ value: "tides" }\` |
| \`attempt({ turns: 20, value: "tides" }, 5)\` | \`{ error: "Timed out after 5" }\` |`,
  functionName: "attempt",
  starter: `function withTimeout(work, limit) {
  // This waits for the work however long it takes.
  return work;
}

${HELPERS}`,
  visibleTests: [
    { args: [{ turns: 2, value: "tides" }, 10], expected: { value: "tides" } },
    { args: [{ turns: 20, value: "tides" }, 5], expected: { error: "Timed out after 5" } },
  ],
  hiddenTests: [
    {
      args: [{ turns: 1, error: "Server error" }, 10],
      expected: { error: "Server error" },
      label: "work that fails quickly keeps its own error",
    },
    {
      args: [{ turns: 30, error: "Server error" }, 8],
      expected: { error: "Timed out after 8" },
      label: "work that would fail late times out first",
    },
    {
      args: [{ turns: 0, value: 0 }, 6],
      expected: { value: 0 },
      label: "work that is already done",
    },
    {
      args: [{ turns: 12, value: [1, 2] }, 3],
      expected: { error: "Timed out after 3" },
      label: "a short limit",
    },
  ],
  solution: `function withTimeout(work, limit) {
  const timeout = wait(limit).then(() => {
    throw new Error(\`Timed out after \${limit}\`);
  });
  return Promise.race([work, timeout]);
}

${HELPERS}`,
  explanation: `A timeout is a race between two promises: the work, and a timer that **rejects**.

\`wait(limit).then(() => { throw ... })\` makes that timer: when the wait is over, the callback throws, so the promise it makes rejects with the timeout error. \`Promise.race([work, timeout])\` then settles like whichever comes first. If the work wins, its value or its own error goes through unchanged. If the timer wins, the timeout error does.

With a real clock, the timer looks like this:

\`\`\`js
function withTimeout(work, ms) {
  let timer;
  const timeout = new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(new Error(\`Timed out after \${ms}\`)), ms);
  });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
}
\`\`\`

\`.finally\` runs whichever way the race ends and clears the timer, so a finished request does not leave a timer waiting.

A timeout only stops the **waiting**. The work itself carries on in the background. To stop a real \`fetch\`, you also cancel it, with an \`AbortController\`.`,
  alternative: {
    code: `async function withTimeout(work, limit) {
  const timedOut = {}; // a marker: this object is equal only to itself
  const winner = await Promise.race([work, wait(limit).then(() => timedOut)]);
  if (winner === timedOut) {
    throw new Error(\`Timed out after \${limit}\`);
  }
  return winner;
}

${HELPERS}`,
    note: "Here the timer fulfils with a special marker instead of rejecting, and the async function checks which promise won. The marker is a fresh empty object, and === compares objects by reference, so no value a job could return is ever equal to it.",
  },
});
