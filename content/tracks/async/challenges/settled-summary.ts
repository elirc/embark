import { defineChallenge } from "@/lib/content/define";

const JOBS = `// A pretend job: it settles after \`turns\` turns of the microtask queue,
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

// The tests call summarizeJobs.
function summarizeJobs(specs) {
  return summarize(specs.map((spec) => job(spec)));
}
`;

const mixed = [
  { turns: 2, value: "north" },
  { turns: 1, error: "east is offline" },
  { turns: 3, value: "south" },
];

export default defineChallenge({
  id: "settled-summary",
  track: "async",
  title: "Count what worked",
  difficulty: "easy",
  access: "pro",
  concepts: ["promises", "promise-combinators", "async-await", "arrays"],
  statement: `A dashboard asks several weather stations for a reading at once. Some answer, some fail, and the dashboard wants a summary of all of them, not just the first failure.

Write the async function \`summarize(promises)\`. Wait until **every** promise has settled, then return an object with:

- \`fulfilled\`: how many promises were fulfilled;
- \`rejected\`: how many were rejected;
- \`values\`: the fulfilled values, in the order of \`promises\`;
- \`reasons\`: the \`message\` of each rejection error, in the order of \`promises\`.

\`Promise.allSettled(promises)\` never rejects. It fulfils with one object per promise, in order: \`{ status: "fulfilled", value }\` or \`{ status: "rejected", reason }\`, where \`reason\` is the error.

The starter makes the promises with a pretend \`job(spec)\`: \`{ turns: 2, value: "north" }\` fulfils with \`"north"\` after 2 turns of the microtask queue, and \`{ turns: 1, error: "east is offline" }\` rejects with that message. The tests call \`summarizeJobs(specs)\`, which turns the specs into promises and passes them to your function. Leave it as it is.

\`\`\`js
summarizeJobs([
  { turns: 2, value: "north" },
  { turns: 1, error: "east is offline" },
  { turns: 3, value: "south" },
]);
// { fulfilled: 2, rejected: 1, values: ["north", "south"], reasons: ["east is offline"] }
\`\`\``,
  functionName: "summarizeJobs",
  starter: `async function summarize(promises) {
  const values = await Promise.all(promises);
  return { fulfilled: values.length, rejected: 0, values, reasons: [] };
}

${JOBS}`,
  visibleTests: [
    {
      args: [
        [
          { turns: 1, value: 12 },
          { turns: 2, value: 15 },
        ],
      ],
      expected: { fulfilled: 2, rejected: 0, values: [12, 15], reasons: [] },
    },
    {
      args: [mixed],
      expected: {
        fulfilled: 2,
        rejected: 1,
        values: ["north", "south"],
        reasons: ["east is offline"],
      },
    },
  ],
  hiddenTests: [
    {
      args: [[]],
      expected: { fulfilled: 0, rejected: 0, values: [], reasons: [] },
      label: "no promises at all",
    },
    {
      args: [
        [
          { turns: 3, error: "first failed" },
          { turns: 1, error: "second failed" },
        ],
      ],
      expected: {
        fulfilled: 0,
        rejected: 2,
        values: [],
        reasons: ["first failed", "second failed"],
      },
      label: "every promise fails: reasons keep the array order",
    },
    {
      args: [
        [
          { turns: 4, value: "slow" },
          { turns: 0, value: "fast" },
          { turns: 2, error: "lost" },
          { turns: 1, value: "medium" },
        ],
      ],
      expected: {
        fulfilled: 3,
        rejected: 1,
        values: ["slow", "fast", "medium"],
        reasons: ["lost"],
      },
      label: "values keep the array order, not the finishing order",
    },
    {
      args: [
        [
          { turns: 1, value: 0 },
          { turns: 1, value: false },
        ],
      ],
      expected: { fulfilled: 2, rejected: 0, values: [0, false], reasons: [] },
      label: "falsy values count as fulfilled",
    },
  ],
  solution: `async function summarize(promises) {
  const results = await Promise.allSettled(promises);
  const summary = { fulfilled: 0, rejected: 0, values: [], reasons: [] };
  for (const result of results) {
    if (result.status === "fulfilled") {
      summary.fulfilled++;
      summary.values.push(result.value);
    } else {
      summary.rejected++;
      summary.reasons.push(result.reason.message);
    }
  }
  return summary;
}

${JOBS}`,
  explanation: `The starter uses \`Promise.all\`, which is the right tool when you need **every** value: it rejects as soon as one promise rejects, and the values of the others are lost. For a summary you want the opposite: wait for all of them, whatever happens.

\`Promise.allSettled\` does that. It never rejects, and its array has one result object per promise, **in the order you passed them**, not the order they finished. Each object says how that promise ended: \`status\` is \`"fulfilled"\` with a \`value\`, or \`"rejected"\` with a \`reason\`. Here the reason is an \`Error\`, so the solution keeps \`result.reason.message\`.

Then the summary is an ordinary loop that counts and collects. Check \`status\` rather than the value: a station can answer with \`0\` or \`false\`, and those are real readings.

Pick the combinator by what a failure should mean:

| Combinator | Fulfils | Rejects |
| --- | --- | --- |
| \`Promise.all\` | when all fulfil: an array of values | at the first rejection |
| \`Promise.allSettled\` | when all have settled: an array of results | never |
| \`Promise.race\` | if the first to settle fulfils | if the first to settle rejects |
| \`Promise.any\` | at the first fulfilment | only if every promise rejects |`,
  alternative: {
    code: `async function summarize(promises) {
  const results = await Promise.allSettled(promises);
  const done = results.filter((r) => r.status === "fulfilled");
  const failed = results.filter((r) => r.status === "rejected");
  return {
    fulfilled: done.length,
    rejected: failed.length,
    values: done.map((r) => r.value),
    reasons: failed.map((r) => r.reason.message),
  };
}

${JOBS}`,
    note: "Split the results with filter, then pick out what you need with map. Two passes over the array instead of one, but each line says exactly what it computes.",
  },
});
