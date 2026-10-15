import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// The tests call pipelineReport. Leave everything below as it is.
// plan lists the steps, such as ["map", "double"], ["filter", "even"] or ["take", 2].
// Every function and every item pulled from the source is written to the log.
const FNS = {
  double: (n) => n * 2,
  square: (n) => n * n,
  inc: (n) => n + 1,
  even: (n) => n % 2 === 0,
  odd: (n) => n % 2 !== 0,
  big: (n) => n > 10,
};

function pipelineReport(numbers, plan) {
  const log = [];
  let pulled = 0;
  const source = {
    *[Symbol.iterator]() {
      for (const n of numbers) {
        pulled++;
        log.push(\`pull \${n}\`);
        yield n;
      }
    },
  };
  let lazy = Lazy.from(source);
  for (const [op, arg] of plan) {
    if (op === "take") {
      lazy = lazy.take(arg);
    } else {
      lazy = lazy[op]((x) => {
        log.push(\`\${arg} \${x}\`);
        return FNS[arg](x);
      });
    }
  }
  const idleUntilUsed = log.length === 0;
  const first = lazy.toArray();
  const firstLog = [...log];
  const firstPulled = pulled;
  const second = [...lazy];
  return { first, second, log: firstLog, pulled: firstPulled, idleUntilUsed };
}
`;

export default defineChallenge({
  id: "lazy-pipeline",
  track: "modern-javascript",
  title: "A lazy pipeline class",
  difficulty: "hard",
  access: "pro",
  concepts: ["generator", "iterable", "symbol", "lazy-evaluation", "method-chaining", "class"],
  statement: `\`numbers.map(...).filter(...).slice(0, 2)\` builds a whole new array at every step, even though you only want two items. A **lazy** pipeline does nothing until you ask for results, and then pushes items through every step **one at a time**, stopping as soon as it has enough.

Write the class \`Lazy\`:

| Member | Does |
| --- | --- |
| \`Lazy.from(iterable)\` | (static) wraps any iterable |
| \`map(fn)\`, \`filter(fn)\` | return a **new** \`Lazy\` with that step added |
| \`take(n)\` | returns a new \`Lazy\` that ends after \`n\` items (\`0\` or less gives none) |
| \`[Symbol.iterator]()\` | makes \`Lazy\` iterable, so \`for...of\` and spread work |
| \`toArray()\` | runs the pipeline and returns the results |

The rules:

1. Building a pipeline runs nothing: no item is pulled and no function is called until someone iterates.
2. Each item goes through every step before the next item is pulled from the source.
3. \`take(n)\` stops pulling as soon as it has handed out \`n\` items. It never pulls an extra one "to check".
4. A \`Lazy\` can be iterated again: each run starts fresh from the source.

The starter includes \`pipelineReport(numbers, plan)\`, which builds a pipeline from named steps (\`double\`, \`square\`, \`inc\`, \`even\`, \`odd\`, \`big\` for more than 10), logs every item pulled and every function call, runs it twice, and reports the first run's log. The tests call \`pipelineReport\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`pipelineReport([1, 2, 3], [["map", "double"]])\` | \`{ first: [2, 4, 6], second: [2, 4, 6], log: ["pull 1", "double 1", "pull 2", "double 2", "pull 3", "double 3"], pulled: 3, idleUntilUsed: true }\` |
| \`pipelineReport([1, 2, 3, 4], [["filter", "even"], ["take", 1]])\` | \`{ first: [2], second: [2], log: ["pull 1", "even 1", "pull 2", "even 2"], pulled: 2, idleUntilUsed: true }\` |`,
  functionName: "pipelineReport",
  starter: `class Lazy {
  // 1. Store a function that makes a fresh iterator each time it is called.
  //    Then [Symbol.iterator]() just calls it, and every run starts from the source.
  // 2. static from(iterable) stores () => iterable[Symbol.iterator]().
  // 3. map, filter and take return new Lazy objects whose function is a
  //    generator (function* () { ... }) looping over this pipeline.
  // 4. take: after yielding the nth item, return at once.
  // This version works on arrays, so every step runs over everything at once.
  constructor(items) {
    this.items = items;
  }

  static from(iterable) {
    return new Lazy([...iterable]);
  }

  map(fn) {
    return new Lazy(this.items.map(fn));
  }

  filter(fn) {
    return new Lazy(this.items.filter(fn));
  }

  take(n) {
    return new Lazy(this.items.slice(0, Math.max(n, 0)));
  }

  [Symbol.iterator]() {
    return this.items[Symbol.iterator]();
  }

  toArray() {
    return [...this.items];
  }
}

${DRIVER}`,
  visibleTests: [
    {
      args: [[1, 2, 3], [["map", "double"]]],
      expected: {
        first: [2, 4, 6],
        second: [2, 4, 6],
        log: ["pull 1", "double 1", "pull 2", "double 2", "pull 3", "double 3"],
        pulled: 3,
        idleUntilUsed: true,
      },
    },
    {
      args: [
        [1, 2, 3, 4],
        [
          ["filter", "even"],
          ["take", 1],
        ],
      ],
      expected: {
        first: [2],
        second: [2],
        log: ["pull 1", "even 1", "pull 2", "even 2"],
        pulled: 2,
        idleUntilUsed: true,
      },
    },
  ],
  hiddenTests: [
    {
      args: [
        [1, 2, 3, 4, 5, 6, 7],
        [
          ["map", "double"],
          ["filter", "big"],
          ["take", 1],
        ],
      ],
      expected: {
        first: [12],
        second: [12],
        log: [
          "pull 1", "double 1", "big 2",
          "pull 2", "double 2", "big 4",
          "pull 3", "double 3", "big 6",
          "pull 4", "double 4", "big 8",
          "pull 5", "double 5", "big 10",
          "pull 6", "double 6", "big 12",
        ],
        pulled: 6,
        idleUntilUsed: true,
      },
      label: "each item goes through every step before the next is pulled",
    },
    {
      args: [[5, 6, 7], [["take", 0]]],
      expected: { first: [], second: [], log: [], pulled: 0, idleUntilUsed: true },
      label: "take(0) pulls nothing",
    },
    {
      args: [
        [1, 2],
        [
          ["take", 5],
          ["map", "inc"],
        ],
      ],
      expected: {
        first: [2, 3],
        second: [2, 3],
        log: ["pull 1", "inc 1", "pull 2", "inc 2"],
        pulled: 2,
        idleUntilUsed: true,
      },
      label: "take more than there is",
    },
    {
      args: [[], [["map", "square"], ["filter", "odd"]]],
      expected: { first: [], second: [], log: [], pulled: 0, idleUntilUsed: true },
      label: "an empty source",
    },
    {
      args: [
        [3, 4, 5, 6],
        [
          ["take", 3],
          ["filter", "odd"],
          ["take", 1],
        ],
      ],
      expected: {
        first: [3],
        second: [3],
        log: ["pull 3", "odd 3"],
        pulled: 1,
        idleUntilUsed: true,
      },
      label: "two takes: the smaller one wins",
    },
    {
      args: [
        [1, 2, 3, 4],
        [
          ["map", "square"],
          ["map", "inc"],
          ["take", 2],
        ],
      ],
      expected: {
        first: [2, 5],
        second: [2, 5],
        log: ["pull 1", "square 1", "inc 1", "pull 2", "square 2", "inc 4"],
        pulled: 2,
        idleUntilUsed: true,
      },
      label: "two maps in a row",
    },
  ],
  solution: `class Lazy {
  #makeIterator;

  constructor(makeIterator) {
    this.#makeIterator = makeIterator;
  }

  static from(iterable) {
    return new Lazy(() => iterable[Symbol.iterator]());
  }

  [Symbol.iterator]() {
    return this.#makeIterator();
  }

  map(fn) {
    const source = this;
    return new Lazy(function* () {
      for (const item of source) {
        yield fn(item);
      }
    });
  }

  filter(fn) {
    const source = this;
    return new Lazy(function* () {
      for (const item of source) {
        if (fn(item)) {
          yield item;
        }
      }
    });
  }

  take(n) {
    const source = this;
    return new Lazy(function* () {
      if (n <= 0) {
        return;
      }
      let count = 0;
      for (const item of source) {
        yield item;
        count++;
        if (count === n) {
          return;
        }
      }
    });
  }

  toArray() {
    return [...this];
  }
}

${DRIVER}`,
  explanation: `Each \`Lazy\` holds one thing: a function that makes a **fresh iterator** over its results. Nothing is computed when the object is built, which is rule 1, and because \`[Symbol.iterator]()\` calls that function again for every loop, each run starts over from the source, which is rule 4. Storing a single generator object instead is the classic mistake: a generator can only be used once, so the second run comes back empty.

\`map\`, \`filter\` and \`take\` each return a new \`Lazy\` whose function is a **generator function**. Each one loops over the previous stage (\`source\`, the \`Lazy\` it was called on) with \`for...of\`. When someone asks the last stage for a value, it asks the stage before it, which asks the one before that, all the way to the source. One item travels the whole chain before the next is pulled, which is rule 2 and the reason the log interleaves.

\`take\` returns straight after yielding its \`n\`th item, without asking the stage before it for anything more: rule 3. Writing the check at the top of the loop instead (\`if (count === n) return;\` before \`yield\`) looks equivalent but pulls one extra item before noticing. Returning from inside \`for...of\` also tells the earlier stages they are no longer needed.

\`const source = this\` is needed because the \`function*\` is called later, as the **new** \`Lazy\`'s iterator maker, so its \`this\` would be the new object, not the stage before it. An ordinary variable keeps the right reference.

Modern browsers now offer the same lazy methods on their built-in iterators (\`values().map(...).take(2)\`), built on exactly this idea.`,
  alternative: {
    code: `class Lazy {
  constructor(source, steps = []) {
    this.source = source;
    this.steps = steps;
  }

  static from(iterable) {
    return new Lazy(iterable);
  }

  map(fn) {
    return new Lazy(this.source, [...this.steps, { kind: "map", fn }]);
  }

  filter(fn) {
    return new Lazy(this.source, [...this.steps, { kind: "filter", fn }]);
  }

  take(n) {
    return new Lazy(this.source, [...this.steps, { kind: "take", n }]);
  }

  *[Symbol.iterator]() {
    const counts = this.steps.map(() => 0);
    if (this.steps.some((step) => step.kind === "take" && step.n <= 0)) {
      return;
    }
    for (const item of this.source) {
      let value = item;
      let keep = true;
      let stop = false;
      for (let i = 0; i < this.steps.length && keep; i++) {
        const step = this.steps[i];
        if (step.kind === "map") {
          value = step.fn(value);
        } else if (step.kind === "filter") {
          keep = step.fn(value);
        } else {
          counts[i]++;
          if (counts[i] === step.n) {
            stop = true;
          }
        }
      }
      if (keep) {
        yield value;
      }
      if (stop) {
        return;
      }
    }
  }

  toArray() {
    return [...this];
  }
}

${DRIVER}`,
    note: "Instead of chaining generators, store the steps as data and run them all in one loop: each item walks the list of steps, a filter can drop it, and each take counts the items that reach it and ends the whole run when its count is met.",
  },
});
