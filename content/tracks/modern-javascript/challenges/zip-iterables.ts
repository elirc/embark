import { defineChallenge } from "@/lib/content/define";

const DRIVER = `
// The tests call zipReport. Leave it as it is.
function zipReport(lists, limit) {
  const log = lists.map(() => "open");
  const sources = lists.map((list, i) => {
    let index = 0;
    return {
      [Symbol.iterator]() {
        return this;
      },
      next() {
        if (index < list.length) {
          index += 1;
          return { value: list[index - 1], done: false };
        }
        log[i] = "finished";
        return { value: undefined, done: true };
      },
      return() {
        log[i] = "closed";
        return { value: undefined, done: true };
      },
    };
  });
  const rows = [];
  for (const row of zip(...sources)) {
    if (rows.length === limit) {
      break;
    }
    rows.push(row);
  }
  return { rows, log };
}
`;

export default defineChallenge({
  id: "zip-iterables",
  track: "modern-javascript",
  title: "Zip that cleans up",
  difficulty: "hard",
  access: "pro",
  concepts: ["generators", "iterators", "iterator-return", "try-finally", "rest-parameters"],
  statement: `Write a generator function \`zip(...iterables)\` that walks several iterables side by side. Each value it yields is an array with the next value from every iterable, in order. It stops as soon as **any** iterable runs out.

\`\`\`js
[...zip([1, 2, 3], ["a", "b"])]; // [[1, "a"], [2, "b"]]
\`\`\`

Iterables can be endless, or hold something open (a file, a connection) until they are told they are no longer needed. The iterator protocol has a way to say that: an iterator may have a \`return()\` method, and calling it means "I am done with you". \`for...of\` calls it for you when a loop ends early with \`break\` or \`return\`. Code that drives iterators by hand with \`next()\` must call it itself.

So \`zip\` must also be tidy:

1. Get an iterator from each iterable with \`[Symbol.iterator]()\`.
2. For each row, call \`next()\` on the iterators **in order**. When one of them reports \`done\`, stop at once: do not call \`next()\` on the ones after it.
3. When \`zip\` stops, call \`return()\` on **every other** iterator (all except the one that ran out), if it has that method.
4. If the code using \`zip\` stops early (a \`break\` in its loop), JavaScript calls \`return()\` on **your** generator. Then close every iterator. A \`try\`/\`finally\` around your loop runs its \`finally\` block in all these cases.
5. With no iterables at all, \`zip\` yields nothing.

The starter includes \`zipReport(lists, limit)\`. It wraps each list in an iterator that writes to a \`log\`: \`"finished"\` when it runs out, \`"closed"\` when its \`return()\` is called, \`"open"\` otherwise. It collects the rows (stopping with \`break\` after \`limit\` rows, if \`limit\` is given) and returns \`{ rows, log }\`. The tests call \`zipReport\`. Leave it as it is.

\`\`\`js
zipReport([[1, 2, 3], ["a", "b"]]);
// { rows: [[1, "a"], [2, "b"]], log: ["closed", "finished"] }

zipReport([[1, 2, 3], [4, 5, 6]], 1);
// { rows: [[1, 4]], log: ["closed", "closed"] }
\`\`\``,
  functionName: "zipReport",
  starter: `function* zip(...iterables) {
  const iterators = iterables.map((iterable) => iterable[Symbol.iterator]());
  while (iterators.length > 0) {
    const steps = iterators.map((iterator) => iterator.next());
    if (steps.some((step) => step.done)) {
      return;
    }
    yield steps.map((step) => step.value);
  }
}
${DRIVER}`,
  visibleTests: [
    {
      args: [
        [
          [1, 2, 3],
          ["a", "b"],
        ],
      ],
      expected: {
        rows: [
          [1, "a"],
          [2, "b"],
        ],
        log: ["closed", "finished"],
      },
    },
    {
      args: [
        [
          ["x", "y"],
          [true, false],
        ],
      ],
      expected: {
        rows: [
          ["x", true],
          ["y", false],
        ],
        log: ["finished", "closed"],
      },
    },
    {
      args: [
        [
          [1, 2, 3],
          [4, 5, 6],
        ],
        1,
      ],
      expected: { rows: [[1, 4]], log: ["closed", "closed"] },
    },
  ],
  hiddenTests: [
    { args: [[]], expected: { rows: [], log: [] }, label: "no iterables at all" },
    { args: [[[1, 2]]], expected: { rows: [[1], [2]], log: ["finished"] }, label: "one list" },
    {
      args: [[[], [1, 2]]],
      expected: { rows: [], log: ["finished", "closed"] },
      label: "the first list is empty",
    },
    {
      args: [[[1], [], [2]]],
      expected: { rows: [], log: ["closed", "finished", "closed"] },
      label: "the middle list is empty",
    },
    {
      args: [
        [
          ["a", "b", "c"],
          [1, 2, 3, 4],
          [true, false, true, false, true],
        ],
        2,
      ],
      expected: {
        rows: [
          ["a", 1, true],
          ["b", 2, false],
        ],
        log: ["closed", "closed", "closed"],
      },
      label: "three lists, the loop stops after two rows",
    },
  ],
  solution: `function* zip(...iterables) {
  const iterators = iterables.map((iterable) => iterable[Symbol.iterator]());
  let finished = -1;
  try {
    while (iterators.length > 0) {
      const row = [];
      for (const [i, iterator] of iterators.entries()) {
        const step = iterator.next();
        if (step.done) {
          finished = i;
          return;
        }
        row.push(step.value);
      }
      yield row;
    }
  } finally {
    for (const [i, iterator] of iterators.entries()) {
      if (i !== finished) {
        iterator.return?.();
      }
    }
  }
}
${DRIVER}`,
  explanation: `The work is in two places: the loop that builds rows, and the \`finally\` block that cleans up.

**Building rows.** The inner \`for...of\` calls \`next()\` on one iterator at a time and returns the moment one is \`done\`, so later iterators are never asked for a value nobody will use. The starter called \`next()\` on **all** of them first (\`iterators.map(...)\`) and only then looked for \`done\`, which pulled extra values and could mark two iterators finished.

**Cleaning up.** A generator's \`finally\` block runs however the generator stops:

- it returns because an iterator ran out (\`finished\` holds that iterator's position, so it is skipped: it is already done);
- the consumer stops early with \`break\`, which calls \`return()\` on the generator while it is paused at \`yield\`. The generator then finishes from that point as if \`yield\` were a \`return\`, so \`finally\` runs, with \`finished\` still \`-1\`: every iterator is closed.

\`iterator.return?.()\` calls \`return\` only if the iterator has one; arrays' iterators, for example, do not.

The \`while (iterators.length > 0)\` condition covers the case with no iterables: without it, an empty row would be yielded forever.`,
  alternative: {
    code: `function* zip(first, ...rest) {
  if (first === undefined) {
    return;
  }
  const others = rest.map((iterable) => iterable[Symbol.iterator]());
  let finished = -1;
  try {
    for (const value of first) {
      const row = [value];
      for (const [i, iterator] of others.entries()) {
        const step = iterator.next();
        if (step.done) {
          finished = i;
          return;
        }
        row.push(step.value);
      }
      yield row;
    }
  } finally {
    others.forEach((iterator, i) => {
      if (i !== finished) {
        iterator.return?.();
      }
    });
  }
}
${DRIVER}`,
    note: "Loop over the first iterable with for...of, which closes it for you whenever the loop is left early: by return, or by the consumer's break. Only the other iterators are driven by hand with next(), so only they need closing in finally.",
  },
});
