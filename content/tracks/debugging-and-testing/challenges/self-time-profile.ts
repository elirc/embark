import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// The tests call tryProfile. Leave it as it is.
function tryProfile(events) {
  try {
    return profile(events);
  } catch (error) {
    return \`error: \${error.message}\`;
  }
}
`;

const e = (t: number, type: "enter" | "exit", fn: string) => ({ t, type, fn });

const page = [
  e(0, "enter", "main"),
  e(2, "enter", "parse"),
  e(5, "exit", "parse"),
  e(5, "enter", "render"),
  e(9, "exit", "render"),
  e(10, "exit", "main"),
];

export default defineChallenge({
  id: "self-time-profile",
  track: "debugging-and-testing",
  title: "Where did the time go?",
  difficulty: "hard",
  access: "pro",
  concepts: ["time-complexity", "call-stack", "stack-frame", "stack", "map-collection"],
  statement: `A **profiler** records when each function starts and finishes, so you can see which one makes a page slow. Write \`profile(events)\` that turns such a recording into a report.

Each event is \`{ t, type, fn }\`: a time in ms, \`"enter"\` or \`"exit"\`, and a function name. Events are in time order, and they follow the call stack: a function can only exit when it is the one on top.

For each function, report \`{ fn, calls, total, self }\`:

- \`calls\`: how many times it was entered;
- \`self\`: the time it spent **on top** of the stack, actually running its own code;
- \`total\`: the time it spent **anywhere** on the stack, its own code plus everything it called. A recursive function that is on the stack several times at once counts that time **once**.

Sort the report by \`self\`, largest first; for equal \`self\`, by name in alphabetical order (\`<\`).

A bad recording throws an \`Error\`:

- an exit that does not match the function on top (or comes with an empty stack): \`"Unexpected exit of <fn> at <t>"\`;
- a function still on the stack after the last event: \`"<fn> never exited"\` (the one on top).

The starter includes \`tryProfile(events)\`, which returns your report, or \`"error: <message>"\`. The tests call \`tryProfile\`. Leave it as it is.

\`\`\`js
tryProfile([
  { t: 0, type: "enter", fn: "main" },
  { t: 2, type: "enter", fn: "parse" },
  { t: 5, type: "exit", fn: "parse" },
  { t: 5, type: "enter", fn: "render" },
  { t: 9, type: "exit", fn: "render" },
  { t: 10, type: "exit", fn: "main" },
]);
// [
//   { fn: "render", calls: 1, total: 4, self: 4 },
//   { fn: "main", calls: 1, total: 10, self: 3 },
//   { fn: "parse", calls: 1, total: 3, self: 3 },
// ]
\`\`\``,
  functionName: "tryProfile",
  starter: `function profile(events) {
  // 1. Keep a stack of the functions that are running, and a Map of
  //    fn -> { fn, calls, total, self }.
  // 2. Between one event and the next, time passes: give it to the self time
  //    of the function on top, and to the total of every DIFFERENT function
  //    on the stack (count a recursive function once).
  // 3. Then apply the event: enter pushes and counts a call; exit must match
  //    the top of the stack, then pops.
  // 4. After the last event the stack must be empty. Then sort the report.
  // This counts each call's own length as both total and self.
  const report = new Map();
  const starts = [];
  for (const event of events) {
    if (event.type === "enter") {
      starts.push(event);
    } else {
      const start = starts.pop();
      const entry = report.get(event.fn) ?? { fn: event.fn, calls: 0, total: 0, self: 0 };
      entry.calls++;
      entry.total += event.t - start.t;
      entry.self += event.t - start.t;
      report.set(event.fn, entry);
    }
  }
  return [...report.values()];
}

${DRIVER}`,
  visibleTests: [
    {
      args: [page],
      expected: [
        { fn: "render", calls: 1, total: 4, self: 4 },
        { fn: "main", calls: 1, total: 10, self: 3 },
        { fn: "parse", calls: 1, total: 3, self: 3 },
      ],
    },
    {
      args: [[e(0, "enter", "fib"), e(1, "enter", "fib"), e(3, "exit", "fib"), e(3, "enter", "fib"), e(4, "exit", "fib"), e(6, "exit", "fib")]],
      expected: [{ fn: "fib", calls: 3, total: 6, self: 6 }],
    },
  ],
  hiddenTests: [
    { args: [[]], expected: [], label: "an empty recording" },
    {
      args: [[e(0, "enter", "a"), e(1, "exit", "b")]],
      expected: "error: Unexpected exit of b at 1",
      label: "an exit that does not match the top of the stack",
    },
    {
      args: [[e(0, "enter", "a"), e(4, "exit", "a"), e(5, "exit", "a")]],
      expected: "error: Unexpected exit of a at 5",
      label: "an exit with nothing on the stack",
    },
    {
      args: [[e(0, "enter", "main"), e(1, "enter", "load")]],
      expected: "error: load never exited",
      label: "a function that never exits",
    },
    {
      args: [
        [
          e(0, "enter", "a"),
          e(1, "enter", "b"),
          e(2, "enter", "a"),
          e(5, "exit", "a"),
          e(6, "exit", "b"),
          e(8, "exit", "a"),
        ],
      ],
      expected: [
        { fn: "a", calls: 2, total: 8, self: 6 },
        { fn: "b", calls: 1, total: 5, self: 2 },
      ],
      label: "indirect recursion: a calls b calls a",
    },
    {
      args: [
        [
          e(10, "enter", "x"),
          e(12, "exit", "x"),
          e(20, "enter", "y"),
          e(22, "exit", "y"),
          e(30, "enter", "x"),
          e(31, "exit", "x"),
        ],
      ],
      expected: [
        { fn: "x", calls: 2, total: 3, self: 3 },
        { fn: "y", calls: 1, total: 2, self: 2 },
      ],
      label: "gaps with nothing running count for nobody",
    },
    {
      args: [[e(0, "enter", "zeta"), e(2, "exit", "zeta"), e(2, "enter", "alpha"), e(4, "exit", "alpha"), e(4, "enter", "mid"), e(4, "exit", "mid")]],
      expected: [
        { fn: "alpha", calls: 1, total: 2, self: 2 },
        { fn: "zeta", calls: 1, total: 2, self: 2 },
        { fn: "mid", calls: 1, total: 0, self: 0 },
      ],
      label: "ties are sorted by name, and a call can take no time",
    },
  ],
  solution: `function profile(events) {
  const stack = [];
  const report = new Map();
  let previous = null;

  for (const event of events) {
    if (previous !== null && stack.length > 0) {
      const passed = event.t - previous;
      report.get(stack[stack.length - 1]).self += passed;
      for (const fn of new Set(stack)) {
        report.get(fn).total += passed;
      }
    }
    previous = event.t;

    if (event.type === "enter") {
      if (!report.has(event.fn)) {
        report.set(event.fn, { fn: event.fn, calls: 0, total: 0, self: 0 });
      }
      report.get(event.fn).calls++;
      stack.push(event.fn);
    } else {
      if (stack.length === 0 || stack[stack.length - 1] !== event.fn) {
        throw new Error(\`Unexpected exit of \${event.fn} at \${event.t}\`);
      }
      stack.pop();
    }
  }

  if (stack.length > 0) {
    throw new Error(\`\${stack[stack.length - 1]} never exited\`);
  }
  return [...report.values()].sort((a, b) => b.self - a.self || (a.fn < b.fn ? -1 : 1));
}

${DRIVER}`,
  explanation: `The report comes from replaying the recording against a **call stack**. Between two events, nothing changes: the same functions are on the stack for the whole gap. So the solution hands out each gap of time before applying the next event:

- the function **on top** gets it as \`self\` time: it was the one running;
- **every different** function on the stack gets it as \`total\` time: each was waiting for the work to come back. \`new Set(stack)\` counts a recursive function once, however many frames it has.

Adding up each call's own length, as the starter does, double-counts recursion: \`fib\` has three calls lasting 6, 2 and 1 ms, which would claim 9 ms of a 6 ms recording. And it gives callers credit for their callees' time as \`self\`.

Validation happens as the events are applied: an exit must match the top of the stack, and the stack must be empty at the end. A profiler that quietly accepts a broken recording produces numbers nobody should trust.

The sort uses \`||\`: when \`b.self - a.self\` is \`0\` (a tie), the name comparison decides.

The "self" column is usually the most useful one in real profilers: a function with a large \`total\` but small \`self\` is only slow because of what it calls, so the fix belongs somewhere else.`,
  alternative: {
    code: `function profile(events) {
  const frames = []; // { fn, start, child }: child = time spent in calls made by this frame
  const stats = {};
  const onStack = {}; // fn -> number of its frames on the stack right now
  const outermostStart = {};

  for (const { t, type, fn } of events) {
    if (type === "enter") {
      stats[fn] = stats[fn] ?? { fn, calls: 0, total: 0, self: 0 };
      stats[fn].calls++;
      onStack[fn] = (onStack[fn] ?? 0) + 1;
      if (onStack[fn] === 1) {
        outermostStart[fn] = t;
      }
      frames.push({ fn, start: t, child: 0 });
    } else {
      const frame = frames[frames.length - 1];
      if (frame === undefined || frame.fn !== fn) {
        throw new Error(\`Unexpected exit of \${fn} at \${t}\`);
      }
      frames.pop();
      const length = t - frame.start;
      stats[fn].self += length - frame.child;
      if (frames.length > 0) {
        frames[frames.length - 1].child += length;
      }
      onStack[fn]--;
      if (onStack[fn] === 0) {
        stats[fn].total += t - outermostStart[fn];
      }
    }
  }
  if (frames.length > 0) {
    throw new Error(\`\${frames[frames.length - 1].fn} never exited\`);
  }
  return Object.values(stats).sort((a, b) => b.self - a.self || (a.fn < b.fn ? -1 : 1));
}

${DRIVER}`,
    note: "Work per call instead of per gap: each frame remembers when it started and how long its own calls took, so self is its length minus that. total is measured from the outermost frame of a function to the moment its last frame leaves the stack, which counts recursion once.",
  },
});
