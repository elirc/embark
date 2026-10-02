import { defineChallenge } from "@/lib/content/define";

const calls = [0, 100, 200, 1000];
const stream = [0, 250, 500, 750, 1000];

export default defineChallenge({
  id: "debounce-runs",
  track: "the-dom",
  title: "When does a debounced function run?",
  difficulty: "hard",
  access: "pro",
  concepts: ["timers", "events", "arrays", "loops", "conditionals"],
  statement: `A search box fires an \`input\` event on every key press, but searching on each one is wasteful. **Debouncing** waits for the typing to pause: each call starts a timer with \`setTimeout\` for \`wait\` milliseconds, and a new call cancels that timer with \`clearTimeout\` and starts a fresh one.

Calls that come less than \`wait\` ms apart form a **burst**. A new burst starts with the first call, or with a call that comes \`wait\` ms or more after the call before it. A call that comes exactly \`wait\` ms later is too late to cancel the timer: the timer has just finished.

Write \`debounceRuns(times, wait, mode)\`. \`times\` lists the moments of each call in milliseconds, from earliest to latest. Return the moments when the real function runs, in order, for one of three modes:

| \`mode\` | The function runs |
| --- | --- |
| \`"trailing"\` | \`wait\` ms after the **last** call of each burst |
| \`"leading"\` | at the moment of the **first** call of each burst |
| \`"both"\` | at the first call of each burst, and also \`wait\` ms after its last call if the burst had more than one call |

| Call | Returns |
| --- | --- |
| \`debounceRuns([0, 100, 200, 1000], 300, "trailing")\` | \`[500, 1300]\` |
| \`debounceRuns([0, 100, 200, 1000], 300, "leading")\` | \`[0, 1000]\` |
| \`debounceRuns([0, 100, 200, 1000], 300, "both")\` | \`[0, 500, 1000]\` |

In the first example, the calls at 0, 100 and 200 are one burst, so the timer started at 200 finishes at 500. The call at 1000 is a burst of its own.`,
  functionName: "debounceRuns",
  starter: `function debounceRuns(times, wait, mode) {
  const runs = [];
  // This runs wait ms after every call, as if no timer were ever cancelled.
  // Work out where each burst starts and ends, and use mode.
  for (let i = 0; i < times.length; i++) {
    runs.push(times[i] + wait);
  }
  return runs;
}
`,
  visibleTests: [
    { args: [calls, 300, "trailing"], expected: [500, 1300] },
    { args: [calls, 300, "leading"], expected: [0, 1000] },
    { args: [calls, 300, "both"], expected: [0, 500, 1000] },
  ],
  hiddenTests: [
    { args: [[], 300, "trailing"], expected: [], label: "no calls at all" },
    {
      args: [[0, 300, 600], 300, "trailing"],
      expected: [300, 600, 900],
      label: "a call exactly wait ms later is too late to cancel",
    },
    {
      args: [stream, 300, "leading"],
      expected: [0],
      label: "a steady stream of calls is one long burst",
    },
    {
      args: [stream, 300, "trailing"],
      expected: [1300],
      label: "the same stream runs once, after the last call",
    },
    { args: [[50], 200, "both"], expected: [50], label: "a single call runs once, at once" },
    {
      args: [[0, 100, 500, 600], 200, "both"],
      expected: [0, 300, 500, 800],
      label: "two bursts of two calls",
    },
  ],
  solution: `function debounceRuns(times, wait, mode) {
  const runs = [];
  for (let i = 0; i < times.length; i++) {
    const startsBurst = i === 0 || times[i] - times[i - 1] >= wait;
    const endsBurst = i === times.length - 1 || times[i + 1] - times[i] >= wait;
    if (startsBurst && mode !== "trailing") {
      runs.push(times[i]);
    }
    if (endsBurst && (mode === "trailing" || (mode === "both" && !startsBurst))) {
      runs.push(times[i] + wait);
    }
  }
  return runs;
}
`,
  explanation: `Everything depends on two questions about each call, both answered by looking at its neighbours:

- **Does it start a burst?** Yes if it is the first call, or if the gap since the call before is at least \`wait\`.
- **Does it end a burst?** Yes if it is the last call, or if the gap to the next call is at least \`wait\`, because then nothing cancels its timer.

Then each mode is one rule. \`"leading"\` and \`"both"\` run at the start of a burst. \`"trailing"\` runs \`wait\` ms after the end. \`"both"\` adds the trailing run only when the call that ends the burst did not also start it, which is exactly "the burst had more than one call".

\`times[i - 1]\` is never read when \`i\` is 0, and \`times[i + 1]\` is never read for the last call: \`||\` stops as soon as its left side is \`true\`.

The runs come out in order without sorting. A trailing run at \`times[i] + wait\` is never later than the next call, since that call came at least \`wait\` ms later.

Which mode to pick? Trailing suits a search box: search once the user stops typing. Leading suits a button: react to the first click at once and ignore the nervous double-click after it.`,
  alternative: {
    code: `function debounceRuns(times, wait, mode) {
  const runs = [];
  let due = null; // when the waiting timer finishes, or null when none is waiting
  let burstCalls = 0;
  const timerFinishes = () => {
    if (mode === "trailing" || (mode === "both" && burstCalls > 1)) {
      runs.push(due);
    }
    due = null;
  };
  for (const t of times) {
    if (due !== null && t >= due) {
      timerFinishes();
    }
    if (due === null) {
      burstCalls = 0;
      if (mode !== "trailing") {
        runs.push(t);
      }
    }
    burstCalls++;
    due = t + wait; // clearTimeout, then setTimeout again
  }
  if (due !== null) {
    timerFinishes();
  }
  return runs;
}
`,
    note: "Simulate the timer itself: due plays the part of the setTimeout that is waiting. A call that arrives after due means the timer has already finished; otherwise the call cancels it and starts a new one. It is longer, but it mirrors the real debounce code you would write with setTimeout and clearTimeout.",
  },
});
