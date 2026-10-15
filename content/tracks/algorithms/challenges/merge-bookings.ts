import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "merge-bookings",
  track: "algorithms",
  title: "Merge room bookings",
  difficulty: "medium",
  access: "pro",
  concepts: ["sorting", "compare-functions", "intervals", "arrays"],
  statement: `A meeting room's calendar holds bookings as \`[start, end]\` pairs, in minutes after the building opens. To show when the room is busy, write \`mergeBookings(bookings)\` that combines bookings that overlap **or touch** into one, and returns the result sorted by start time.

- Two bookings touch when one ends exactly when the other starts: \`[0, 15]\` and \`[15, 20]\` become \`[0, 20]\`.
- A booking inside another disappears into it: \`[5, 100]\` and \`[20, 30]\` become \`[5, 100]\`.
- The bookings arrive in any order. Return a new array; leave the input as it was.

| Call | Returns |
| --- | --- |
| \`mergeBookings([[60, 90], [10, 30], [25, 50]])\` | \`[[10, 50], [60, 90]]\` |
| \`mergeBookings([[0, 15], [15, 20]])\` | \`[[0, 20]]\` |
| \`mergeBookings([[5, 100], [20, 30]])\` | \`[[5, 100]]\` |

Constraints: up to 10,000 bookings; every \`start\` is a whole number smaller than its \`end\`. An empty list gives \`[]\`.`,
  functionName: "mergeBookings",
  starter: `function mergeBookings(bookings) {
  const sorted = [...bookings].sort();
  const merged = [];
  for (const [start, end] of sorted) {
    const last = merged[merged.length - 1];
    if (last && start < last[1]) {
      last[1] = Math.max(last[1], end);
    } else {
      merged.push([start, end]);
    }
  }
  return merged;
}
`,
  visibleTests: [
    {
      args: [
        [
          [60, 90],
          [10, 30],
          [25, 50],
        ],
      ],
      expected: [
        [10, 50],
        [60, 90],
      ],
    },
    {
      args: [
        [
          [0, 15],
          [15, 20],
        ],
      ],
      expected: [[0, 20]],
    },
    {
      args: [
        [
          [5, 100],
          [20, 30],
        ],
      ],
      expected: [[5, 100]],
    },
  ],
  hiddenTests: [
    { args: [[]], expected: [], label: "no bookings" },
    { args: [[[3, 4]]], expected: [[3, 4]], label: "a single booking" },
    {
      args: [
        [
          [100, 200],
          [9, 20],
          [25, 30],
        ],
      ],
      expected: [
        [9, 20],
        [25, 30],
        [100, 200],
      ],
      label: "start times with different numbers of digits",
    },
    {
      args: [
        [
          [40, 50],
          [10, 20],
          [30, 45],
          [5, 12],
          [60, 70],
          [70, 80],
        ],
      ],
      expected: [
        [5, 20],
        [30, 50],
        [60, 80],
      ],
      label: "a shuffled day with overlaps and touches",
    },
    {
      args: [
        [
          [1, 10],
          [2, 3],
          [4, 5],
          [9, 12],
        ],
      ],
      expected: [[1, 12]],
      label: "one long booking covers several short ones",
    },
  ],
  solution: `function mergeBookings(bookings) {
  const sorted = [...bookings].sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const [start, end] of sorted) {
    const last = merged[merged.length - 1];
    if (last !== undefined && start <= last[1]) {
      last[1] = Math.max(last[1], end);
    } else {
      merged.push([start, end]);
    }
  }
  return merged;
}
`,
  explanation: `Once the bookings are sorted by start time, every booking that could merge with the current block comes **right after** it. So one pass is enough: compare each booking with the last merged block, and either stretch that block or start a new one.

The starter had two bugs:

- \`sort()\` with no compare function sorts items **as text**. \`[100, 200]\` turns into the text \`"100,200"\`, which comes before \`"9,20"\` because \`"1"\` comes before \`"9"\`. A [compare function](/reference/compare-function), \`(a, b) => a[0] - b[0]\`, sorts by the start number.
- \`start < last[1]\` treats touching bookings as separate. The rule says they merge, so the test is \`<=\`.

\`Math.max(last[1], end)\` matters for a booking inside a longer one: \`[2, 3]\` must not shrink \`[1, 10]\` to \`[1, 3]\`.

\`[...bookings]\` copies the outer array before sorting, because \`sort\` changes the array it is called on. The merged blocks are new pairs (\`[start, end]\`), so stretching them never changes the caller's bookings either.

**Complexity:** sorting takes O(n log n) and the merge pass O(n), so O(n log n) time in total. The copy and the result use O(n) memory.`,
  alternative: {
    code: `function mergeBookings(bookings) {
  const starts = bookings.map((b) => b[0]).sort((a, b) => a - b);
  const ends = bookings.map((b) => b[1]).sort((a, b) => a - b);
  const merged = [];
  let blockStart = starts[0];
  for (let i = 0; i < starts.length; i += 1) {
    const isLast = i === starts.length - 1;
    if (isLast || starts[i + 1] > ends[i]) {
      merged.push([blockStart, ends[i]]);
      blockStart = starts[i + 1];
    }
  }
  return merged;
}
`,
    note: "Sort the starts and the ends separately. A busy block can only finish at ends[i] when the next start comes after it: until then, some booking is still running. It never builds pairs until the end, and it shows that merging only depends on the sorted times, not on which start belongs to which end. Same O(n log n) time.",
  },
});
