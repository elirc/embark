import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// The tests call runCache. Leave everything below as it is.
// steps:  ["get", key]       ask once and wait for the answer
//         ["burst", key, n]  ask n times at the same moment and wait for every answer
//         ["advance", ms]    move the pretend clock forward
//         ["settle"]         let background work finish
// fetchValue(key) takes 10 turns of the microtask queue and answers "<key> v<n>",
// where n counts the fetches of that key. failing lists, per key, which fetches fail.
async function runCache(steps, maxAge, failing) {
  let time = 0;
  const fetches = [];
  const fetchValue = async (key) => {
    const n = fetches.filter((k) => k === key).length + 1;
    fetches.push(key);
    for (let turn = 0; turn < 10; turn++) {
      await null;
    }
    if (failing[key] !== undefined && failing[key].includes(n)) {
      throw new Error(\`\${key} fetch \${n} failed\`);
    }
    return \`\${key} v\${n}\`;
  };
  const get = makeSwrCache(fetchValue, maxAge, () => time);
  const ask = (key) => get(key).catch((error) => \`error: \${error.message}\`);
  const answers = [];
  for (const step of steps) {
    if (step[0] === "get") {
      answers.push(await ask(step[1]));
    } else if (step[0] === "burst") {
      const asks = [];
      for (let i = 0; i < step[2]; i++) {
        asks.push(ask(step[1]));
      }
      answers.push(await Promise.all(asks));
    } else if (step[0] === "advance") {
      time += step[1];
    } else if (step[0] === "settle") {
      for (let turn = 0; turn < 40; turn++) {
        await null;
      }
    }
  }
  return { answers, fetches };
}
`;

export default defineChallenge({
  id: "stale-while-revalidate",
  track: "async",
  title: "Serve stale, refresh in the background",
  difficulty: "hard",
  access: "pro",
  concepts: ["promises", "caching", "closures", "map-collection", "error-handling", "loading-states"],
  statement: `A news page wants two things that pull in opposite directions: answers **fast**, and answers **fresh**. A popular compromise is called **stale-while-revalidate**: when the saved copy is getting old, show it anyway, straight away, and fetch a new copy in the background for next time.

Write \`makeSwrCache(fetchValue, maxAge, now)\`. \`fetchValue(key)\` returns a promise of a value; \`now()\` returns the current time in ms. Return a function, \`get(key)\`, that returns a promise of a value:

1. **Nothing saved for \`key\`:** fetch it, save the value with the time \`now()\` when it arrives, and fulfil with it. If several \`get\`s for the key arrive while that fetch is running, they all share it: one fetch. If it fails, reject with its error and save nothing.
2. **Saved, and fresh** (\`now()\` minus its saved time is **less than** \`maxAge\`): fulfil with the saved value. No fetch.
3. **Saved, but stale** (the age is \`maxAge\` or more): fulfil with the saved value **straight away**, and start a background refresh, unless one is already running for that key. When the refresh succeeds, save its value and time. If it fails, keep the old value: a later stale \`get\` will try again.

The tests call \`runCache(steps, maxAge, failing)\`. It runs \`steps\` against your cache with a pretend clock and a pretend \`fetchValue\` that answers \`"<key> v<n>"\` on its \`n\`th fetch of that key (or fails, if \`failing[key]\` lists \`n\`). It returns every answer and every fetch. Leave it as it is.

\`\`\`js
runCache(
  [["get", "news"], ["advance", 5], ["get", "news"], ["advance", 10],
   ["get", "news"], ["settle"], ["get", "news"]],
  10,
  {},
);
// { answers: ["news v1", "news v1", "news v1", "news v2"], fetches: ["news", "news"] }
\`\`\`

The second answer is fresh (5 ms old). The third is stale (15 ms old): it still answers \`"news v1"\` at once, and starts the refresh that the last \`get\` sees.`,
  functionName: "runCache",
  starter: `function makeSwrCache(fetchValue, maxAge, now) {
  // 1. Keep two Maps: saved values (key -> { value, at }) and running
  //    fetches (key -> promise).
  // 2. A helper refresh(key) returns the running fetch for key, or starts one.
  //    When it succeeds, save the value with now(); when it settles either
  //    way, forget the running fetch.
  // 3. In get: nothing saved -> return refresh(key) and let the caller wait.
  //    Fresh -> return the saved value. Stale -> start refresh(key) without
  //    waiting for it (ignore its failure), and return the saved value.
  return (key) => fetchValue(key); // fetches every time
}

${DRIVER}`,
  visibleTests: [
    {
      args: [
        [
          ["get", "news"],
          ["advance", 5],
          ["get", "news"],
          ["advance", 10],
          ["get", "news"],
          ["settle"],
          ["get", "news"],
        ],
        10,
        {},
      ],
      expected: {
        answers: ["news v1", "news v1", "news v1", "news v2"],
        fetches: ["news", "news"],
      },
    },
    {
      args: [[["burst", "weather", 3]], 10, {}],
      expected: {
        answers: [["weather v1", "weather v1", "weather v1"]],
        fetches: ["weather"],
      },
    },
  ],
  hiddenTests: [
    {
      args: [
        [
          ["get", "k"],
          ["advance", 9],
          ["get", "k"],
          ["advance", 1],
          ["get", "k"],
          ["settle"],
        ],
        10,
        {},
      ],
      expected: { answers: ["k v1", "k v1", "k v1"], fetches: ["k", "k"] },
      label: "exactly maxAge old is stale; one less is fresh",
    },
    {
      args: [
        [
          ["get", "w"],
          ["advance", 20],
          ["burst", "w", 4],
          ["settle"],
          ["get", "w"],
        ],
        10,
        {},
      ],
      expected: {
        answers: ["w v1", ["w v1", "w v1", "w v1", "w v1"], "w v2"],
        fetches: ["w", "w"],
      },
      label: "many stale gets at once start only one refresh",
    },
    {
      args: [
        [
          ["get", "w"],
          ["advance", 20],
          ["get", "w"],
          ["settle"],
          ["get", "w"],
          ["settle"],
          ["get", "w"],
        ],
        10,
        { w: [2] },
      ],
      expected: { answers: ["w v1", "w v1", "w v1", "w v3"], fetches: ["w", "w", "w"] },
      label: "a failed refresh keeps the old value and tries again later",
    },
    {
      args: [[["get", "x"], ["get", "x"]], 10, { x: [1] }],
      expected: { answers: ["error: x fetch 1 failed", "x v2"], fetches: ["x", "x"] },
      label: "a failed first fetch rejects and saves nothing",
    },
    {
      args: [
        [
          ["get", "a"],
          ["get", "b"],
          ["advance", 15],
          ["get", "a"],
          ["settle"],
          ["get", "a"],
          ["get", "b"],
          ["settle"],
        ],
        10,
        {},
      ],
      expected: {
        answers: ["a v1", "b v1", "a v1", "a v2", "b v1"],
        fetches: ["a", "b", "a", "b"],
      },
      label: "each key has its own age and its own refresh",
    },
    {
      args: [
        [
          ["get", "n"],
          ["advance", 30],
          ["get", "n"],
          ["get", "n"],
          ["settle"],
          ["get", "n"],
        ],
        10,
        {},
      ],
      expected: { answers: ["n v1", "n v1", "n v1", "n v2"], fetches: ["n", "n"] },
      label: "a stale get while a refresh is running does not start another",
    },
    {
      args: [
        [
          ["get", "s"],
          ["advance", 100],
          ["get", "s"],
          ["settle"],
          ["advance", 5],
          ["get", "s"],
        ],
        10,
        {},
      ],
      expected: { answers: ["s v1", "s v1", "s v2"], fetches: ["s", "s"] },
      label: "a refreshed value gets a new saved time",
    },
  ],
  solution: `function makeSwrCache(fetchValue, maxAge, now) {
  const saved = new Map(); // key -> { value, at }
  const running = new Map(); // key -> promise of the value

  function refresh(key) {
    if (!running.has(key)) {
      const fetching = fetchValue(key).then((value) => {
        saved.set(key, { value, at: now() });
        return value;
      });
      const forget = () => {
        running.delete(key);
      };
      fetching.then(forget, forget);
      running.set(key, fetching);
    }
    return running.get(key);
  }

  return async (key) => {
    const entry = saved.get(key);
    if (entry === undefined) {
      return refresh(key);
    }
    if (now() - entry.at >= maxAge) {
      refresh(key).catch(() => {}); // in the background; a failure keeps the old value
    }
    return entry.value;
  };
}

${DRIVER}`,
  explanation: `Three decisions make this work.

**Cache the fetch, not just the value.** \`running\` maps a key to the promise of a fetch that is still going. \`refresh(key)\` reuses that promise if there is one, so a burst of first-time \`get\`s, or of stale ones, shares a single fetch. When the fetch settles, either way, \`forget\` removes it, so a later stale \`get\` can start a new one. \`fetching.then(forget, forget)\` runs \`forget\` on success and on failure.

**Wait only when you have nothing to show.** With nothing saved, \`get\` returns the fetch itself and the caller waits. With a stale value, \`get\` starts the refresh but does **not** await it: the old value goes back at once. Awaiting the refresh there is the classic mistake; the page would be exactly as slow as with no cache at all, and the third answer above would be \`"news v2"\`.

**Never let a background failure escape.** Nobody waits for a background refresh, so if it rejected with no handler, the browser would report an unhandled rejection. Here \`fetching.then(forget, forget)\` already listens for a failure, and \`.catch(() => {})\` says the same thing at the place that starts the refresh: a failure there is expected and ignored. The saved value is only replaced inside the success callback, so a failed refresh leaves the old value in place, as rule 3 asks.

The age check is \`>=\`: a value exactly \`maxAge\` old is stale. A refresh saves a new time as well as a new value; if it kept the old time, the value would be stale again at once and every later \`get\` would fetch. The time is read with \`now()\` when the value **arrives**, not when the fetch started, so a slow fetch does not come back already half stale.

Browsers and content delivery networks support this rule directly through the \`Cache-Control: stale-while-revalidate\` header, and many data-loading libraries for web apps are built around it.`,
  alternative: {
    code: `function makeSwrCache(fetchValue, maxAge, now) {
  const entries = new Map(); // key -> { value, at, hasValue, refreshing }

  const startFetch = (entry, key) => {
    entry.refreshing = fetchValue(key)
      .then((value) => {
        entry.value = value;
        entry.at = now();
        entry.hasValue = true;
        return value;
      })
      .finally(() => {
        entry.refreshing = null;
      });
    return entry.refreshing;
  };

  return (key) => {
    if (!entries.has(key)) {
      entries.set(key, { value: null, at: 0, hasValue: false, refreshing: null });
    }
    const entry = entries.get(key);
    if (!entry.hasValue) {
      return entry.refreshing !== null ? entry.refreshing : startFetch(entry, key);
    }
    if (now() - entry.at >= maxAge && entry.refreshing === null) {
      startFetch(entry, key).catch(() => {});
    }
    return Promise.resolve(entry.value);
  };
}

${DRIVER}`,
    note: "One record per key holds the value, its time and the fetch in progress, so every rule reads from one place. finally clears the running fetch whichever way it ends; the record's hasValue flag tells a first load apart from a refresh.",
  },
});
