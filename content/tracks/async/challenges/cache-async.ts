import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// The tests call useCache. Leave it as it is.
// rounds: arrays of keys. The keys in one round are asked for at the same time;
// each round starts when the one before it has settled.
// flaky: keys whose first load fails.
async function useCache(rounds, flaky) {
  const loads = [];
  const load = async (key) => {
    loads.push(key);
    const tries = loads.filter((k) => k === key).length;
    await null;
    if (flaky.includes(key) && tries === 1) {
      throw new Error(\`\${key} failed\`);
    }
    return key.toUpperCase();
  };
  const get = cacheAsync(load);
  const results = [];
  for (const round of rounds) {
    const settled = await Promise.allSettled(round.map((key) => get(key)));
    results.push(
      settled.map((s) => (s.status === "fulfilled" ? s.value : \`error: \${s.reason.message}\`)),
    );
  }
  return { results, loads };
}
`;

export default defineChallenge({
  id: "cache-async",
  track: "async",
  title: "Remember the promise",
  difficulty: "hard",
  access: "pro",
  concepts: ["promises", "caching", "closures", "map-collection", "error-handling"],
  statement: `A page often asks for the same data several times: two parts of the screen both want the weather for "oslo", at the same moment. Loading it twice wastes time and data. A **cache** remembers answers so each one is loaded once.

Write \`cacheAsync(load)\`. \`load(key)\` returns a promise. \`cacheAsync\` returns a new function, \`get(key)\`, that returns a promise of the same value, with these rules:

- The first \`get\` for a key calls \`load(key)\`.
- Any later \`get\` for that key does **not** call \`load\` again, even if the first load has not finished yet. It shares the same result.
- If a load fails, every \`get\` that was waiting for it rejects with that error, but the cache **forgets** the key: the next \`get\` for it calls \`load\` again.

The tests call \`useCache(rounds, flaky)\`. Its \`load\` returns the key in capitals, records every call in \`loads\`, and fails the first load of each key listed in \`flaky\`. The keys in a round are asked for at the same time, and each round waits for the one before. Leave it as it is.

\`\`\`js
useCache([["oslo", "oslo"], ["oslo", "lima"]], []);
// { results: [["OSLO", "OSLO"], ["OSLO", "LIMA"]], loads: ["oslo", "lima"] }

useCache([["rome", "rome"], ["rome"]], ["rome"]);
// {
//   results: [["error: rome failed", "error: rome failed"], ["ROME"]],
//   loads: ["rome", "rome"],
// }
\`\`\``,
  functionName: "useCache",
  starter: `function cacheAsync(load) {
  const saved = new Map();
  return async (key) => {
    // This remembers values, but only once they have arrived.
    if (saved.has(key)) {
      return saved.get(key);
    }
    const value = await load(key);
    saved.set(key, value);
    return value;
  };
}

${DRIVER}`,
  visibleTests: [
    {
      args: [
        [
          ["oslo", "oslo"],
          ["oslo", "lima"],
        ],
        [],
      ],
      expected: {
        results: [
          ["OSLO", "OSLO"],
          ["OSLO", "LIMA"],
        ],
        loads: ["oslo", "lima"],
      },
    },
    {
      args: [[["rome", "rome"], ["rome"]], ["rome"]],
      expected: {
        results: [["error: rome failed", "error: rome failed"], ["ROME"]],
        loads: ["rome", "rome"],
      },
    },
  ],
  hiddenTests: [
    {
      args: [[["a"], ["a"], ["a"]], []],
      expected: { results: [["A"], ["A"], ["A"]], loads: ["a"] },
      label: "one load serves later rounds",
    },
    {
      args: [[["x", "y", "x", "y", "x"]], []],
      expected: { results: [["X", "Y", "X", "Y", "X"]], loads: ["x", "y"] },
      label: "many requests at once share their loads",
    },
    {
      args: [[["k", "m"], ["k", "m"], ["k"]], ["k"]],
      expected: {
        results: [["error: k failed", "M"], ["K", "M"], ["K"]],
        loads: ["k", "m", "k"],
      },
      label: "a failure is forgotten, a success is kept",
    },
    {
      args: [[[], ["z"]], ["q"]],
      expected: { results: [[], ["Z"]], loads: ["z"] },
      label: "an empty round",
    },
    {
      args: [
        [
          ["Paris", "paris"],
          ["paris", "Paris"],
        ],
        [],
      ],
      expected: {
        results: [
          ["PARIS", "PARIS"],
          ["PARIS", "PARIS"],
        ],
        loads: ["Paris", "paris"],
      },
      label: "keys are compared exactly",
    },
  ],
  solution: `function cacheAsync(load) {
  const promises = new Map();
  return (key) => {
    if (!promises.has(key)) {
      const promise = load(key);
      promises.set(key, promise);
      promise.catch(() => {
        promises.delete(key);
      });
    }
    return promises.get(key);
  };
}

${DRIVER}`,
  explanation: `The starter caches **values**. A value only exists once its load has finished, so a second \`get\` that arrives while the first load is still running finds nothing and starts its own load. That is why \`loads\` shows \`"oslo"\` twice.

The solution caches the **promise** instead. A promise exists from the moment \`load\` is called, so the second \`get\` finds it straight away and returns the very same promise. Both callers wait for one load and both get its value. Once the promise is fulfilled, later callers get the value at once.

Failures need one more line. If a rejected promise stayed in the cache, the key would fail for ever. So the solution attaches a handler when it stores the promise: \`promise.catch(() => promises.delete(key))\` removes the entry as soon as the load fails. Callers that were already waiting still hold the rejected promise and see the error; the next \`get\` finds no entry and loads again.

Two smaller points:

- \`get\` is not an \`async\` function. An \`async\` function would wrap the result in a new promise each time. That would still work, but returning the stored promise itself makes the sharing plain to see.
- A \`Map\` accepts any key and has \`has\`, \`get\`, \`set\` and \`delete\`. The cache and the \`load\` function are kept in the closure, so nothing outside \`get\` can change them.

This pattern is sometimes called request **deduplication**, and it is the heart of most data-loading libraries.`,
  alternative: {
    code: `function cacheAsync(load) {
  const promises = new Map();
  return async (key) => {
    if (!promises.has(key)) {
      promises.set(key, load(key));
    }
    const promise = promises.get(key);
    try {
      return await promise;
    } catch (error) {
      if (promises.get(key) === promise) {
        promises.delete(key);
      }
      throw error;
    }
  };
}

${DRIVER}`,
    note: "Here every caller cleans up after a failure inside its own catch block. The check promises.get(key) === promise makes sure a caller only removes the failed promise, never a newer one that a later get has already stored.",
  },
});
