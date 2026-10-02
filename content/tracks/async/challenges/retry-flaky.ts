import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// The tests call tryFlaky. Leave it as it is.
// schedule says how each call of the task goes: "fail" or "ok".
async function tryFlaky(schedule, attempts) {
  let calls = 0;
  const task = async () => {
    const outcome = schedule[calls];
    calls++;
    await null;
    if (outcome === "ok") {
      return \`worked on try \${calls}\`;
    }
    throw new Error(\`try \${calls} failed\`);
  };
  try {
    const value = await retry(task, attempts);
    return { value, calls };
  } catch (error) {
    return { error: error.message, calls };
  }
}
`;

export default defineChallenge({
  id: "retry-flaky",
  track: "async",
  title: "Try again",
  difficulty: "medium",
  access: "pro",
  concepts: ["async-await", "error-handling", "retries", "loops"],
  statement: `Networks fail now and then, and often the same request works a moment later. Write the async function \`retry(task, attempts)\`:

- \`task\` is a function that returns a promise. Each call is one try.
- Call \`task\` until it fulfils, at most \`attempts\` times (\`attempts\` is at least 1).
- As soon as a try works, return its value and stop trying.
- If every try fails, reject with the error of the **last** try.

The starter includes \`tryFlaky(schedule, attempts)\`. It makes a task that follows a schedule, such as \`["fail", "ok"]\`: the first call fails with \`"try 1 failed"\`, the second fulfils with \`"worked on try 2"\`. It returns what your \`retry\` gave back (or its error message) and \`calls\`, how many times the task was called. The tests call \`tryFlaky\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`tryFlaky(["ok"], 3)\` | \`{ value: "worked on try 1", calls: 1 }\` |
| \`tryFlaky(["fail", "ok"], 3)\` | \`{ value: "worked on try 2", calls: 2 }\` |
| \`tryFlaky(["fail", "fail"], 2)\` | \`{ error: "try 2 failed", calls: 2 }\` |`,
  functionName: "tryFlaky",
  starter: `async function retry(task, attempts) {
  for (let i = 0; i < attempts; i++) {
    try {
      return task();
    } catch (error) {
      // try again
    }
  }
}

${DRIVER}`,
  visibleTests: [
    { args: [["ok"], 3], expected: { value: "worked on try 1", calls: 1 } },
    { args: [["fail", "ok"], 3], expected: { value: "worked on try 2", calls: 2 } },
    { args: [["fail", "fail"], 2], expected: { error: "try 2 failed", calls: 2 } },
  ],
  hiddenTests: [
    {
      args: [["fail", "fail", "fail", "ok"], 4],
      expected: { value: "worked on try 4", calls: 4 },
      label: "works on the very last try",
    },
    {
      args: [["fail", "fail", "fail", "ok"], 3],
      expected: { error: "try 3 failed", calls: 3 },
      label: "gives up before the try that would have worked",
    },
    {
      args: [["fail"], 1],
      expected: { error: "try 1 failed", calls: 1 },
      label: "a single attempt",
    },
    {
      args: [["fail", "ok", "ok", "ok"], 5],
      expected: { value: "worked on try 2", calls: 2 },
      label: "stops trying after the first success",
    },
  ],
  solution: `async function retry(task, attempts) {
  let lastError;
  for (let i = 0; i < attempts; i++) {
    try {
      return await task();
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

${DRIVER}`,
  explanation: `The starter looks right, but one word is missing: \`return task()\` hands back the promise **without waiting** for it. The \`try\` block finishes at once, so when the promise rejects later, the \`catch\` is no longer listening, and the rejection goes straight to the caller. It never retries.

\`return await task()\` waits inside the \`try\` block. If the promise rejects, \`await\` throws **there**, the \`catch\` runs, and the loop goes round again. This is the one place where \`return await\` is not the same as \`return\`: inside \`try\`.

The rest is bookkeeping:

- \`lastError\` remembers the error of the latest failed try.
- A success returns from the function, which also ends the loop, so no extra calls happen.
- After the last failed try, \`throw lastError\` rejects the promise that \`retry\` returns, so the caller can decide what to do.

Real code usually waits a little between tries, and longer each time (for example 200 ms, then 400, then 800). This is called **backoff**, and it gives a busy server room to recover. You would add \`await wait(delay)\` in the \`catch\` block, with \`wait\` built on \`setTimeout\`.`,
  alternative: {
    code: `function retry(task, attempts) {
  return task().catch((error) => {
    if (attempts <= 1) {
      throw error;
    }
    return retry(task, attempts - 1);
  });
}

${DRIVER}`,
    note: "A recursive version with .catch: when a try fails and attempts are left, the catch callback returns a new retry with one attempt fewer, and the chain follows it. Throwing inside catch passes the last error on as a rejection.",
  },
});
