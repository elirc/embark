import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "busiest-stretch",
  track: "algorithms",
  title: "The busiest stretch",
  difficulty: "easy",
  access: "pro",
  concepts: ["sliding-window", "arrays", "big-o", "loops"],
  statement: `A museum counts its visitors every day. The planning team wants the busiest stretch of \`days\` days in a row. Write \`busiestStretch(visits, days)\` that returns the largest total of \`days\` **consecutive** numbers in \`visits\`.

| Call | Returns | Why |
| --- | --- | --- |
| \`busiestStretch([4, 2, 7, 1, 8, 3], 2)\` | \`11\` | \`8 + 3\` |
| \`busiestStretch([4, 2, 7, 1, 8, 3], 3)\` | \`16\` | \`7 + 1 + 8\` |
| \`busiestStretch([5], 1)\` | \`5\` | the only stretch |

Constraints:

- \`visits\` holds whole numbers from 0 upwards, and has up to 10,000 of them.
- \`days\` is at least 1 and at most \`visits.length\`.

The starter adds up every stretch from scratch, and it has a bug as well. Fix the bug, then aim for a version that does a **constant** amount of work per day, however large \`days\` is.`,
  functionName: "busiestStretch",
  starter: `function busiestStretch(visits, days) {
  let best = 0;
  for (let start = 0; start + days < visits.length; start += 1) {
    let total = 0;
    for (let i = start; i < start + days; i += 1) {
      total += visits[i];
    }
    best = Math.max(best, total);
  }
  return best;
}
`,
  visibleTests: [
    { args: [[4, 2, 7, 1, 8, 3], 2], expected: 11 },
    { args: [[4, 2, 7, 1, 8, 3], 3], expected: 16 },
    { args: [[5], 1], expected: 5 },
  ],
  hiddenTests: [
    { args: [[3, 3, 3, 3], 4], expected: 12, label: "the stretch is the whole list" },
    { args: [[0, 0, 0], 2], expected: 0, label: "no visitors at all" },
    { args: [[1, 9, 1, 9, 1], 1], expected: 9, label: "stretches of one day" },
    { args: [[2, 1, 0, 0, 9, 9], 2], expected: 18, label: "the busiest stretch is at the end" },
    {
      args: [[50, 10, 10, 10, 10, 10, 10, 45], 3],
      expected: 70,
      label: "a big day at the start",
    },
  ],
  solution: `function busiestStretch(visits, days) {
  let total = 0;
  for (let i = 0; i < days; i += 1) {
    total += visits[i];
  }
  let best = total;
  for (let i = days; i < visits.length; i += 1) {
    total += visits[i] - visits[i - days];
    best = Math.max(best, total);
  }
  return best;
}
`,
  explanation: `The starter's loop condition was \`start + days < visits.length\`. The last stretch starts at \`visits.length - days\`, where \`start + days\` **equals** the length, so it was never checked: an [off-by-one error](/reference/off-by-one-error). With one day of data and \`days\` equal to 1, no stretch was checked at all.

Even with \`<=\`, re-adding every stretch is slow: about \`(n - days + 1) × days\` additions, which grows like O(n²) when \`days\` is about half of n.

Two neighbouring stretches share almost every day. Moving the stretch one step to the right **adds** the day that comes in at the right and **removes** the day that drops out at the left. That is a [sliding window](/reference/sliding-window): a fixed-size range that moves along the list, keeping its total up to date in one step per move.

1. Add up the first \`days\` numbers: that is the first window and the best so far.
2. For each next position \`i\`, add \`visits[i]\` and subtract \`visits[i - days]\`, the day that just left the window.
3. Keep the largest total seen.

**Complexity:** each day is added once and subtracted at most once, so the time is O(n) whatever \`days\` is, and the extra memory is O(1).`,
  alternative: {
    code: `function busiestStretch(visits, days) {
  const before = [0];
  for (let i = 0; i < visits.length; i += 1) {
    before.push(before[i] + visits[i]);
  }
  let best = 0;
  for (let start = 0; start + days <= visits.length; start += 1) {
    best = Math.max(best, before[start + days] - before[start]);
  }
  return best;
}
`,
    note: "Prefix sums: before[k] is the total of the first k days, so any stretch total is one subtraction, before[end] - before[start]. Also O(n) time, but it uses O(n) extra memory for the array. Prefix sums pay off when you must answer many different range questions about the same list.",
  },
});
