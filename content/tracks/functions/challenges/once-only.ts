import { defineChallenge } from "@/lib/content/define";

const DEMO = `// The tests call useOnce. Leave it as it is.
function useOnce(first, second, third) {
  let calls = 0;
  const addTen = once((n) => {
    calls++;
    return n + 10;
  });
  const results = \`\${addTen(first)} \${addTen(second)} \${addTen(third)}\`;
  return \`\${results} (calls: \${calls})\`;
}
`;

export default defineChallenge({
  id: "once-only",
  track: "functions",
  title: "Only the first time",
  difficulty: "medium",
  access: "pro",
  concepts: ["functions", "closures", "higher-order-functions", "side-effects"],
  statement: `Some work should happen only once, however many times it is asked for: setting up a page, or charging a card when someone double-clicks "Pay".

Write \`once(fn)\`. It returns a **new function** that takes one argument:

- the first time the new function is called, it calls \`fn\` with that argument and returns what \`fn\` returned;
- every later call returns that **same first result**, without calling \`fn\` again.

The starter's \`useOnce(first, second, third)\` wraps a function with \`once\`, calls it three times and reports the three results and how many times the wrapped function really ran. The tests call \`useOnce\`.

| Call | Returns |
| --- | --- |
| \`useOnce(1, 2, 3)\` | \`"11 11 11 (calls: 1)"\` |
| \`useOnce(5, 0, 9)\` | \`"15 15 15 (calls: 1)"\` |`,
  functionName: "useOnce",
  starter: `function once(fn) {
  // 1. Remember whether fn has run, and what it returned.
  // 2. Return a new function that calls fn only the first time.
  // 3. Every call returns the first result.
  return fn;
}

${DEMO}`,
  visibleTests: [
    { args: [1, 2, 3], expected: "11 11 11 (calls: 1)" },
    { args: [5, 0, 9], expected: "15 15 15 (calls: 1)" },
  ],
  hiddenTests: [
    { args: [-10, 5, 5], expected: "0 0 0 (calls: 1)", label: "a first result of 0 is still remembered" },
    { args: [0, 0, 0], expected: "10 10 10 (calls: 1)", label: "the same argument every time" },
    { args: [100, -100, 7], expected: "110 110 110 (calls: 1)", label: "later arguments are ignored" },
    { args: [2.5, 1, 1], expected: "12.5 12.5 12.5 (calls: 1)", label: "a decimal result" },
    { args: [-3, 4, 5], expected: "7 7 7 (calls: 1)", label: "a negative first argument" },
  ],
  solution: `function once(fn) {
  let called = false;
  let result;
  return function (value) {
    if (!called) {
      called = true;
      result = fn(value);
    }
    return result;
  };
}

${DEMO}`,
  explanation: `\`called\` and \`result\` live in \`once\`, but the returned function keeps using them after \`once\` has finished. That is a **closure**: the inner function remembers the variables around it. Every function made by \`once\` gets its own pair, so wrapping two functions keeps two separate memories.

Use a separate flag to remember **whether** \`fn\` ran. Checking the result instead, as in \`if (!result)\`, fails when the first result is falsy: a first answer of \`0\` looks like "not called yet", so \`fn\` runs again.`,
  alternative: {
    code: `function once(fn) {
  let result;
  let job = fn;
  return (value) => {
    if (job !== null) {
      result = job(value);
      job = null;
    }
    return result;
  };
}

${DEMO}`,
    note: "Throw the function away once it has run: setting job to null is the flag. It also lets JavaScript free fn and anything it holds, which matters when fn is large.",
  },
});
