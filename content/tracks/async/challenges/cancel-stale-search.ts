import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// Leave everything below as it is.
// The tests call typeInto. plan lists what the user types: each step's query,
// how many turns its search takes, and how many turns pass before the next step.
async function typeInto(plan) {
  const search = async (query, signal) => {
    const step = plan.find((s) => s.query === query);
    for (let turn = 0; turn < step.turns; turn++) {
      await null;
      if (signal !== undefined && signal.aborted) {
        const error = new Error(\`The search for \${query} was cancelled\`);
        error.name = "AbortError";
        throw error;
      }
    }
    if (step.fails) {
      throw new Error(\`Search for \${query} failed\`);
    }
    return \`results for \${query}\`;
  };

  const searchBox = makeSearchBox(search);
  const outcomes = [];
  let screen = "";
  const running = [];
  for (let i = 0; i < plan.length; i++) {
    running.push(
      searchBox(plan[i].query).then(
        (result) => {
          outcomes[i] = result === null ? "cancelled" : result;
          if (result !== null) {
            screen = result;
          }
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
  await Promise.all(running);
  return { outcomes, screen };
}
`;

export default defineChallenge({
  id: "cancel-stale-search",
  track: "async",
  title: "Cancel the stale search",
  difficulty: "hard",
  access: "pro",
  concepts: ["cancellation", "abort-controller", "async-await", "closures", "error-handling"],
  statement: `A search box sends a request on every key press: \`"c"\`, then \`"ca"\`, then \`"cat"\`. Answers can arrive in any order, so a slow answer for \`"c"\` could arrive **last** and replace the results for \`"cat"\`. The fix is to cancel the old request whenever a new one starts.

An \`AbortController\` cancels work: \`const controller = new AbortController()\` makes one, you pass \`controller.signal\` to the work, and \`controller.abort()\` cancels it. Work that was cancelled rejects with an error whose \`name\` is \`"AbortError"\`; \`fetch(url, { signal })\` works exactly like that.

Write \`makeSearchBox(search)\`. \`search(query, signal)\` returns a promise of the results. \`makeSearchBox\` returns a function, \`searchFor(query)\`, which returns a promise:

- Each call cancels the previous call's search, if there was one, then starts a new search with a new signal.
- If the search finishes, fulfil with its results.
- If it was cancelled, fulfil with \`null\`.
- If it failed for any other reason, reject with that error.

The tests call \`typeInto(plan)\`. It plays a user typing: each step calls your \`searchFor\` with a query, then waits \`gap\` turns of the microtask queue before the next step. Each search takes \`turns\` turns. It returns each step's \`outcomes\` and the \`screen\`: the last results shown. Leave it as it is.

\`\`\`js
typeInto([
  { query: "c", turns: 20, gap: 1 },
  { query: "ca", turns: 20, gap: 1 },
  { query: "cat", turns: 2, gap: 0 },
]);
// { outcomes: ["cancelled", "cancelled", "results for cat"], screen: "results for cat" }
\`\`\``,
  functionName: "typeInto",
  starter: `function makeSearchBox(search) {
  // Every search runs to the end, so a slow old answer can arrive last.
  return (query) => search(query);
}

${DRIVER}`,
  visibleTests: [
    {
      args: [
        [
          { query: "c", turns: 20, gap: 1 },
          { query: "ca", turns: 20, gap: 1 },
          { query: "cat", turns: 2, gap: 0 },
        ],
      ],
      expected: {
        outcomes: ["cancelled", "cancelled", "results for cat"],
        screen: "results for cat",
      },
    },
    {
      args: [
        [
          { query: "d", turns: 2, gap: 12 },
          { query: "do", turns: 2, gap: 12 },
          { query: "dog", turns: 2, gap: 0 },
        ],
      ],
      expected: {
        outcomes: ["results for d", "results for do", "results for dog"],
        screen: "results for dog",
      },
    },
  ],
  hiddenTests: [
    {
      args: [[{ query: "fox", turns: 3, gap: 0 }]],
      expected: { outcomes: ["results for fox"], screen: "results for fox" },
      label: "a single search",
    },
    {
      args: [
        [
          { query: "b", turns: 2, gap: 12 },
          { query: "be", turns: 25, gap: 2 },
          { query: "bee", turns: 3, gap: 0 },
        ],
      ],
      expected: {
        outcomes: ["results for b", "cancelled", "results for bee"],
        screen: "results for bee",
      },
      label: "only the search still running is cancelled",
    },
    {
      args: [
        [
          { query: "o", turns: 2, gap: 12 },
          { query: "ow", turns: 3, gap: 0, fails: true },
        ],
      ],
      expected: {
        outcomes: ["results for o", "error: Search for ow failed"],
        screen: "results for o",
      },
      label: "a failure is not a cancellation",
    },
    {
      args: [
        [
          { query: "h", turns: 30, gap: 2, fails: true },
          { query: "hi", turns: 3, gap: 0 },
        ],
      ],
      expected: { outcomes: ["cancelled", "results for hi"], screen: "results for hi" },
      label: "a search that would have failed is cancelled first",
    },
    {
      args: [
        [
          { query: "s", turns: 30, gap: 1 },
          { query: "su", turns: 30, gap: 1 },
          { query: "sun", turns: 30, gap: 1 },
          { query: "sung", turns: 1, gap: 0 },
        ],
      ],
      expected: {
        outcomes: ["cancelled", "cancelled", "cancelled", "results for sung"],
        screen: "results for sung",
      },
      label: "typing fast cancels every search but the last",
    },
  ],
  solution: `function makeSearchBox(search) {
  let current = null;
  return async (query) => {
    if (current !== null) {
      current.abort();
    }
    const controller = new AbortController();
    current = controller;
    try {
      return await search(query, controller.signal);
    } catch (error) {
      if (error.name === "AbortError") {
        return null;
      }
      throw error;
    }
  };
}

${DRIVER}`,
  explanation: `\`makeSearchBox\` keeps one variable in its closure, \`current\`: the controller of the latest search. Every \`searchFor\` call reads it and replaces it, so the calls share it without any global variable.

Each call does four things, in this order:

1. **Cancel the old search.** \`current.abort()\` marks its signal as aborted; that search notices and rejects with an \`AbortError\`. Aborting a search that has already finished does nothing, so there is no need to check.
2. **Start a new controller** and remember it in \`current\` before anything waits.
3. **Wait for the search** with \`await\`, inside \`try\`.
4. **Sort out the failure.** An \`AbortError\` is not a real problem: the user simply typed more. So the \`catch\` turns it into \`null\`, and the page ignores it. Any other error is real and is thrown again, so the caller can show an error message.

\`return await\` matters inside \`try\` here, just as in a retry loop: without \`await\`, the \`catch\` would never see the rejection.

The starter shows the bug that cancelling fixes. All three searches run to the end, and the slow search for \`"c"\` arrives last, so the screen ends up showing results for \`"c"\` while the box says \`"cat"\`.

In a real page, \`search\` would be \`(query, signal) => fetch(url, { signal })\`. Waiting a little before searching at all (**debouncing**) cuts the number of requests, and cancelling takes care of the ones that still overlap.`,
  alternative: {
    code: `function makeSearchBox(search) {
  let latest = null;
  return (query) => {
    if (latest !== null) {
      latest.abort();
    }
    const controller = new AbortController();
    latest = controller;
    return search(query, controller.signal).catch((error) => {
      if (controller.signal.aborted) {
        return null;
      }
      throw error;
    });
  };
}

${DRIVER}`,
    note: "The same idea as a promise chain. Instead of looking at the error's name, the catch asks the controller whether this search was the one that got cancelled, which also works for work that rejects with a different error when it is aborted.",
  },
});
