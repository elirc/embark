import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// The tests call useStopwatch. Leave it as it is.
function useStopwatch(target, laps) {
  const watch = makeStopwatch(target);
  for (const seconds of laps) {
    watch.lap(seconds);
  }
  return { summary: watch.summary(), slow: watch.slowLaps() };
}
`;

export default defineChallenge({
  id: "arrow-this-trap",
  track: "objects-and-classes",
  title: "Arrows in the wrong places",
  difficulty: "easy",
  access: "pro",
  concepts: ["this", "arrow-functions", "methods", "callbacks"],
  statement: `A running coach's stopwatch is an object with methods. \`makeStopwatch(target)\` returns an object with a \`target\` time in seconds, a list of \`laps\` and a running \`total\`:

- \`lap(seconds)\` records one lap: it adds it to \`laps\` and to \`total\`;
- \`summary()\` returns \`"<number of laps> laps, <total> s"\`;
- \`slowLaps()\` returns the laps that took **longer** than \`target\`, in order.

\`\`\`js
const watch = makeStopwatch(60);
watch.lap(58);
watch.lap(63);
watch.summary();  // "2 laps, 121 s"
watch.slowLaps(); // [63]
\`\`\`

Right now the first \`lap\` call crashes with a **TypeError**, and once that is fixed, \`slowLaps\` breaks too. Each bug is a function written in the wrong style: an arrow function where \`this\` must come from the call, or a \`function\` where \`this\` must come from the surrounding method.

The starter includes \`useStopwatch(target, laps)\`, which records the laps and returns the summary and the slow laps. The tests call \`useStopwatch\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`useStopwatch(60, [58, 63, 61])\` | \`{ summary: "3 laps, 182 s", slow: [63, 61] }\` |
| \`useStopwatch(45, [44])\` | \`{ summary: "1 laps, 44 s", slow: [] }\` |`,
  functionName: "useStopwatch",
  starter: `function makeStopwatch(target) {
  return {
    target,
    laps: [],
    total: 0,
    // 1. lap and summary are arrow functions, so their this is not the stopwatch.
    //    Write them as methods: lap(seconds) { ... }.
    lap: (seconds) => {
      this.laps.push(seconds);
      this.total += seconds;
    },
    summary: () => \`\${this.laps.length} laps, \${this.total} s\`,
    // 2. Here the callback is a plain function, so inside it this is not the
    //    stopwatch either. Which kind of function keeps the method's this?
    slowLaps() {
      return this.laps.filter(function (seconds) {
        return seconds > this.target;
      });
    },
  };
}

${DRIVER}`,
  visibleTests: [
    { args: [60, [58, 63, 61]], expected: { summary: "3 laps, 182 s", slow: [63, 61] } },
    { args: [45, [44]], expected: { summary: "1 laps, 44 s", slow: [] } },
  ],
  hiddenTests: [
    { args: [60, []], expected: { summary: "0 laps, 0 s", slow: [] }, label: "no laps at all" },
    {
      args: [50, [50, 51, 49]],
      expected: { summary: "3 laps, 150 s", slow: [51] },
      label: "a lap exactly on target is not slow",
    },
    {
      args: [30, [31, 32, 33, 34]],
      expected: { summary: "4 laps, 130 s", slow: [31, 32, 33, 34] },
      label: "every lap is slow",
    },
    {
      args: [12.5, [12.4, 12.6]],
      expected: { summary: "2 laps, 25 s", slow: [12.6] },
      label: "decimal times",
    },
    {
      args: [0, [5, 0, 7]],
      expected: { summary: "3 laps, 12 s", slow: [5, 7] },
      label: "a target of 0",
    },
  ],
  solution: `function makeStopwatch(target) {
  return {
    target,
    laps: [],
    total: 0,
    lap(seconds) {
      this.laps.push(seconds);
      this.total += seconds;
    },
    summary() {
      return \`\${this.laps.length} laps, \${this.total} s\`;
    },
    slowLaps() {
      return this.laps.filter((seconds) => seconds > this.target);
    },
  };
}

${DRIVER}`,
  explanation: `The two kinds of function get \`this\` in opposite ways, and each bug uses the wrong one.

- A **method** (\`lap(seconds) { ... }\`, or \`lap: function (seconds) { ... }\`) gets \`this\` from the call: \`watch.lap(58)\` sets \`this\` to \`watch\`.
- An **arrow function** has no \`this\` of its own. It uses the \`this\` of the place where it was **written**. The arrows in the starter were written inside \`makeStopwatch\`, which was called as a plain function, so \`this\` there is \`undefined\` (code in a module runs in strict mode), and \`this.laps\` throws a TypeError.

So methods that read their object must not be arrows. Inside a method, the opposite is true: the callback passed to \`filter\` is called by \`filter\` as a plain function, so a \`function\` callback gets \`this\` as \`undefined\` again. An arrow callback is exactly right there, because it borrows the \`this\` of \`slowLaps\`, which is the stopwatch.

A short rule that covers most code: **methods as methods, callbacks as arrows.**`,
  alternative: {
    code: `function makeStopwatch(target) {
  const watch = {
    target,
    laps: [],
    total: 0,
    lap: (seconds) => {
      watch.laps.push(seconds);
      watch.total += seconds;
    },
    summary: () => \`\${watch.laps.length} laps, \${watch.total} s\`,
    slowLaps: () => watch.laps.filter((seconds) => seconds > watch.target),
  };
  return watch;
}

${DRIVER}`,
    note: "Avoid this altogether: store the object in a variable and let every function refer to it by name. The arrows then work because they read watch through the closure, not through this.",
  },
});
