import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "multiplier-factory",
  track: "functions",
  title: "Multiplier factory",
  difficulty: "medium",
  access: "pro",
  concepts: ["functions", "closures", "higher-order-functions", "arrow-functions"],
  statement: `Write \`makeMultiplier(factor)\`. It does not multiply anything itself: it **returns a new function**. That new function takes one number and returns that number times \`factor\`.

\`\`\`js
const triple = makeMultiplier(3);
triple(4);   // 12
triple(10);  // 30
\`\`\`

The tests cannot call a function that another function hands back, so the starter includes \`scale(factor, n)\`, which makes a multiplier and uses it once. The tests call \`scale\`. Leave \`scale\` as it is and write \`makeMultiplier\`.

| Call | Returns |
| --- | --- |
| \`scale(3, 4)\` | \`12\` |
| \`scale(10, 2.5)\` | \`25\` |`,
  functionName: "scale",
  starter: `function makeMultiplier(factor) {
  // Return a new function that takes a number and multiplies it by factor.
}

// The tests call scale. Leave it as it is.
function scale(factor, n) {
  const multiply = makeMultiplier(factor);
  return multiply(n);
}
`,
  visibleTests: [
    { args: [3, 4], expected: 12 },
    { args: [10, 2.5], expected: 25 },
  ],
  hiddenTests: [
    { args: [0, 99], expected: 0, label: "a factor of zero" },
    { args: [-2, 6], expected: -12, label: "a negative factor" },
    { args: [1, 7], expected: 7, label: "a factor of one changes nothing" },
    { args: [0.5, 9], expected: 4.5, label: "a factor of one half" },
    { args: [4, -3], expected: -12, label: "a negative number" },
  ],
  solution: `function makeMultiplier(factor) {
  return function (n) {
    return n * factor;
  };
}

// The tests call scale. Leave it as it is.
function scale(factor, n) {
  const multiply = makeMultiplier(factor);
  return multiply(n);
}
`,
  explanation: `\`makeMultiplier\` returns a function instead of a number. Functions are values in JavaScript, so a function can be returned, stored in a variable such as \`multiply\`, and called later.

The inner function uses \`factor\`, a parameter of the outer function. When \`makeMultiplier(3)\` has finished, its \`factor\` is not thrown away: the returned function keeps a link to it. A function together with the variables it remembers from where it was created is called a **closure**.

Each call to \`makeMultiplier\` creates a fresh \`factor\`, so \`makeMultiplier(3)\` and \`makeMultiplier(10)\` give two separate functions that never mix up their factors.`,
  alternative: {
    code: `const makeMultiplier = (factor) => (n) => n * factor;

// The tests call scale. Leave it as it is.
function scale(factor, n) {
  const multiply = makeMultiplier(factor);
  return multiply(n);
}
`,
    note: 'Two arrows in a row: the outer arrow takes factor and returns the inner arrow, which takes n. It is the same closure in one line; read it from left to right as "give me a factor, and I give you a function of n".',
  },
});
