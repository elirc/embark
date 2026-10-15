import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// The tests call useScores. Leave it as it is.
// Steps: a number adds that score; "read" reads stats; "scribble" reads stats
// and then changes the object it got back.
function useScores(steps) {
  const board = new ScoreBoard();
  const reads = [];
  for (const step of steps) {
    if (typeof step === "number") {
      board.add(step);
    } else {
      const stats = board.stats;
      reads.push({ ...stats });
      if (step === "scribble") {
        stats.count = 999;
        stats.best = -1;
      }
    }
  }
  return { reads, computed: board.timesComputed };
}
`;

export default defineChallenge({
  id: "cached-getter",
  track: "objects-and-classes",
  title: "Work it out once",
  difficulty: "medium",
  access: "pro",
  concepts: ["getters", "private-fields", "classes", "caching", "shallow-copy"],
  statement: `A scoreboard shows statistics that take a loop over every score to work out. The page reads them many times between changes, so the class should **cache** them: work them out once, and only again after the scores change.

Finish the \`ScoreBoard\` class:

- \`add(score)\` adds a number to the scores.
- \`stats\` is a getter that returns \`{ count, total, best, average }\`. With no scores, it is \`{ count: 0, total: 0, best: null, average: null }\`.
- \`timesComputed\` is a getter: how many times \`stats\` actually had to loop over the scores.

The rules for the cache:

1. Reading \`stats\` twice with no \`add\` in between computes only once.
2. Every \`add\` makes the cached stats out of date, so the next read computes again.
3. \`stats\` returns a **copy** each time. Code that changes the object it got back must not change what later reads see.

Keep the scores, the cache and the counter in private fields.

The starter includes \`useScores(steps)\`. A number adds a score, \`"read"\` reads the stats, and \`"scribble"\` reads them and then writes nonsense into the object it got. It returns every read and \`timesComputed\`. The tests call \`useScores\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`useScores([4, 8, "read", "read"])\` | \`{ reads: [{ count: 2, total: 12, best: 8, average: 6 }, { count: 2, total: 12, best: 8, average: 6 }], computed: 1 }\` |
| \`useScores(["read", 5, "read"])\` | \`{ reads: [{ count: 0, total: 0, best: null, average: null }, { count: 1, total: 5, best: 5, average: 5 }], computed: 2 }\` |`,
  functionName: "useScores",
  starter: `class ScoreBoard {
  #scores = [];
  #computed = 0;
  // 1. Add a private field for the cached stats, null when out of date.

  add(score) {
    this.#scores.push(score);
    // 2. The cache is now out of date.
  }

  get stats() {
    // 3. If there is a cached result, skip the loop.
    // 4. Otherwise loop, count the work in #computed and store the result.
    // 5. Hand out a copy, so callers cannot change the cache.
    this.#computed++;
    let total = 0;
    let best = null;
    for (const score of this.#scores) {
      total += score;
      best = best === null || score > best ? score : best;
    }
    const count = this.#scores.length;
    return { count, total, best, average: count === 0 ? null : total / count };
  }

  get timesComputed() {
    return this.#computed;
  }
}

${DRIVER}`,
  visibleTests: [
    {
      args: [[4, 8, "read", "read"]],
      expected: {
        reads: [
          { count: 2, total: 12, best: 8, average: 6 },
          { count: 2, total: 12, best: 8, average: 6 },
        ],
        computed: 1,
      },
    },
    {
      args: [["read", 5, "read"]],
      expected: {
        reads: [
          { count: 0, total: 0, best: null, average: null },
          { count: 1, total: 5, best: 5, average: 5 },
        ],
        computed: 2,
      },
    },
  ],
  hiddenTests: [
    { args: [[3, 1]], expected: { reads: [], computed: 0 }, label: "never read: never computed" },
    {
      args: [[10, "scribble", "read"]],
      expected: {
        reads: [
          { count: 1, total: 10, best: 10, average: 10 },
          { count: 1, total: 10, best: 10, average: 10 },
        ],
        computed: 1,
      },
      label: "changing a returned object does not change the cache",
    },
    {
      args: [[1, "read", 2, 3, "read", "read", 4, "read"]],
      expected: {
        reads: [
          { count: 1, total: 1, best: 1, average: 1 },
          { count: 3, total: 6, best: 3, average: 2 },
          { count: 3, total: 6, best: 3, average: 2 },
          { count: 4, total: 10, best: 4, average: 2.5 },
        ],
        computed: 3,
      },
      label: "several adds in a row need only one new computation",
    },
    {
      args: [[-5, -2, "read"]],
      expected: { reads: [{ count: 2, total: -7, best: -2, average: -3.5 }], computed: 1 },
      label: "negative scores",
    },
    {
      args: [[0, "read", 0, "read"]],
      expected: {
        reads: [
          { count: 1, total: 0, best: 0, average: 0 },
          { count: 2, total: 0, best: 0, average: 0 },
        ],
        computed: 2,
      },
      label: "adding a 0 still changes the stats",
    },
  ],
  solution: `class ScoreBoard {
  #scores = [];
  #computed = 0;
  #cache = null;

  add(score) {
    this.#scores.push(score);
    this.#cache = null;
  }

  get stats() {
    if (this.#cache === null) {
      this.#computed++;
      let total = 0;
      let best = null;
      for (const score of this.#scores) {
        total += score;
        if (best === null || score > best) {
          best = score;
        }
      }
      const count = this.#scores.length;
      this.#cache = { count, total, best, average: count === 0 ? null : total / count };
    }
    return { ...this.#cache };
  }

  get timesComputed() {
    return this.#computed;
  }
}

${DRIVER}`,
  explanation: `A cache needs an answer to two questions: **where** to keep the result, and **when** it stops being true.

- Where: a private field, \`#cache\`. \`null\` means "nothing worked out yet, or out of date".
- When: only \`add\` changes the scores, so \`add\` is the one place that sets \`#cache\` back to \`null\`. Reading never clears it. Clearing on every \`add\` is cheap; the work happens only at the next read, so ten adds in a row cost one computation.

Returning the cached object itself would be a quiet bug. Objects are passed by **reference**, so the caller would hold the very object the cache keeps, and the "scribble" step would change every later read. \`{ ...this.#cache }\` hands out a **shallow copy**. That is enough here because every value inside is a number or \`null\`; a cache holding arrays would need to copy those too, or freeze them.

Checking \`this.#cache === null\` instead of \`!this.#cache\` is a habit worth keeping: a cached value can be falsy (a total of \`0\`) and still be valid. And \`best\` starts at \`null\`, not \`0\`, so a board of negative scores reports its real best.`,
  alternative: {
    code: `class ScoreBoard {
  #scores = [];
  #computed = 0;
  #cache = null;
  #cachedCount = -1; // how many scores the cache was worked out for

  add(score) {
    this.#scores.push(score);
  }

  get stats() {
    if (this.#cachedCount !== this.#scores.length) {
      this.#computed++;
      const count = this.#scores.length;
      const total = this.#scores.reduce((sum, score) => sum + score, 0);
      this.#cache = Object.freeze({
        count,
        total,
        best: count === 0 ? null : Math.max(...this.#scores),
        average: count === 0 ? null : total / count,
      });
      this.#cachedCount = count;
    }
    return { ...this.#cache };
  }

  get timesComputed() {
    return this.#computed;
  }
}

${DRIVER}`,
    note: "Instead of clearing the cache in add, remember how many scores it was built from and compare on each read. That works here because scores are only ever added; with removing or editing, a version number that every change increases does the same job.",
  },
});
