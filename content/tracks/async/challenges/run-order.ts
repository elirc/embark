import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "run-order",
  track: "async",
  title: "Now, soon or later?",
  difficulty: "easy",
  access: "pro",
  concepts: ["event-loop", "microtasks", "timers", "arrays"],
  statement: `A short program does three kinds of thing, described here as objects:

| Step | Stands for |
| --- | --- |
| \`{ kind: "log", text: "A" }\` | \`console.log("A");\` |
| \`{ kind: "promise", text: "B" }\` | \`Promise.resolve().then(() => console.log("B"));\` |
| \`{ kind: "timeout", text: "C" }\` | \`setTimeout(() => console.log("C"), 0);\` |

Write \`runOrder(steps)\` that returns the texts in the order the program prints them.

JavaScript runs the program from top to bottom first. A promise callback goes into the **microtask queue**, and a timer callback into the **task queue**. When the program has finished, the event loop runs every microtask, then the timer callbacks. Each queue keeps its callbacks in the order they were added.

\`\`\`js
runOrder([
  { kind: "timeout", text: "C" },
  { kind: "promise", text: "B" },
  { kind: "log", text: "A" },
]);
// ["A", "B", "C"]
\`\`\``,
  functionName: "runOrder",
  starter: `function runOrder(steps) {
  // This prints in the order the lines were written.
  return steps.map((step) => step.text);
}
`,
  visibleTests: [
    {
      args: [
        [
          { kind: "timeout", text: "C" },
          { kind: "promise", text: "B" },
          { kind: "log", text: "A" },
        ],
      ],
      expected: ["A", "B", "C"],
    },
    {
      args: [
        [
          { kind: "log", text: "start" },
          { kind: "timeout", text: "timer" },
          { kind: "promise", text: "promise" },
          { kind: "log", text: "end" },
        ],
      ],
      expected: ["start", "end", "promise", "timer"],
    },
  ],
  hiddenTests: [
    { args: [[]], expected: [], label: "an empty program" },
    {
      args: [
        [
          { kind: "log", text: "one" },
          { kind: "log", text: "two" },
        ],
      ],
      expected: ["one", "two"],
      label: "only logs",
    },
    {
      args: [
        [
          { kind: "timeout", text: "t1" },
          { kind: "timeout", text: "t2" },
          { kind: "promise", text: "p1" },
          { kind: "promise", text: "p2" },
        ],
      ],
      expected: ["p1", "p2", "t1", "t2"],
      label: "each queue keeps its own order",
    },
    {
      args: [
        [
          { kind: "promise", text: "p" },
          { kind: "timeout", text: "t" },
          { kind: "log", text: "l1" },
          { kind: "promise", text: "q" },
          { kind: "log", text: "l2" },
          { kind: "timeout", text: "u" },
        ],
      ],
      expected: ["l1", "l2", "p", "q", "t", "u"],
      label: "everything mixed",
    },
  ],
  solution: `function runOrder(steps) {
  const now = [];
  const microtasks = [];
  const tasks = [];
  for (const step of steps) {
    if (step.kind === "log") {
      now.push(step.text);
    } else if (step.kind === "promise") {
      microtasks.push(step.text);
    } else {
      tasks.push(step.text);
    }
  }
  return [...now, ...microtasks, ...tasks];
}
`,
  explanation: `The solution plays the event loop with three arrays. Logs happen **now**, while the program runs. Promise callbacks wait in the microtask queue and timer callbacks in the task queue, each in the order they were added. Spread then joins the three arrays in the order the event loop empties them.

Why this order:

1. Nothing interrupts code that is already running. A callback, however ready, waits until the **call stack** is empty, so every \`log\` prints first.
2. Once the stack is empty, the event loop runs **all** the microtasks before anything else.
3. Only then does it take the next task, such as a timer callback. \`setTimeout(..., 0)\` means "as soon as possible after at least 0 ms", which is still after every microtask.

That is why \`await\` and \`.then\` callbacks come back quickly, while a timer of 0 ms always waits its turn behind them.`,
  alternative: {
    code: `function runOrder(steps) {
  const textsOf = (kind) => steps.filter((step) => step.kind === kind).map((step) => step.text);
  return [...textsOf("log"), ...textsOf("promise"), ...textsOf("timeout")];
}
`,
    note: "filter keeps the order of the array, so one filter per kind gives each queue in order. The return line reads like the rule itself: logs, then microtasks, then tasks.",
  },
});
