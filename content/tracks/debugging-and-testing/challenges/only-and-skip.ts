import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "only-and-skip",
  track: "debugging-and-testing",
  title: "Only this test, please",
  difficulty: "easy",
  access: "pro",
  concepts: ["test-runner", "unit-test", "array-filter", "loops"],
  statement: `While fixing a bug you often want to run just one test, or set a broken test aside for a moment. Test runners offer \`test.only(...)\` and \`test.skip(...)\` for this. Write the part of a runner that decides what runs.

\`selectTests(tests)\` gets the registered tests in order, each \`{ name, mode }\`, where \`mode\` is \`"normal"\`, \`"only"\` or \`"skip"\`. Return \`{ run, skipped }\`, two lists of names in the original order:

- A \`"skip"\` test never runs.
- If **at least one** test is \`"only"\`, then only the \`"only"\` tests run; every other test is skipped.
- Otherwise every \`"normal"\` test runs.

Every test ends up in exactly one of the two lists.

| Call | Returns |
| --- | --- |
| \`selectTests([{ name: "adds", mode: "normal" }, { name: "rounds", mode: "skip" }])\` | \`{ run: ["adds"], skipped: ["rounds"] }\` |
| \`selectTests([{ name: "a", mode: "normal" }, { name: "b", mode: "only" }, { name: "c", mode: "normal" }])\` | \`{ run: ["b"], skipped: ["a", "c"] }\` |`,
  functionName: "selectTests",
  starter: `function selectTests(tests) {
  // 1. First find out whether any test is "only".
  // 2. Then decide for each test, in order, whether it runs.
  // 3. Every test goes into run or skipped, never both.
  // This forgets that "only" should switch the normal tests off.
  const run = tests.filter((t) => t.mode !== "skip").map((t) => t.name);
  const skipped = tests.filter((t) => t.mode === "skip").map((t) => t.name);
  return { run, skipped };
}
`,
  visibleTests: [
    {
      args: [
        [
          { name: "adds", mode: "normal" },
          { name: "rounds", mode: "skip" },
        ],
      ],
      expected: { run: ["adds"], skipped: ["rounds"] },
    },
    {
      args: [
        [
          { name: "a", mode: "normal" },
          { name: "b", mode: "only" },
          { name: "c", mode: "normal" },
        ],
      ],
      expected: { run: ["b"], skipped: ["a", "c"] },
    },
  ],
  hiddenTests: [
    { args: [[]], expected: { run: [], skipped: [] }, label: "no tests at all" },
    {
      args: [
        [
          { name: "x", mode: "only" },
          { name: "y", mode: "skip" },
          { name: "z", mode: "only" },
        ],
      ],
      expected: { run: ["x", "z"], skipped: ["y"] },
      label: "two only tests, and a skipped one",
    },
    {
      args: [
        [
          { name: "p", mode: "skip" },
          { name: "q", mode: "skip" },
        ],
      ],
      expected: { run: [], skipped: ["p", "q"] },
      label: "every test skipped",
    },
    {
      args: [
        [
          { name: "late", mode: "normal" },
          { name: "later", mode: "normal" },
          { name: "last", mode: "only" },
        ],
      ],
      expected: { run: ["last"], skipped: ["late", "later"] },
      label: "an only test at the end still switches the others off",
    },
    {
      args: [
        [
          { name: "one", mode: "normal" },
          { name: "two", mode: "normal" },
        ],
      ],
      expected: { run: ["one", "two"], skipped: [] },
      label: "only normal tests",
    },
  ],
  solution: `function selectTests(tests) {
  const focused = tests.some((t) => t.mode === "only");
  const runs = (t) => (focused ? t.mode === "only" : t.mode === "normal");
  return {
    run: tests.filter(runs).map((t) => t.name),
    skipped: tests.filter((t) => !runs(t)).map((t) => t.name),
  };
}
`,
  explanation: `The decision for one test depends on **all** the others: a single \`"only"\` anywhere, even at the very end, changes what happens to the first test. So the solution makes two passes. \`some\` answers the global question first ("is any test focused?"), and only then does each test get its answer.

A one-pass loop that decides as it goes is the classic mistake: it has already put \`"late"\` and \`"later"\` in \`run\` before it meets the \`"only"\` test.

Writing the rule once, in \`runs\`, and using it for both lists (\`runs\` and \`!runs\`) guarantees that every test lands in exactly one list. Two separate conditions for the two lists would be two chances to disagree.

A practical warning that comes with \`only\`: it is easy to commit a focused test by accident, and then the whole suite quietly runs one test. Many teams make their test command fail when it sees \`only\` on the build server.`,
  alternative: {
    code: `function selectTests(tests) {
  let focused = false;
  for (const test of tests) {
    if (test.mode === "only") {
      focused = true;
    }
  }
  const run = [];
  const skipped = [];
  for (const test of tests) {
    const wanted = focused ? "only" : "normal";
    if (test.mode === wanted) {
      run.push(test.name);
    } else {
      skipped.push(test.name);
    }
  }
  return { run, skipped };
}
`,
    note: "Two plain loops: the first finds out whether any test is focused, which decides the one mode that runs; the second sorts every test into one list or the other.",
  },
});
