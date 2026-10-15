import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "describe-results",
  track: "debugging-and-testing",
  title: "A one-line test summary",
  difficulty: "easy",
  access: "pro",
  concepts: ["testing-tools", "array-filter", "template-literals"],
  statement: `A test runner collects one result per test: an object with the test's \`name\` and \`pass\`, which is \`true\` or \`false\`. Write \`describeResults(results)\` that sums them up in one line:

- no results at all: \`"No tests ran"\`;
- otherwise \`"<passed> passed, <failed> failed"\`;
- and when at least one test failed, add a colon, a space and the names of the failed tests, in order, joined with \`", "\`.

\`\`\`js
describeResults([
  { name: "adds prices", pass: true },
  { name: "adds tax", pass: false },
]);
// "1 passed, 1 failed: adds tax"

describeResults([]); // "No tests ran"
\`\`\`

The starter counts correctly but leaves out the names of the failed tests, and it says \`"0 passed, 0 failed"\` when nothing ran. A summary that looks like a pass when no test ran at all can hide a broken test file.`,
  functionName: "describeResults",
  starter: `function describeResults(results) {
  let passed = 0;
  for (const result of results) {
    if (result.pass) {
      passed += 1;
    }
  }
  const failed = results.length - passed;
  return \`\${passed} passed, \${failed} failed\`;
}
`,
  visibleTests: [
    {
      args: [
        [
          { name: "adds prices", pass: true },
          { name: "is 0 for an empty cart", pass: true },
        ],
      ],
      expected: "2 passed, 0 failed",
    },
    {
      args: [
        [
          { name: "adds prices", pass: true },
          { name: "adds tax", pass: false },
        ],
      ],
      expected: "1 passed, 1 failed: adds tax",
    },
  ],
  hiddenTests: [
    { args: [[]], expected: "No tests ran", label: "no tests" },
    {
      args: [
        [
          { name: "rounds up", pass: false },
          { name: "rounds down", pass: false },
        ],
      ],
      expected: "0 passed, 2 failed: rounds up, rounds down",
      label: "every test failed",
    },
    {
      args: [
        [
          { name: "a", pass: true },
          { name: "b", pass: false },
          { name: "c", pass: true },
          { name: "d", pass: false },
        ],
      ],
      expected: "2 passed, 2 failed: b, d",
      label: "failed names keep their order",
    },
    {
      args: [[{ name: "only one", pass: true }]],
      expected: "1 passed, 0 failed",
      label: "one test",
    },
  ],
  solution: `function describeResults(results) {
  if (results.length === 0) {
    return "No tests ran";
  }
  const failedNames = results.filter((result) => !result.pass).map((result) => result.name);
  const passed = results.length - failedNames.length;
  const counts = \`\${passed} passed, \${failedNames.length} failed\`;
  if (failedNames.length === 0) {
    return counts;
  }
  return \`\${counts}: \${failedNames.join(", ")}\`;
}
`,
  explanation: `The solution handles the special case first with an **early return**: an empty list means nothing ran, and the rest of the function can assume there is at least one result.

Then it collects the names of the failed tests in one pass: \`filter\` keeps the results with \`pass\` false, and \`map\` turns them into names. The failed count is the length of that list, and the passed count is what is left.

Why does \`"No tests ran"\` matter? A file whose tests never registered (a typo in \`test\`, or tests inside a function nobody calls) would otherwise print \`"0 passed, 0 failed"\`, which has no failures and looks fine at a glance. A good summary makes "nothing happened" look different from "everything passed".`,
  alternative: {
    code: `function describeResults(results) {
  if (results.length === 0) return "No tests ran";
  const { passed, failed } = results.reduce(
    (totals, result) => {
      if (result.pass) totals.passed += 1;
      else totals.failed.push(result.name);
      return totals;
    },
    { passed: 0, failed: [] },
  );
  const suffix = failed.length > 0 ? \`: \${failed.join(", ")}\` : "";
  return \`\${passed} passed, \${failed.length} failed\${suffix}\`;
}
`,
    note: "One reduce walks the list once and builds both totals in an object. It is shorter to run but longer to read than filter and map.",
  },
});
