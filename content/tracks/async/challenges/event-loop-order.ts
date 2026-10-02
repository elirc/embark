import { defineChallenge } from "@/lib/content/define";

const v1 = [{ log: "A" }, { timeout: [{ log: "B" }] }, { microtask: [{ log: "C" }] }, { log: "D" }];

const v2 = [
  { chain: [[{ log: "1a" }], [{ log: "1b" }]] },
  { chain: [[{ log: "2a" }], [{ log: "2b" }]] },
  { microtask: [{ log: "m" }] },
];

const v3 = [
  { timeout: [{ log: "slow" }], ms: 100 },
  { timeout: [{ log: "fast" }], ms: 10 },
  { timeout: [{ log: "also fast" }], ms: 10 },
];

export default defineChallenge({
  id: "event-loop-order",
  track: "async",
  title: "Predict the event loop",
  difficulty: "hard",
  access: "pro",
  concepts: ["event-loop", "microtasks", "timers", "promise-chaining", "recursion"],
  statement: `Write \`logOrder(program)\`, a small event loop simulator. \`program\` is an array of **statements**, written as objects. Return the texts it logs, in order.

| Statement | Stands for |
| --- | --- |
| \`{ log: "A" }\` | \`console.log("A");\` |
| \`{ microtask: [...] }\` | \`queueMicrotask(() => { ... });\` |
| \`{ chain: [[...], [...]] }\` | \`Promise.resolve().then(() => { ... }).then(() => { ... });\` (one array of statements per \`then\`, one or more) |
| \`{ timeout: [...], ms: 10 }\` | \`setTimeout(() => { ... }, 10);\` (\`ms\` may be missing, which means 0) |

The \`[...]\` parts are arrays of statements too, so callbacks can log and schedule more callbacks.

The rules:

1. The program runs from top to bottom. A callback never interrupts running code: it waits in a queue.
2. \`queueMicrotask\` adds its callback to the end of the **microtask queue**.
3. In a \`chain\`, the first callback joins the microtask queue at once. Each later one joins only when the callback before it has **finished**.
4. \`setTimeout\` adds a **timer** that is due at the current time plus \`ms\`.
5. Whenever running code finishes (the program, or a timer's callback), the event loop runs microtasks from the front of the queue until it is empty, including microtasks added meanwhile.
6. Then it runs the timer that is due soonest. If several are due at the same time, the one created first goes first. The program starts at time 0, and code takes no time, so inside a timer's callback the current time is that timer's due time.

\`\`\`js
logOrder([
  { log: "A" },
  { timeout: [{ log: "B" }] },
  { microtask: [{ log: "C" }] },
  { log: "D" },
]);
// ["A", "D", "C", "B"]
\`\`\``,
  functionName: "logOrder",
  starter: `function logOrder(program) {
  const printed = [];
  // This runs every callback straight away, as if nothing ever waited.
  function run(statements) {
    for (const statement of statements) {
      if (statement.log !== undefined) {
        printed.push(statement.log);
      } else if (statement.microtask !== undefined) {
        run(statement.microtask);
      } else if (statement.chain !== undefined) {
        for (const step of statement.chain) {
          run(step);
        }
      } else if (statement.timeout !== undefined) {
        run(statement.timeout);
      }
    }
  }
  run(program);
  return printed;
}
`,
  visibleTests: [
    { args: [v1], expected: ["A", "D", "C", "B"] },
    { args: [v2], expected: ["1a", "2a", "m", "1b", "2b"] },
    { args: [v3], expected: ["fast", "also fast", "slow"] },
  ],
  hiddenTests: [
    {
      args: [
        [{ timeout: [{ log: "T1" }, { microtask: [{ log: "M" }] }] }, { timeout: [{ log: "T2" }] }],
      ],
      expected: ["T1", "M", "T2"],
      label: "microtasks run between two timers",
    },
    {
      args: [
        [
          { timeout: [{ log: "T" }] },
          { microtask: [{ log: "M1" }, { microtask: [{ log: "M2" }] }] },
        ],
      ],
      expected: ["M1", "M2", "T"],
      label: "a microtask added by a microtask still runs before the timer",
    },
    {
      args: [
        [
          { microtask: [{ log: "M" }, { timeout: [{ log: "T-late" }] }] },
          { timeout: [{ log: "T-early" }] },
        ],
      ],
      expected: ["M", "T-early", "T-late"],
      label: "a timer created in a microtask is created later",
    },
    {
      args: [
        [
          { timeout: [{ log: "A" }, { timeout: [{ log: "C" }], ms: 30 }], ms: 10 },
          { timeout: [{ log: "B" }], ms: 30 },
        ],
      ],
      expected: ["A", "B", "C"],
      label: "a timer set inside a timer counts from that timer's time",
    },
    {
      args: [[{ chain: [[{ log: "t1" }, { microtask: [{ log: "m" }] }], [{ log: "t2" }]] }]],
      expected: ["t1", "m", "t2"],
      label: "the next then joins the queue only when the step before it ends",
    },
    {
      args: [
        [
          { timeout: [{ log: "T1" }, { chain: [[{ log: "c1" }], [{ log: "c2" }]] }], ms: 5 },
          { timeout: [{ log: "T2" }], ms: 50 },
          { log: "S" },
        ],
      ],
      expected: ["S", "T1", "c1", "c2", "T2"],
      label: "a whole chain inside a timer finishes before the next timer",
    },
  ],
  solution: `function logOrder(program) {
  const printed = [];
  const microtasks = []; // functions, in the order they will run
  const timers = []; // { due, body }, in the order they were created
  let now = 0;

  function run(statements) {
    for (const statement of statements) {
      if (statement.log !== undefined) {
        printed.push(statement.log);
      } else if (statement.microtask !== undefined) {
        microtasks.push(() => run(statement.microtask));
      } else if (statement.chain !== undefined) {
        microtasks.push(() => runChain(statement.chain, 0));
      } else if (statement.timeout !== undefined) {
        const ms = statement.ms === undefined ? 0 : statement.ms;
        timers.push({ due: now + ms, body: statement.timeout });
      }
    }
  }

  function runChain(steps, index) {
    run(steps[index]);
    if (index + 1 < steps.length) {
      microtasks.push(() => runChain(steps, index + 1));
    }
  }

  function runMicrotasks() {
    while (microtasks.length > 0) {
      const next = microtasks.shift();
      next();
    }
  }

  run(program);
  runMicrotasks();
  while (timers.length > 0) {
    let soonest = 0;
    for (let i = 1; i < timers.length; i++) {
      if (timers[i].due < timers[soonest].due) {
        soonest = i;
      }
    }
    const timer = timers.splice(soonest, 1)[0];
    now = timer.due;
    run(timer.body);
    runMicrotasks();
  }
  return printed;
}
`,
  explanation: `The solution builds the real machine: a list of what has been printed, a **microtask queue** and a list of **timers**, plus the current time.

\`run(statements)\` is the call stack at work. It prints logs at once, and for everything else it only **schedules**: a microtask or the first step of a chain goes to the end of \`microtasks\`, and a timer goes into \`timers\` with its due time. Callbacks are stored as small functions (closures) that remember which statements they will run.

\`runChain\` gives the chain rule its exact meaning: it runs one step, and only then queues the next. Anything that step queued is already waiting, so it runs before the next step (\`t1\`, \`m\`, \`t2\`). Two chains take turns for the same reason (\`1a\`, \`2a\`, \`1b\`, \`2b\`).

The main part is the event loop itself:

1. Run the program, then empty the microtask queue. \`shift()\` takes from the front, and the \`while\` loop keeps going while callbacks add more.
2. While timers are left: find the one due soonest. The comparison is \`<\`, not \`<=\`, so a later timer with the same due time never wins, and timers were added in the order they were created, so ties go to the oldest. Move the clock to its due time, run it, then empty the microtask queue again.

This is why \`await\` and \`.then\` callbacks always beat a \`setTimeout(..., 0)\` that was set earlier: the microtask queue is emptied completely after every task.

The rules are a model. In a real browser code does take time, and a busy page runs timers late, so only rely on timer order when the delays are clearly different.`,
  alternative: {
    code: `function logOrder(program) {
  const printed = [];
  const microtasks = []; // { body } or { chain, step }
  const timers = [];
  let now = 0;

  const run = (statements) => {
    for (const s of statements) {
      if (s.log !== undefined) {
        printed.push(s.log);
      } else if (s.microtask !== undefined) {
        microtasks.push({ body: s.microtask });
      } else if (s.chain !== undefined) {
        microtasks.push({ chain: s.chain, step: 0 });
      } else if (s.timeout !== undefined) {
        timers.push({ due: now + (s.ms === undefined ? 0 : s.ms), body: s.timeout });
      }
    }
  };

  const runMicrotasks = () => {
    while (microtasks.length > 0) {
      const job = microtasks.shift();
      if (job.body !== undefined) {
        run(job.body);
      } else {
        run(job.chain[job.step]);
        if (job.step + 1 < job.chain.length) {
          microtasks.push({ chain: job.chain, step: job.step + 1 });
        }
      }
    }
  };

  run(program);
  runMicrotasks();
  while (timers.length > 0) {
    timers.sort((a, b) => a.due - b.due); // sort keeps equal items in their old order
    const timer = timers.shift();
    now = timer.due;
    run(timer.body);
    runMicrotasks();
  }
  return printed;
}
`,
    note: "The queue holds plain data instead of functions: a microtask is either a body to run or a chain with the index of its next step. Timers are kept in order with sort, which is stable: timers with the same due time stay in the order they were created.",
  },
});
