import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "close-enough",
  track: "debugging-and-testing",
  title: "An assertion for decimals",
  difficulty: "easy",
  access: "pro",
  concepts: ["assertion", "matcher", "number", "nan"],
  statement: `\`0.1 + 0.2\` is \`0.30000000000000004\` in JavaScript, so a test that expects exactly \`0.3\` fails even though the code is right. Test libraries have a matcher for this, like \`toBeCloseTo\` in \`hoist/test\`. Build your own.

Write \`closeTo(actual, expected, digits)\` that returns \`{ pass, message }\`:

- It passes when \`actual\` and \`expected\` differ by **less than** \`10 ** -digits / 2\`. For 2 digits that is \`0.005\`: the two numbers agree when rounded to 2 decimal places.
- \`digits\` may be left out; it then means \`2\`.
- Two values that are exactly equal (\`===\`) always pass. That covers \`Infinity\`, which is not close to anything by subtraction.
- \`NaN\` never passes.
- A pass has \`message: ""\`. A failure has \`message: "Expected <actual> to be close to <expected> (to <digits> decimal places)."\`

| Call | Returns |
| --- | --- |
| \`closeTo(0.30000000000000004, 0.3)\` | \`{ pass: true, message: "" }\` |
| \`closeTo(3.14159, 3.14, 2)\` | \`{ pass: true, message: "" }\` |
| \`closeTo(3.14159, 3.14, 3)\` | \`{ pass: false, message: "Expected 3.14159 to be close to 3.14 (to 3 decimal places)." }\` |`,
  functionName: "closeTo",
  starter: `function closeTo(actual, expected, digits) {
  // 1. Give digits a default value of 2.
  // 2. Equal values pass straight away.
  // 3. Otherwise pass when Math.abs(actual - expected) < 10 ** -digits / 2.
  // 4. Build the failure message from actual, expected and digits.
  const pass = actual === expected;
  return { pass, message: pass ? "" : "Not equal" };
}
`,
  visibleTests: [
    { args: [0.30000000000000004, 0.3], expected: { pass: true, message: "" } },
    { args: [3.14159, 3.14, 2], expected: { pass: true, message: "" } },
    {
      args: [3.14159, 3.14, 3],
      expected: { pass: false, message: "Expected 3.14159 to be close to 3.14 (to 3 decimal places)." },
    },
  ],
  hiddenTests: [
    { args: [1.004, 1], expected: { pass: true, message: "" }, label: "just inside the limit" },
    {
      args: [1.006, 1],
      expected: { pass: false, message: "Expected 1.006 to be close to 1 (to 2 decimal places)." },
      label: "just outside the limit",
    },
    { args: [-2.0001, -2, 3], expected: { pass: true, message: "" }, label: "negative numbers" },
    {
      args: [10.4, 10, 0],
      expected: { pass: true, message: "" },
      label: "0 digits means within 0.5",
    },
    {
      args: [Number.NaN, Number.NaN, 2],
      expected: { pass: false, message: "Expected NaN to be close to NaN (to 2 decimal places)." },
      label: "NaN is never close, even to NaN",
    },
    { args: [Infinity, Infinity, 2], expected: { pass: true, message: "" }, label: "equal infinities pass" },
    {
      args: [5, 5.5, 0],
      expected: { pass: false, message: "Expected 5 to be close to 5.5 (to 0 decimal places)." },
      label: "exactly on the limit does not pass",
    },
  ],
  solution: `function closeTo(actual, expected, digits = 2) {
  const pass = actual === expected || Math.abs(actual - expected) < 10 ** -digits / 2;
  return {
    pass,
    message: pass ? "" : \`Expected \${actual} to be close to \${expected} (to \${digits} decimal places).\`,
  };
}
`,
  explanation: `Floating-point numbers store most decimals only approximately, so exact comparison is the wrong question for computed decimals. The right question is "are these within a small **tolerance**?", which is what \`Math.abs(actual - expected) < limit\` asks. \`Math.abs\` makes the order of the two numbers irrelevant.

\`10 ** -digits / 2\` turns "agree to \`digits\` decimal places" into a tolerance: 2 digits gives \`0.005\`, 0 digits gives \`0.5\`. The comparison is \`<\`, so a difference of exactly the limit fails.

The two special cases fall out of the order of the checks:

- \`actual === expected\` comes first, so \`Infinity\` passes against \`Infinity\`. Subtraction would give \`Infinity - Infinity\`, which is \`NaN\`.
- Every comparison with \`NaN\` is \`false\`, including \`NaN === NaN\` and \`NaN < 0.005\`, so \`NaN\` fails without any extra code. That is what you want from a test: a calculation that produced \`NaN\` is broken.

\`digits = 2\` is a default parameter: it applies when the argument is left out (\`undefined\`), not when it is \`0\`.`,
  alternative: {
    code: `function closeTo(actual, expected, digits = 2) {
  const limit = 10 ** -digits / 2;
  const difference = Math.abs(actual - expected);
  if (actual === expected || difference < limit) {
    return { pass: true, message: "" };
  }
  return {
    pass: false,
    message: \`Expected \${actual} to be close to \${expected} (to \${digits} decimal places).\`,
  };
}
`,
    note: "The same rule with named steps and an early return for the passing case. Naming limit and difference makes the matcher easy to print-debug when a test surprises you.",
  },
});
