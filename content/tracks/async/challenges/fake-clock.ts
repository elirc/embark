import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// The tests call runClock. Leave everything below as it is.
// Each step is one of:
//   ["timeout", name, ms, actions]   set a timeout called name
//   ["interval", name, ms, actions]  set an interval called name
//   ["clear", name]                  clear the timer called name
//   ["tick", ms]                     move the clock forward
// actions is optional. When a timer fires it logs "<name>@<time>", then runs
// its actions (more timeout, interval and clear steps) inside the callback.
function runClock(steps) {
  const clock = makeClock();
  const ids = {};
  const log = [];
  const run = (step) => {
    const kind = step[0];
    if (kind === "timeout" || kind === "interval") {
      const name = step[1];
      const actions = step[3] === undefined ? [] : step[3];
      const callback = () => {
        log.push(\`\${name}@\${clock.now()}\`);
        actions.forEach(run);
      };
      ids[name] =
        kind === "timeout" ? clock.setTimeout(callback, step[2]) : clock.setInterval(callback, step[2]);
    } else if (kind === "clear") {
      clock.clear(ids[step[1]]);
    } else if (kind === "tick") {
      clock.tick(step[1]);
    }
  };
  steps.forEach(run);
  return { log, now: clock.now(), ids };
}
`;

export default defineChallenge({
  id: "fake-clock",
  track: "async",
  title: "Build a fake clock",
  difficulty: "hard",
  access: "pro",
  concepts: ["timers", "intervals", "closures", "map-collection", "event-loop"],
  statement: `Tests that use real timers are slow and flaky: a test of a 5-minute reminder would take 5 minutes. Test tools replace the clock with a **fake clock** that only moves when the test tells it to. Build one.

Write \`makeClock()\`. It returns an object with these methods:

| Method | Does |
| --- | --- |
| \`now()\` | the current time in ms; it starts at \`0\` |
| \`setTimeout(callback, ms)\` | schedules \`callback\` to run once, \`ms\` after now; returns a numeric id |
| \`setInterval(callback, ms)\` | schedules \`callback\` to run every \`ms\`, first \`ms\` after now; returns an id |
| \`clear(id)\` | cancels that timer. An unknown or finished id does nothing |
| \`tick(ms)\` | moves the clock forward by \`ms\`, running every timer that falls due on the way |

The rules:

1. Ids are \`1\`, \`2\`, \`3\`, and so on, shared by timeouts and intervals. A negative \`ms\` counts as \`0\`. An interval's \`ms\` below \`1\` counts as \`1\`, so it can never fire endlessly at one moment.
2. \`tick(ms)\` runs timers in order of their due time, up to **and including** the time it moves to. While a callback runs, \`now()\` is that timer's due time. When no more timers are due, the clock stops at the new time.
3. Timers due at the same time run in the order they were **scheduled**. An interval counts as scheduled again each time it fires.
4. Callbacks may set and clear timers. A new timer that falls due before the tick ends also runs in that tick.
5. When an interval fires, its next run is due \`ms\` after this one. Work that out **before** calling the callback, so the callback can clear its own interval.

The tests call \`runClock(steps)\`, which drives your clock with a list of steps and returns the \`log\` of fired timers, the final \`now\` and the \`ids\` you handed out. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`runClock([["timeout", "a", 30], ["timeout", "b", 10], ["tick", 50]])\` | \`{ log: ["b@10", "a@30"], now: 50, ids: { a: 1, b: 2 } }\` |
| \`runClock([["interval", "beep", 20], ["tick", 70]])\` | \`{ log: ["beep@20", "beep@40", "beep@60"], now: 70, ids: { beep: 1 } }\` |
| \`runClock([["timeout", "late", 100], ["tick", 60], ["tick", 40]])\` | \`{ log: ["late@100"], now: 100, ids: { late: 1 } }\` |

Classes come in a later track, so build the clock from a function, with its state kept in variables of a closure.`,
  functionName: "runClock",
  starter: `function makeClock() {
  // 1. Keep the state in variables: the current time, the next id, a
  //    counter for scheduling order, and a Map from id to timer
  //    { due, ms, repeat, order, callback }.
  // 2. setTimeout and setInterval store a timer and return its id.
  // 3. clear deletes the timer from the Map.
  // 4. tick: work out the end time. Repeatedly find the timer with the
  //    smallest due time (ties: smallest order) that is due by the end,
  //    move the time to it, reschedule or remove it, then call it.
  //    Look again after every callback: it may have added or cleared timers.
  // 5. Finally move the time to the end.
  let time = 0;
  return {
    now: () => time,
    setTimeout: (callback, ms) => 0,
    setInterval: (callback, ms) => 0,
    clear: (id) => {},
    tick: (ms) => {
      time += ms;
    },
  };
}

${DRIVER}`,
  visibleTests: [
    {
      args: [
        [
          ["timeout", "a", 30],
          ["timeout", "b", 10],
          ["tick", 50],
        ],
      ],
      expected: { log: ["b@10", "a@30"], now: 50, ids: { a: 1, b: 2 } },
    },
    {
      args: [
        [
          ["interval", "beep", 20],
          ["tick", 70],
        ],
      ],
      expected: { log: ["beep@20", "beep@40", "beep@60"], now: 70, ids: { beep: 1 } },
    },
    {
      args: [
        [
          ["timeout", "late", 100],
          ["tick", 60],
          ["tick", 40],
        ],
      ],
      expected: { log: ["late@100"], now: 100, ids: { late: 1 } },
    },
  ],
  hiddenTests: [
    {
      args: [[["tick", 25]]],
      expected: { log: [], now: 25, ids: {} },
      label: "no timers at all",
    },
    {
      args: [
        [
          ["timeout", "x", 10],
          ["timeout", "y", 10],
          ["tick", 10],
        ],
      ],
      expected: { log: ["x@10", "y@10"], now: 10, ids: { x: 1, y: 2 } },
      label: "a tie goes to the timer scheduled first",
    },
    {
      args: [
        [
          ["timeout", "a", 5],
          ["timeout", "b", 5],
          ["clear", "a"],
          ["tick", 5],
        ],
      ],
      expected: { log: ["b@5"], now: 5, ids: { a: 1, b: 2 } },
      label: "a cleared timer never fires",
    },
    {
      args: [
        [
          ["timeout", "first", 10, [["timeout", "second", 5]]],
          ["tick", 20],
        ],
      ],
      expected: { log: ["first@10", "second@15"], now: 20, ids: { first: 1, second: 2 } },
      label: "a timer set inside a callback runs in the same tick",
    },
    {
      args: [
        [
          ["timeout", "first", 10, [["timeout", "second", 50]]],
          ["tick", 20],
          ["tick", 40],
        ],
      ],
      expected: { log: ["first@10", "second@60"], now: 60, ids: { first: 1, second: 2 } },
      label: "a timer set inside a callback counts from that callback's time",
    },
    {
      args: [
        [
          ["interval", "tock", 10],
          ["timeout", "stop", 35, [["clear", "tock"]]],
          ["tick", 100],
        ],
      ],
      expected: {
        log: ["tock@10", "tock@20", "tock@30", "stop@35"],
        now: 100,
        ids: { tock: 1, stop: 2 },
      },
      label: "another timer clears an interval",
    },
    {
      args: [
        [
          ["interval", "once", 10, [["clear", "once"]]],
          ["tick", 50],
        ],
      ],
      expected: { log: ["once@10"], now: 50, ids: { once: 1 } },
      label: "an interval that clears itself",
    },
    {
      args: [
        [
          ["interval", "i", 10],
          ["timeout", "t", 20],
          ["tick", 20],
        ],
      ],
      expected: { log: ["i@10", "t@20", "i@20"], now: 20, ids: { i: 1, t: 2 } },
      label: "an interval counts as scheduled again each time it fires",
    },
    {
      args: [
        [
          ["timeout", "now", -5],
          ["interval", "fast", 0],
          ["tick", 3],
        ],
      ],
      expected: {
        log: ["now@0", "fast@1", "fast@2", "fast@3"],
        now: 3,
        ids: { now: 1, fast: 2 },
      },
      label: "a negative timeout and a zero interval",
    },
    {
      args: [
        [
          ["clear", "ghost"],
          ["timeout", "a", 1],
          ["tick", 0],
          ["tick", 1],
        ],
      ],
      expected: { log: ["a@1"], now: 1, ids: { a: 1 } },
      label: "clearing an unknown timer and ticking by 0",
    },
  ],
  solution: `function makeClock() {
  let time = 0;
  let nextId = 1;
  let nextOrder = 0;
  const timers = new Map(); // id -> { due, ms, repeat, order, callback }

  function add(callback, ms, repeat) {
    const id = nextId;
    nextId++;
    timers.set(id, { due: time + ms, ms, repeat, order: nextOrder, callback });
    nextOrder++;
    return id;
  }

  // The id of the timer that should run next, if it is due by \`end\`; otherwise null.
  function nextDue(end) {
    let bestId = null;
    let best = null;
    for (const [id, timer] of timers) {
      const earlier =
        best === null ||
        timer.due < best.due ||
        (timer.due === best.due && timer.order < best.order);
      if (timer.due <= end && earlier) {
        bestId = id;
        best = timer;
      }
    }
    return bestId;
  }

  return {
    now: () => time,
    setTimeout: (callback, ms) => add(callback, Math.max(ms, 0), false),
    setInterval: (callback, ms) => add(callback, Math.max(ms, 1), true),
    clear: (id) => {
      timers.delete(id);
    },
    tick: (ms) => {
      const end = time + ms;
      let id = nextDue(end);
      while (id !== null) {
        const timer = timers.get(id);
        time = timer.due;
        if (timer.repeat) {
          timer.due = timer.due + timer.ms;
          timer.order = nextOrder;
          nextOrder++;
        } else {
          timers.delete(id);
        }
        timer.callback();
        id = nextDue(end);
      }
      time = end;
    },
  };
}

${DRIVER}`,
  explanation: `A fake clock is a list of timers plus a loop that always asks one question: **which timer is next, and is it due before the tick ends?**

- **State in a closure.** \`time\`, \`nextId\`, \`nextOrder\` and the \`timers\` Map live inside \`makeClock\`. The returned methods are closures over them, so every clock has its own state and nothing outside can change it.
- **Next timer.** \`nextDue\` scans every timer for the smallest due time, breaking ties with \`order\`, the scheduling counter. Using the id instead breaks rule 3: an interval keeps its id but is scheduled again every time it fires, which is why \`t@20\` comes before \`i@20\`.
- **Look again after every callback.** A callback can add or clear timers, so the loop calls \`nextDue\` again each time instead of collecting the due timers once at the start. Collecting them up front is the classic bug: it misses \`second@15\` and can run a timer that was just cleared.
- **Time moves in jumps.** Before each callback, \`time\` jumps to that timer's due time, so the callback sees the right \`now()\` and timers it sets count from there. Only at the end does \`time\` move to \`end\`.
- **Reschedule first.** An interval's next due time is set before its callback runs. Then \`clear\` inside the callback finds the timer and deletes it. Rescheduling afterwards would bring a cleared interval back to life.

\`<=\` makes the end of a tick inclusive: two ticks of 60 and 40 fire a timer due at 100, exactly like one tick of 100. The fake timers in testing libraries work the same way, with more methods around the same loop.`,
  alternative: {
    code: `function makeClock() {
  let time = 0;
  let count = 0;
  let order = 0;
  let timers = []; // { id, due, ms, repeat, order, callback }

  const add = (callback, ms, repeat) => {
    count++;
    order++;
    timers.push({ id: count, due: time + ms, ms, repeat, order, callback });
    return count;
  };

  return {
    now: () => time,
    setTimeout: (callback, ms) => add(callback, Math.max(ms, 0), false),
    setInterval: (callback, ms) => add(callback, Math.max(ms, 1), true),
    clear: (id) => {
      timers = timers.filter((timer) => timer.id !== id);
    },
    tick: (ms) => {
      const end = time + ms;
      while (true) {
        const due = timers.filter((timer) => timer.due <= end);
        if (due.length === 0) {
          break;
        }
        due.sort((a, b) => a.due - b.due || a.order - b.order);
        const timer = due[0];
        time = timer.due;
        if (timer.repeat) {
          timer.due += timer.ms;
          order++;
          timer.order = order;
        } else {
          timers = timers.filter((t) => t !== timer);
        }
        timer.callback();
      }
      time = end;
    },
  };
}

${DRIVER}`,
    note: "The same rules with an array: on every pass, filter the timers that are due, sort them by due time and then by scheduling order, and run the first. Sorting on every pass is slower than one scan, but each line reads like the rule it follows.",
  },
});
