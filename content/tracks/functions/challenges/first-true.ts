import { defineChallenge } from "@/lib/content/define";

const DEMO = `// The tests call smallest. Leave it as it is.
function smallest(rule, target, low, high) {
  let checks = 0;
  const test = (n) => {
    checks++;
    if (checks > 64) {
      throw new Error("test was called more than 64 times");
    }
    if (rule === "square") {
      return n * n >= target;
    }
    if (rule === "digits") {
      return String(n).length >= target;
    }
    return n >= target;
  };
  return firstTrue(low, high, test);
}
`;

export default defineChallenge({
  id: "first-true",
  track: "functions",
  title: "Find the switch-over point",
  difficulty: "hard",
  access: "pro",
  concepts: ["functions", "callbacks", "higher-order-functions", "loops", "conditionals"],
  statement: `\`test\` is a function that takes a whole number and returns \`true\` or \`false\`. Between \`low\` and \`high\` it is \`false\` up to some point and \`true\` from there on, like this:

\`\`\`
n:       0      1      2      3     4     5
test(n): false  false  false  true  true  true
\`\`\`

Write \`firstTrue(low, high, test)\` so it returns the smallest whole number from \`low\` to \`high\` (both included) for which \`test\` returns \`true\`, or \`null\` when there is none.

The range can hold a billion numbers, and each call to \`test\` might be slow, so checking every number in turn is not good enough: the tests allow at most **64** calls to \`test\`. Use **bisection**: check the middle of the range, and throw away the half that cannot hold the answer.

The starter's \`smallest(rule, target, low, high)\` builds a test from a rule and calls your \`firstTrue\`. Its test throws an error after 64 calls. The tests call \`smallest\`.

| Call | Test | Returns |
| --- | --- | --- |
| \`smallest("square", 50, 0, 100)\` | \`n * n >= 50\` | \`8\` |
| \`smallest("digits", 3, 1, 1000)\` | n has at least 3 digits | \`100\` |
| \`smallest("plain", 7, 0, 10)\` | \`n >= 7\` | \`7\` |`,
  functionName: "smallest",
  starter: `function firstTrue(low, high, test) {
  // This checks every number in turn: correct, but far too slow.
  // 1. Keep a range that must contain the answer, if there is one.
  // 2. Test its middle. If true, the answer is there or earlier.
  // 3. If false, the answer is later. Repeat until the range is empty.
  for (let n = low; n <= high; n++) {
    if (test(n)) {
      return n;
    }
  }
  return null;
}

${DEMO}`,
  visibleTests: [
    { args: ["square", 50, 0, 100], expected: 8 },
    { args: ["digits", 3, 1, 1000], expected: 100 },
    { args: ["plain", 7, 0, 10], expected: 7 },
  ],
  hiddenTests: [
    { args: ["plain", 0, 0, 10], expected: 0, label: "true from the very start" },
    { args: ["plain", 10, 0, 10], expected: 10, label: "true only at the very end" },
    { args: ["plain", 11, 0, 10], expected: null, label: "never true in the range" },
    { args: ["plain", 5, 5, 5], expected: 5, label: "a range of one number that passes" },
    { args: ["square", 2, 1, 1], expected: null, label: "a range of one number that fails" },
    {
      args: ["square", 1000000000000, 0, 1000000000],
      expected: 1000000,
      label: "a range of a billion numbers",
    },
    {
      args: ["digits", 10, 1, 10000000000],
      expected: 1000000000,
      label: "the first ten-digit number",
    },
  ],
  solution: `function firstTrue(low, high, test) {
  let from = low;
  let to = high;
  let found = null;
  while (from <= to) {
    const middle = Math.floor((from + to) / 2);
    if (test(middle)) {
      found = middle;
      to = middle - 1;
    } else {
      from = middle + 1;
    }
  }
  return found;
}

${DEMO}`,
  explanation: `\`firstTrue\` never looks inside \`test\`: it only calls it. That is what makes it a **higher-order function** that works for any rule.

Each pass looks at the middle of the range \`from\` to \`to\`:

- if \`test(middle)\` is \`true\`, \`middle\` might be the answer, so remember it and keep looking **earlier**: \`to = middle - 1\`;
- if it is \`false\`, every number up to \`middle\` is false too, so look **later**: \`from = middle + 1\`.

The range halves every time, so a billion numbers need about 30 checks. The loop ends when the range is empty, and \`found\` holds the last \`true\` it saw, which is the smallest, or \`null\` if there never was one.

Writing \`to = middle\` instead of \`middle - 1\` is the classic slip: once \`from\` and \`to\` meet on a \`true\` number, the range never shrinks and the loop never ends.`,
  alternative: {
    code: `function firstTrue(low, high, test) {
  if (low > high) {
    return null;
  }
  const middle = Math.floor((low + high) / 2);
  if (test(middle)) {
    const earlier = firstTrue(low, middle - 1, test);
    return earlier === null ? middle : earlier;
  }
  return firstTrue(middle + 1, high, test);
}

${DEMO}`,
    note: "The same halving with recursion: each call looks at one middle and hands half of the range to a smaller call. The call stack never gets deeper than about 34 calls, because the range halves each time.",
  },
});
