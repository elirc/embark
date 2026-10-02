import { defineChallenge } from "@/lib/content/define";

const INSPECT = `// The tests call inspect. Leave it as it is.
async function inspect(outcome) {
  const result = toPromise(outcome);
  if (!result || typeof result.then !== "function") {
    return { isPromise: false };
  }
  try {
    const value = await result;
    return { isPromise: true, state: "fulfilled", value };
  } catch (error) {
    return { isPromise: true, state: "rejected", reason: error.message };
  }
}
`;

export default defineChallenge({
  id: "promise-from-outcome",
  track: "async",
  title: "Wrap an outcome in a promise",
  difficulty: "easy",
  access: "pro",
  concepts: ["promises", "error-handling"],
  statement: `A **promise** is an object that stands for a result that may not be ready yet. It starts out _pending_, then settles once: it is either **fulfilled** with a value or **rejected** with an error.

You make one with \`new Promise((resolve, reject) => { ... })\`. Inside the function, call \`resolve(value)\` to fulfil it or \`reject(error)\` to reject it.

Write \`toPromise(outcome)\`. \`outcome\` is a plain object that describes how the promise should settle:

- \`{ ok: true, value: ... }\`: return a promise fulfilled with \`value\`.
- \`{ ok: false, reason: "..." }\`: return a promise rejected with \`new Error(reason)\`.

Always return a promise, even though the outcome is known straight away.

The starter includes \`inspect(outcome)\`, which calls your function, waits for the promise and describes what happened. The tests call \`inspect\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`inspect({ ok: true, value: "tea" })\` | \`{ isPromise: true, state: "fulfilled", value: "tea" }\` |
| \`inspect({ ok: false, reason: "Out of stock" })\` | \`{ isPromise: true, state: "rejected", reason: "Out of stock" }\` |`,
  functionName: "inspect",
  starter: `function toPromise(outcome) {
  // This hands back the value straight away, not a promise.
  return outcome.value;
}

${INSPECT}`,
  visibleTests: [
    {
      args: [{ ok: true, value: "tea" }],
      expected: { isPromise: true, state: "fulfilled", value: "tea" },
    },
    {
      args: [{ ok: false, reason: "Out of stock" }],
      expected: { isPromise: true, state: "rejected", reason: "Out of stock" },
    },
  ],
  hiddenTests: [
    {
      args: [{ ok: true, value: 0 }],
      expected: { isPromise: true, state: "fulfilled", value: 0 },
      label: "a falsy value is still a value",
    },
    {
      args: [{ ok: true, value: [1, 2, 3] }],
      expected: { isPromise: true, state: "fulfilled", value: [1, 2, 3] },
      label: "an array value",
    },
    {
      args: [{ ok: true, value: { name: "Ada", visits: 3 } }],
      expected: { isPromise: true, state: "fulfilled", value: { name: "Ada", visits: 3 } },
      label: "an object value",
    },
    {
      args: [{ ok: false, reason: "Server is busy" }],
      expected: { isPromise: true, state: "rejected", reason: "Server is busy" },
      label: "another failure",
    },
  ],
  solution: `function toPromise(outcome) {
  return new Promise((resolve, reject) => {
    if (outcome.ok) {
      resolve(outcome.value);
    } else {
      reject(new Error(outcome.reason));
    }
  });
}

${INSPECT}`,
  explanation: `\`new Promise(...)\` takes one function, often called the **executor**. JavaScript runs it straight away and hands it two functions, \`resolve\` and \`reject\`. Whichever one you call first decides how the promise settles; any later call is ignored.

- \`resolve(outcome.value)\` fulfils the promise. Code that does \`await\` on it, or \`.then(...)\`, gets the value.
- \`reject(new Error(outcome.reason))\` rejects it. \`await\` turns that into a thrown error, which is why \`inspect\` can catch it with \`try\`/\`catch\` and read \`error.message\`.

Reject with an \`Error\` object, not a plain string. An \`Error\` has a \`message\` and a stack trace that says where it was made, and the code that catches it can rely on \`error.message\` being there.

The starter returns the value itself. That works for code that uses the value at once, but code that waits for it with \`.then\` breaks: a plain value has no \`then\` method.`,
  alternative: {
    code: `function toPromise(outcome) {
  if (outcome.ok) {
    return Promise.resolve(outcome.value);
  }
  return Promise.reject(new Error(outcome.reason));
}

${INSPECT}`,
    note: "Promise.resolve(value) and Promise.reject(error) make promises that are already settled. They are shorter than new Promise when the outcome is known straight away; new Promise is for wrapping work that finishes later, such as a callback.",
  },
});
