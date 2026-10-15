import { defineChallenge } from "@/lib/content/define";

/** 100,000 meetings spread over a long day, with lots of overlap. */
function busyDay(): [number, number][] {
  const meetings: [number, number][] = [];
  for (let i = 0; i < 100_000; i += 1) {
    const start = (i * 7_919) % 500_000;
    meetings.push([start, start + 30 + ((i * 31) % 400)]);
  }
  return meetings;
}

function rooms(meetings: [number, number][]): number {
  const events: [number, number][] = [];
  for (const [s, e] of meetings) {
    events.push([s, 1], [e, -1]);
  }
  events.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let open = 0;
  let most = 0;
  for (const [, change] of events) {
    open += change;
    most = Math.max(most, open);
  }
  return most;
}

const BUSY = busyDay();

const DRIVER = `// The tests call roomsReport. Leave it as it is.
// spec is a list of meetings, or { busyMeetings }: that many overlapping
// meetings spread over a long day, built here so the test itself stays small.
function roomsReport(spec) {
  let meetings = spec;
  if (!Array.isArray(spec)) {
    meetings = [];
    for (let i = 0; i < spec.busyMeetings; i++) {
      const start = (i * 7919) % 500000;
      meetings.push([start, start + 30 + ((i * 31) % 400)]);
    }
  }
  return roomsNeeded(meetings);
}
`;

export default defineChallenge({
  id: "rooms-needed",
  track: "algorithms",
  title: "How many rooms?",
  difficulty: "medium",
  access: "pro",
  concepts: ["array-sort", "two-pointers", "time-complexity", "compare-function"],
  statement: `An office books meetings as \`[start, end]\` pairs of minutes. A room is busy from \`start\` up to, but not including, \`end\`: a meeting that ends at 10 frees its room for one that starts at 10. Write \`roomsNeeded(meetings)\` that returns the fewest rooms that can hold every meeting.

| Call | Returns |
| --- | --- |
| \`roomsReport([[0, 30], [5, 10], [15, 20]])\` | \`2\` |
| \`roomsReport([[7, 10], [2, 4]])\` | \`1\` |
| \`roomsReport([[0, 10], [10, 20], [5, 15]])\` | \`2\` |

The starter includes \`roomsReport(spec)\`, which passes a list of meetings to your function, or builds a big one for the largest test. The tests call \`roomsReport\`. Leave it as it is.

The answer is the largest number of meetings going on at the same moment.

Constraints: up to 100,000 meetings; every \`start\` is smaller than its \`end\`. Comparing every meeting with every other is O(n²): too slow for the largest hidden test. Aim for **O(n log n)**: sort the start times and the end times separately, then walk through both lists with two pointers.`,
  functionName: "roomsReport",
  starter: `function roomsNeeded(meetings) {
  // 1. Make a sorted list of start times and a sorted list of end times.
  // 2. Walk the starts in order with one pointer, and keep a second pointer
  //    into the ends: if the earliest end not yet used is at or before this
  //    start, a room has been freed and can be reused; otherwise open a new room.
  // This counts, for each meeting, how many others overlap its start: O(n²),
  // and it treats a meeting that ends exactly at a start as still running.
  let most = 0;
  for (const [start] of meetings) {
    let busy = 0;
    for (const [s, e] of meetings) {
      if (s <= start && start <= e) {
        busy++;
      }
    }
    most = Math.max(most, busy);
  }
  return most;
}

${DRIVER}`,
  visibleTests: [
    { args: [[[0, 30], [5, 10], [15, 20]]], expected: 2 },
    { args: [[[7, 10], [2, 4]]], expected: 1 },
    { args: [[[0, 10], [10, 20], [5, 15]]], expected: 2 },
  ],
  hiddenTests: [
    { args: [[]], expected: 0, label: "no meetings" },
    { args: [[[1, 2]]], expected: 1, label: "one meeting" },
    { args: [[[0, 5], [0, 5], [0, 5]]], expected: 3, label: "three at exactly the same time" },
    { args: [[[0, 5], [5, 10], [10, 15]]], expected: 1, label: "back to back all day" },
    { args: [[[1, 100], [2, 3], [4, 5], [6, 7]]], expected: 2, label: "one long meeting and short ones inside it" },
    { args: [[[9, 12], [1, 4], [3, 10], [2, 6], [11, 13]]], expected: 3, label: "unsorted input" },
    { args: [{ busyMeetings: 100_000 }], expected: rooms(BUSY), label: "100,000 meetings (too slow at O(n²))" },
  ],
  solution: `function roomsNeeded(meetings) {
  const starts = meetings.map((m) => m[0]).sort((a, b) => a - b);
  const ends = meetings.map((m) => m[1]).sort((a, b) => a - b);
  let rooms = 0;
  let freed = 0; // pointer into ends
  for (const start of starts) {
    if (ends[freed] <= start) {
      freed++; // reuse a room that is free by now
    } else {
      rooms++;
    }
  }
  return rooms;
}

${DRIVER}`,
  explanation: `Which meeting a room held does not matter, only **how many** are running at each moment. So the start and end times can be sorted separately, which loses the pairing on purpose.

Walk through the starts in time order. At each start, look at the earliest end not yet used:

- if it is at or before this start, some meeting has finished and its room is free: reuse it (\`freed++\`);
- otherwise every room is still busy, so open a new one (\`rooms++\`).

The \`<=\` is the half-open rule: a meeting ending at 10 frees its room for one starting at 10. Writing \`<\` is the classic mistake, and the back-to-back test catches it.

Sorting is O(n log n); the walk is O(n). The starter compares every meeting with every other: for 100,000 meetings that is 10 billion checks.

A neat way to see why this works: every start adds one either to \`rooms\` or to \`freed\`, so \`rooms\` is the number of meetings started so far minus the ends used up, which is never less than the number of meetings running. And at the moment a new room is opened, every meeting that has already ended has been used up (the earliest unused end is still in the future), so \`rooms\` is then **exactly** the number running. \`rooms\` only grows at such moments, so it ends at the largest overlap.`,
  alternative: {
    code: `function roomsNeeded(meetings) {
  const events = [];
  for (const [start, end] of meetings) {
    events.push([start, 1], [end, -1]);
  }
  // By time; at the same time, an end (-1) comes before a start (+1).
  events.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let running = 0;
  let most = 0;
  for (const [, change] of events) {
    running += change;
    most = Math.max(most, running);
  }
  return most;
}

${DRIVER}`,
    note: "A sweep line: turn every meeting into a +1 event at its start and a -1 event at its end, sort them by time with ends first on ties, and track the running total. Its highest value is the answer.",
  },
});
