import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "counter-factory",
  track: "functions",
  title: "Counter factory",
  difficulty: "medium",
  access: "pro",
  concepts: ["functions", "closures", "scope"],
  statement: `Finish \`makeCounter(start, step)\`. It returns a function, \`next\`, that counts. The first call to \`next()\` returns \`start\`; every later call returns \`step\` more than the call before.

\`\`\`js
const next = makeCounter(10, 5);
next(); // 10
next(); // 15
next(); // 20
\`\`\`

Every counter keeps its own count: two counters made by two calls to \`makeCounter\` never affect each other.

The starter includes \`countTimes(start, step, calls)\`, which makes a counter, calls it \`calls\` times and returns what it gave back, separated by spaces. The tests call \`countTimes\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`countTimes(1, 1, 3)\` | \`"1 2 3"\` |
| \`countTimes(10, 5, 4)\` | \`"10 15 20 25"\` |`,
  functionName: "countTimes",
  starter: `function makeCounter(start, step) {
  let count = start;
  return function () {
    // Give back the current count, and move count on by step for next time.
    return count;
  };
}

// The tests call countTimes. Leave it as it is.
function countTimes(start, step, calls) {
  const next = makeCounter(start, step);
  let seen = "";
  for (let i = 0; i < calls; i++) {
    seen = seen + next() + " ";
  }
  return seen.trim();
}
`,
  visibleTests: [
    { args: [1, 1, 3], expected: "1 2 3" },
    { args: [10, 5, 4], expected: "10 15 20 25" },
  ],
  hiddenTests: [
    { args: [0, -2, 3], expected: "0 -2 -4", label: "counting down" },
    { args: [7, 3, 1], expected: "7", label: "a single call" },
    { args: [5, 0, 3], expected: "5 5 5", label: "a step of zero" },
    { args: [1, 1, 0], expected: "", label: "never called" },
    { args: [100, -25, 5], expected: "100 75 50 25 0", label: "down to zero" },
    { args: [1, 1, 3], expected: "1 2 3", label: "a new counter starts again from the start" },
  ],
  solution: `function makeCounter(start, step) {
  let count = start;
  return function () {
    const current = count;
    count = count + step;
    return current;
  };
}

// The tests call countTimes. Leave it as it is.
function countTimes(start, step, calls) {
  const next = makeCounter(start, step);
  let seen = "";
  for (let i = 0; i < calls; i++) {
    seen = seen + next() + " ";
  }
  return seen.trim();
}
`,
  explanation: `\`count\` is declared inside \`makeCounter\`, so it belongs to that call's scope. The returned function is a **closure**: it keeps using that \`count\` long after \`makeCounter\` has returned, and nothing else in the program can reach it.

Each call to \`next\` saves the current value in \`current\`, moves \`count\` on by \`step\`, and returns the saved value. Saving first is what makes the first call return \`start\` itself.

Because \`count\` lives inside \`makeCounter\`, every call to \`makeCounter\` creates a new \`count\`. That is why the last hidden test starts again from 1. If \`count\` were a variable outside both functions, all counters would share it, and the numbers from one test would leak into the next.`,
  alternative: {
    code: `function makeCounter(start, step) {
  let count = start - step;
  return () => {
    count += step;
    return count;
  };
}

// The tests call countTimes. Leave it as it is.
function countTimes(start, step, calls) {
  const next = makeCounter(start, step);
  let seen = "";
  for (let i = 0; i < calls; i++) {
    seen = seen + next() + " ";
  }
  return seen.trim();
}
`,
    note: "Start one step before start, then step first and return after. It needs no extra variable, but the starting value is harder to read, so the version that saves the current count says more clearly what it does.",
  },
});
