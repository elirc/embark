import { defineChallenge } from "@/lib/content/define";

const typing = [
  { at: 0, text: "c" },
  { at: 100, text: "ca" },
  { at: 250, text: "cat" },
];

const steady = [0, 100, 200, 300, 400, 500, 600, 700, 800, 900].map((at, i) => ({
  at,
  text: `k${i + 1}`,
}));

export default defineChallenge({
  id: "debounce-times",
  track: "async",
  title: "When does the debounced search run?",
  difficulty: "medium",
  access: "pro",
  concepts: ["timers", "debounce", "callbacks", "loops"],
  statement: `A search box should not send a request on every key press. A **debounced** function waits until the typing stops: each key press restarts a timer of \`wait\` milliseconds, and only when the timer runs out does the search run, with the latest text.

That has one problem: someone who never stops typing never gets results. So there is a second limit, \`maxWait\`: once a burst of typing has started, the search runs **at most** \`maxWait\` milliseconds after the first press of the burst, even if the typing goes on.

Write \`debounceTimes(presses, wait, maxWait)\`, which works out on paper when the search runs. \`presses\` is a list of \`{ at, text }\` objects, sorted by time \`at\` in milliseconds. \`maxWait\` is a number, or \`null\` for no limit. Return a list of \`{ at, text }\` objects: the time of each search and the text it uses.

The rules:

1. A press with no burst running starts a new burst.
2. A burst runs its search at the earlier of two times: \`wait\` after its latest press, and \`maxWait\` after its first press (if \`maxWait\` is not \`null\`).
3. The search uses the text of the latest press **before** it runs. A press at exactly the moment the search is due comes too late: the search runs first, and that press starts the next burst.

| Call | Returns |
| --- | --- |
| \`debounceTimes([{ at: 0, text: "c" }, { at: 100, text: "ca" }, { at: 250, text: "cat" }], 300, null)\` | \`[{ at: 550, text: "cat" }]\` |
| \`debounceTimes([{ at: 0, text: "a" }, { at: 400, text: "ab" }], 300, null)\` | \`[{ at: 300, text: "a" }, { at: 700, text: "ab" }]\` |
| ten presses, one every 100 ms from 0 to 900, \`wait\` 300, \`maxWait\` 500 | searches at \`500\` (with the press at 400) and \`1000\` (with the press at 900) |`,
  functionName: "debounceTimes",
  starter: `function debounceTimes(presses, wait, maxWait) {
  const searches = [];
  // 1. Keep track of the current burst: when it started, its latest press
  //    time and its latest text. Start with no burst.
  // 2. For each press: if a burst is running and its search is due at or
  //    before this press, record that search and end the burst.
  //    The search is due at the earlier of (latest + wait) and (start + maxWait).
  // 3. Then let the press start a burst (if none is running) and become its latest press.
  // 4. After the loop, a burst that is still running searches at its due time.
  return searches;
}
`,
  visibleTests: [
    { args: [typing, 300, null], expected: [{ at: 550, text: "cat" }] },
    {
      args: [
        [
          { at: 0, text: "a" },
          { at: 400, text: "ab" },
        ],
        300,
        null,
      ],
      expected: [
        { at: 300, text: "a" },
        { at: 700, text: "ab" },
      ],
    },
    {
      args: [steady, 300, 500],
      expected: [
        { at: 500, text: "k5" },
        { at: 1000, text: "k10" },
      ],
    },
  ],
  hiddenTests: [
    { args: [[], 300, null], expected: [], label: "no presses at all" },
    {
      args: [[{ at: 40, text: "x" }], 200, 1000],
      expected: [{ at: 240, text: "x" }],
      label: "a single press",
    },
    {
      args: [
        [
          { at: 0, text: "a" },
          { at: 300, text: "b" },
        ],
        300,
        null,
      ],
      expected: [
        { at: 300, text: "a" },
        { at: 600, text: "b" },
      ],
      label: "a press exactly when the search is due starts a new burst",
    },
    {
      args: [
        [
          { at: 0, text: "a" },
          { at: 299, text: "b" },
        ],
        300,
        null,
      ],
      expected: [{ at: 599, text: "b" }],
      label: "a press 1 ms before the search is due restarts the wait",
    },
    {
      args: [steady, 300, null],
      expected: [{ at: 1200, text: "k10" }],
      label: "without maxWait, steady typing waits until the end",
    },
    {
      args: [
        [
          { at: 10, text: "p" },
          { at: 10, text: "pa" },
          { at: 10, text: "pan" },
        ],
        100,
        null,
      ],
      expected: [{ at: 110, text: "pan" }],
      label: "presses at the same moment: the last one wins",
    },
    {
      args: [
        [
          { at: 0, text: "a" },
          { at: 50, text: "b" },
          { at: 90, text: "c" },
          { at: 500, text: "d" },
        ],
        200,
        100,
      ],
      expected: [
        { at: 100, text: "c" },
        { at: 600, text: "d" },
      ],
      label: "maxWait shorter than wait",
    },
    {
      args: [
        [
          { at: 0, text: "a" },
          { at: 250, text: "b" },
          { at: 500, text: "c" },
          { at: 700, text: "d" },
        ],
        300,
        500,
      ],
      expected: [
        { at: 500, text: "b" },
        { at: 1000, text: "d" },
      ],
      label: "the maxWait deadline lands exactly on a press",
    },
  ],
  solution: `function debounceTimes(presses, wait, maxWait) {
  const searches = [];
  let start = null; // when the current burst began, or null when idle
  let latest = 0;
  let text = "";

  const dueAt = () => {
    const quiet = latest + wait;
    return maxWait === null ? quiet : Math.min(quiet, start + maxWait);
  };

  for (const press of presses) {
    if (start !== null && press.at >= dueAt()) {
      searches.push({ at: dueAt(), text });
      start = null;
    }
    if (start === null) {
      start = press.at;
    }
    latest = press.at;
    text = press.text;
  }
  if (start !== null) {
    searches.push({ at: dueAt(), text });
  }
  return searches;
}
`,
  explanation: `Debouncing is easiest to reason about as a small machine with two states: **idle**, or **in a burst**. In a burst you only need three facts: when the burst started, the time of its latest press and its latest text.

From those facts, the moment the search is due is one formula: the earlier of \`latest + wait\` (the typing went quiet) and \`start + maxWait\` (the burst has gone on long enough). Every new press inside the burst moves \`latest\`, so the quiet deadline moves with it, but the \`maxWait\` deadline stays put.

Each press asks one question first: "has the current search already happened by now?". The comparison is \`>=\`, not \`>\`: rule 3 says a press arriving exactly when the search is due is too late to change it. Getting that boundary wrong is the classic bug, and two hidden tests sit on it.

After the last press nothing else can arrive, so a burst that is still running searches at its due time.

In a real page, the same machine runs on timers: each press calls \`clearTimeout\` and starts a new \`setTimeout(search, wait)\`, and a second timer handles \`maxWait\`. Working it out on paper first, as here, makes those timers much easier to get right.`,
  alternative: {
    code: `function debounceTimes(presses, wait, maxWait) {
  const searches = [];
  let i = 0;
  while (i < presses.length) {
    const start = presses[i].at;
    const limit = maxWait === null ? Infinity : start + maxWait;
    let last = i;
    // Take presses into this burst while they come before its search is due.
    while (
      last + 1 < presses.length &&
      presses[last + 1].at < Math.min(presses[last].at + wait, limit)
    ) {
      last++;
    }
    searches.push({ at: Math.min(presses[last].at + wait, limit), text: presses[last].text });
    i = last + 1;
  }
  return searches;
}
`,
    note: "Group the presses into bursts instead: an inner loop keeps adding the next press while it arrives before the burst's search is due, and each burst then yields one search with its last press's text.",
  },
});
