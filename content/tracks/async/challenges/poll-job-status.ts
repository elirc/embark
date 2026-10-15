import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// The tests call watchJob. Leave everything below as it is.
// script lists what the server answers on each check, in order; the last answer repeats.
// "queued" and "running" mean not finished yet, "done:<result>" and "failed:<reason>"
// are final, and "offline" means the check itself fails.
async function watchJob(script, interval, maxChecks) {
  let checks = 0;
  let waited = 0;
  const getStatus = async () => {
    const answer = script[Math.min(checks, script.length - 1)];
    checks++;
    await null;
    if (answer === "offline") {
      throw new Error("Server unreachable");
    }
    const [state, detail] = answer.split(":");
    if (state === "done") {
      return { state, result: detail };
    }
    if (state === "failed") {
      return { state, reason: detail };
    }
    return { state };
  };
  // A pretend timer: waits that many turns of the microtask queue and counts them.
  const wait = async (turns) => {
    waited += turns;
    for (let turn = 0; turn < turns; turn++) {
      await null;
    }
  };
  try {
    const result = await pollUntilDone(getStatus, wait, interval, maxChecks);
    return { result, checks, waited };
  } catch (error) {
    return { error: error.message, checks, waited };
  }
}
`;

export default defineChallenge({
  id: "poll-job-status",
  track: "async",
  title: "Check until the job is done",
  difficulty: "medium",
  access: "pro",
  concepts: ["async-await", "loops", "timers", "error-handling", "loading-states"],
  statement: `A print shop turns your photos into a book on its server. Making the book takes a while, so the page asks the server for the job's status every few seconds until it is finished. Asking again and again like this is called **polling**.

Write the async function \`pollUntilDone(getStatus, wait, interval, maxChecks)\`:

- \`getStatus()\` returns a promise of the job's status: \`{ state: "queued" }\`, \`{ state: "running" }\`, \`{ state: "done", result }\` or \`{ state: "failed", reason }\`. Each call is one **check**. A check can also reject, when the server cannot be reached.
- \`wait(ms)\` returns a promise that fulfils after \`ms\` milliseconds. Use it as your timer.

The rules:

1. Check straight away: do not wait before the first check.
2. \`"done"\`: return its \`result\`.
3. \`"failed"\`: reject with \`new Error("Job failed: <reason>")\`. Do not check again.
4. Anything else, including a check that rejects: if you have made fewer than \`maxChecks\` checks, \`await wait(interval)\` and check again. Otherwise reject with \`new Error("Gave up after <maxChecks> checks")\`. Never wait after the last check.

The tests call \`watchJob(script, interval, maxChecks)\`. It plays a server that answers from \`script\` and reports your result (or error message), how many \`checks\` you made and how long you \`waited\` in total. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`watchJob(["queued", "running", "done:book.pdf"], 5, 10)\` | \`{ result: "book.pdf", checks: 3, waited: 10 }\` |
| \`watchJob(["running"], 2, 3)\` | \`{ error: "Gave up after 3 checks", checks: 3, waited: 4 }\` |
| \`watchJob(["queued", "failed:out of paper"], 4, 10)\` | \`{ error: "Job failed: out of paper", checks: 2, waited: 4 }\` |`,
  functionName: "watchJob",
  starter: `async function pollUntilDone(getStatus, wait, interval, maxChecks) {
  // 1. Loop for at most maxChecks checks.
  // 2. In each pass, call getStatus inside try/catch: a failed check is
  //    treated like "not finished yet".
  // 3. "done" returns the result; "failed" throws Job failed: <reason>.
  // 4. Before the next check, await wait(interval), but not after the last one.
  // 5. After the loop, throw Gave up after <maxChecks> checks.
}

${DRIVER}`,
  visibleTests: [
    {
      args: [["queued", "running", "done:book.pdf"], 5, 10],
      expected: { result: "book.pdf", checks: 3, waited: 10 },
    },
    {
      args: [["running"], 2, 3],
      expected: { error: "Gave up after 3 checks", checks: 3, waited: 4 },
    },
    {
      args: [["queued", "failed:out of paper"], 4, 10],
      expected: { error: "Job failed: out of paper", checks: 2, waited: 4 },
    },
  ],
  hiddenTests: [
    {
      args: [["done:cards.zip"], 7, 5],
      expected: { result: "cards.zip", checks: 1, waited: 0 },
      label: "done on the first check: no waiting at all",
    },
    {
      args: [["offline", "running", "done:ok"], 3, 5],
      expected: { result: "ok", checks: 3, waited: 6 },
      label: "a check that fails is tried again",
    },
    {
      args: [["running"], 9, 1],
      expected: { error: "Gave up after 1 checks", checks: 1, waited: 0 },
      label: "a single check allowed",
    },
    {
      args: [["queued", "running", "done:late"], 1, 2],
      expected: { error: "Gave up after 2 checks", checks: 2, waited: 1 },
      label: "gives up one check before it would have finished",
    },
    {
      args: [["queued", "queued", "done:just in time"], 2, 3],
      expected: { result: "just in time", checks: 3, waited: 4 },
      label: "finishes on the very last check allowed",
    },
    {
      args: [["offline"], 1, 4],
      expected: { error: "Gave up after 4 checks", checks: 4, waited: 3 },
      label: "the server is never reachable",
    },
    {
      args: [["failed:no photos", "done:never"], 5, 10],
      expected: { error: "Job failed: no photos", checks: 1, waited: 0 },
      label: "a failure on the first check stops at once",
    },
  ],
  solution: `async function pollUntilDone(getStatus, wait, interval, maxChecks) {
  for (let check = 1; check <= maxChecks; check++) {
    let status = null;
    try {
      status = await getStatus();
    } catch (error) {
      status = null; // the server could not be reached: treat it as not finished
    }
    if (status !== null && status.state === "done") {
      return status.result;
    }
    if (status !== null && status.state === "failed") {
      throw new Error(\`Job failed: \${status.reason}\`);
    }
    if (check < maxChecks) {
      await wait(interval);
    }
  }
  throw new Error(\`Gave up after \${maxChecks} checks\`);
}

${DRIVER}`,
  explanation: `Polling is a loop with three ways out: the job finished, the job failed, or you ran out of checks.

- A \`for\` loop counts the checks, so the limit cannot be forgotten.
- Only the \`await getStatus()\` sits inside \`try\`. A network failure is caught and turned into "no answer this time". If the \`try\` also wrapped the \`throw\` for a failed job, the \`catch\` would swallow that error too and the loop would carry on polling a job that has already failed.
- \`"done"\` returns from the function, which also ends the loop.
- The wait comes **after** a check, and only when another check will follow (\`check < maxChecks\`). Waiting first makes every page slower for nothing; waiting after the last check makes the user wait for an error that was already certain.

The \`waited\` totals in the tests catch both of those: with \`n\` checks, the right answer always waits \`(n - 1) * interval\`.

In a real page \`wait\` is built on \`setTimeout\`: \`const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));\`. Many servers also ask clients to poll less often as time goes on, the same idea as backoff for retries.`,
  alternative: {
    code: `async function pollUntilDone(getStatus, wait, interval, maxChecks) {
  let checks = 0;
  while (true) {
    const status = await getStatus().catch(() => ({ state: "unknown" }));
    checks++;
    if (status.state === "done") {
      return status.result;
    }
    if (status.state === "failed") {
      throw new Error(\`Job failed: \${status.reason}\`);
    }
    if (checks === maxChecks) {
      throw new Error(\`Gave up after \${maxChecks} checks\`);
    }
    await wait(interval);
  }
}

${DRIVER}`,
    note: "A while (true) loop with every exit spelled out. The .catch on the check turns a network failure into a pretend status, so the rest of the loop handles one shape of value, and the limit is tested before waiting.",
  },
});
