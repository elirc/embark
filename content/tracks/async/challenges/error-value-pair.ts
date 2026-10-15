import { defineChallenge } from "@/lib/content/define";

const JOBS = `// A pretend job: it settles after \`turns\` turns of the microtask queue.
// Leave everything below as it is.
async function job(spec) {
  for (let turn = 0; turn < spec.turns; turn++) {
    await null;
  }
  if (spec.error !== undefined) {
    throw new Error(spec.error);
  }
  return spec.value;
}

// The tests call pairsFor.
function pairsFor(specs) {
  return Promise.all(specs.map((spec) => toPair(job(spec))));
}
`;

export default defineChallenge({
  id: "error-value-pair",
  track: "async",
  title: "Errors as values",
  difficulty: "easy",
  access: "pro",
  concepts: ["promises", "async-await", "try-catch", "arrays"],
  statement: `Some teams prefer not to wrap every \`await\` in its own \`try\`/\`catch\`. Instead, they turn a promise into a **pair**: an array whose first item is the error message (or \`null\`) and whose second item is the value (or \`null\`).

\`\`\`js
const [error, user] = await toPair(loadUser(7));
if (error !== null) {
  showMessage(error);
}
\`\`\`

Write the async function \`toPair(promise)\`:

- if \`promise\` fulfils with a value, return \`[null, value]\`;
- if it rejects, return \`[message, null]\`, where \`message\` is the error's \`message\`.

\`toPair\` itself never rejects.

The starter makes promises with a pretend \`job(spec)\`: \`{ turns: 1, value: "Ada" }\` fulfils with \`"Ada"\`, and \`{ turns: 1, error: "Not found" }\` rejects with that message. The tests call \`pairsFor(specs)\`, which turns each job into a pair. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`pairsFor([{ turns: 1, value: "Ada" }])\` | \`[[null, "Ada"]]\` |
| \`pairsFor([{ turns: 2, error: "Not found" }])\` | \`[["Not found", null]]\` |
| \`pairsFor([{ turns: 1, value: 3 }, { turns: 1, error: "Offline" }])\` | \`[[null, 3], ["Offline", null]]\` |`,
  functionName: "pairsFor",
  starter: `async function toPair(promise) {
  // 1. Wait for the promise inside a try block.
  // 2. If it fulfilled, return [null, value].
  // 3. If it rejected, the catch block receives the error: return [its message, null].
}

${JOBS}`,
  visibleTests: [
    { args: [[{ turns: 1, value: "Ada" }]], expected: [[null, "Ada"]] },
    { args: [[{ turns: 2, error: "Not found" }]], expected: [["Not found", null]] },
    {
      args: [
        [
          { turns: 1, value: 3 },
          { turns: 1, error: "Offline" },
        ],
      ],
      expected: [
        [null, 3],
        ["Offline", null],
      ],
    },
  ],
  hiddenTests: [
    { args: [[]], expected: [], label: "no promises at all" },
    {
      args: [[{ turns: 1, value: 0 }]],
      expected: [[null, 0]],
      label: "a value of 0 is a value, not an error",
    },
    {
      args: [[{ turns: 1, value: false }]],
      expected: [[null, false]],
      label: "a value of false is a value, not an error",
    },
    {
      args: [[{ turns: 0, error: "Refused" }]],
      expected: [["Refused", null]],
      label: "a promise that rejects straight away",
    },
    {
      args: [
        [
          { turns: 4, error: "Slow failure" },
          { turns: 1, value: ["a", "b"] },
          { turns: 2, value: { id: 7 } },
        ],
      ],
      expected: [
        ["Slow failure", null],
        [null, ["a", "b"]],
        [null, { id: 7 }],
      ],
      label: "arrays and objects as values, mixed with a failure",
    },
    {
      args: [[{ turns: 1, value: "" }]],
      expected: [[null, ""]],
      label: "an empty string is a value too",
    },
  ],
  solution: `async function toPair(promise) {
  try {
    const value = await promise;
    return [null, value];
  } catch (error) {
    return [error.message, null];
  }
}

${JOBS}`,
  explanation: `\`await promise\` either gives you the value or **throws** the rejection's error, so a \`try\`/\`catch\` sorts the two outcomes into two places. The \`try\` block builds the success pair; the \`catch\` block builds the failure pair from \`error.message\`. Because the \`catch\` returns normally, the promise that \`toPair\` returns always fulfils.

A tempting shortcut is to decide by the value: \`value ? [null, value] : [...]\`. That breaks on \`0\`, \`false\` and \`""\`, which are perfectly good results. Only **how** the promise settled tells you whether it worked.

The pair puts the error first on purpose: a caller destructures it as \`const [error, value] = ...\` and is reminded to check \`error\` before using \`value\`.`,
  alternative: {
    code: `function toPair(promise) {
  return promise.then(
    (value) => [null, value],
    (error) => [error.message, null],
  );
}

${JOBS}`,
    note: "then takes two callbacks: one for fulfilment and one for rejection. Whichever runs, its return value fulfils the new promise, so this version never rejects either.",
  },
});
