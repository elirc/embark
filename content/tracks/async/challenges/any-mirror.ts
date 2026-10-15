import { defineChallenge } from "@/lib/content/define";

const JOBS = `// A pretend download: it settles after \`turns\` turns of the microtask queue,
// so a job with fewer turns finishes sooner. Leave everything below as it is.
async function job(spec) {
  for (let turn = 0; turn < spec.turns; turn++) {
    await null;
  }
  if (spec.error !== undefined) {
    throw new Error(spec.error);
  }
  return spec.value;
}

// The tests call downloadFrom.
function downloadFrom(specs) {
  return firstWorking(specs.map((spec) => job(spec)));
}
`;

export default defineChallenge({
  id: "any-mirror",
  track: "async",
  title: "The first mirror that works",
  difficulty: "easy",
  access: "pro",
  concepts: ["promises", "promise-combinators", "promise-any", "error-handling"],
  statement: `A file can be downloaded from several **mirrors**: copies of the same server. You ask them all at once and keep the first file that arrives. A mirror that fails quickly must not win, though: you want the first one that **works**.

Write the async function \`firstWorking(promises)\`:

- Return the value of the first promise to **fulfil**. Ignore rejections while any promise could still fulfil.
- If every promise rejects, return \`"all failed: "\` followed by the error messages, joined with \`", "\`, in the order of the array (not the order they failed).
- For an empty array, return \`"no mirrors"\`.

\`Promise.any(promises)\` fulfils with the first fulfilled value. If every promise rejects, it rejects with an \`AggregateError\`, whose \`errors\` property is an array of all the errors, in the order of the array you gave it.

The starter makes the promises with a pretend \`job(spec)\`: \`{ turns: 3, value: "a.zip" }\` fulfils with \`"a.zip"\` after 3 turns of the microtask queue, and \`{ turns: 1, error: "timeout" }\` rejects with that message. The tests call \`downloadFrom(specs)\`, which passes those promises to your function. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`downloadFrom([{ turns: 3, value: "from Oslo" }, { turns: 1, value: "from Lima" }])\` | \`"from Lima"\` |
| \`downloadFrom([{ turns: 1, error: "timeout" }, { turns: 4, value: "from Pune" }])\` | \`"from Pune"\` |
| \`downloadFrom([{ turns: 2, error: "down" }, { turns: 1, error: "busy" }])\` | \`"all failed: down, busy"\` |`,
  functionName: "downloadFrom",
  starter: `async function firstWorking(promises) {
  // 1. With no promises at all, return "no mirrors".
  // 2. Wait for the first promise that fulfils, and return its value.
  //    Which combinator ignores rejections until they are all that is left?
  // 3. If every promise rejected, catch the error and build the
  //    "all failed: ..." text from its errors array.
}

${JOBS}`,
  visibleTests: [
    {
      args: [
        [
          { turns: 3, value: "from Oslo" },
          { turns: 1, value: "from Lima" },
        ],
      ],
      expected: "from Lima",
    },
    {
      args: [
        [
          { turns: 1, error: "timeout" },
          { turns: 4, value: "from Pune" },
        ],
      ],
      expected: "from Pune",
    },
    {
      args: [
        [
          { turns: 2, error: "down" },
          { turns: 1, error: "busy" },
        ],
      ],
      expected: "all failed: down, busy",
    },
  ],
  hiddenTests: [
    { args: [[]], expected: "no mirrors", label: "no mirrors at all" },
    {
      args: [[{ turns: 2, value: "only.zip" }]],
      expected: "only.zip",
      label: "a single mirror that works",
    },
    {
      args: [[{ turns: 0, error: "refused" }]],
      expected: "all failed: refused",
      label: "a single mirror that fails",
    },
    {
      args: [
        [
          { turns: 1, error: "e1" },
          { turns: 2, error: "e2" },
          { turns: 3, error: "e3" },
          { turns: 9, value: "late but fine" },
        ],
      ],
      expected: "late but fine",
      label: "three fast failures, then a slow success",
    },
    {
      args: [
        [
          { turns: 5, value: "slow" },
          { turns: 2, value: 0 },
        ],
      ],
      expected: 0,
      label: "a value of 0 still counts as working",
    },
    {
      args: [
        [
          { turns: 6, error: "north down" },
          { turns: 1, error: "south down" },
          { turns: 3, error: "east down" },
        ],
      ],
      expected: "all failed: north down, south down, east down",
      label: "messages follow the array order, not the order of failing",
    },
    {
      args: [
        [
          { turns: 2, value: "first" },
          { turns: 2, value: "second" },
        ],
      ],
      expected: "first",
      label: "a tie goes to the earlier mirror",
    },
  ],
  solution: `async function firstWorking(promises) {
  if (promises.length === 0) {
    return "no mirrors";
  }
  try {
    return await Promise.any(promises);
  } catch (error) {
    const messages = error.errors.map((e) => e.message);
    return \`all failed: \${messages.join(", ")}\`;
  }
}

${JOBS}`,
  explanation: `Each combinator answers a different question. \`Promise.race\` asks "who settles first?", so a mirror that fails fast would win the race and the download would fail. \`Promise.any\` asks "who **works** first?": it skips rejections and fulfils with the first value, however late it comes.

Only when every promise has rejected does \`Promise.any\` give up. It then rejects with an \`AggregateError\`. Its \`errors\` array holds every error **in the order of the input array**, so \`map\` and \`join\` build the message in that order, whatever order the failures happened in.

Two details:

- \`return await\` inside \`try\` matters. Without \`await\`, the rejection would escape the \`try\` block and the \`catch\` would never run.
- \`Promise.any([])\` rejects at once, because there is nothing that could fulfil. The empty array gets its own answer first, so the message is not the odd \`"all failed: "\`.

A value of \`0\` is a real result. Nothing in the solution checks whether the value is truthy, so it comes back as it is.`,
  alternative: {
    code: `function firstWorking(promises) {
  if (promises.length === 0) {
    return Promise.resolve("no mirrors");
  }
  return new Promise((resolve) => {
    const messages = [];
    let failed = 0;
    promises.forEach((promise, index) => {
      promise.then(resolve, (error) => {
        messages[index] = error.message;
        failed++;
        if (failed === promises.length) {
          resolve(\`all failed: \${messages.join(", ")}\`);
        }
      });
    });
  });
}

${JOBS}`,
    note: "Promise.any built by hand: every fulfilment calls resolve (only the first call counts), and each rejection stores its message at its own index and counts. When the count reaches the number of promises, every one has failed.",
  },
});
