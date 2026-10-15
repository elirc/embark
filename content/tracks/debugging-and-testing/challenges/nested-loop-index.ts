import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "nested-loop-index",
  track: "debugging-and-testing",
  title: "The cinema with too few free seats",
  difficulty: "easy",
  access: "pro",
  concepts: ["debugging", "nested-loop", "trace-table", "array"],
  statement: `A cinema's seat map is an array of rows; each row is an array of seats, where \`0\` is free and \`1\` is taken. Rows can have different lengths. \`freeSeats(hall)\` should return how many seats are free in the whole hall.

\`\`\`js
freeSeats([
  [0, 1, 1],
  [1, 0, 0],
]); // 3
\`\`\`

The box office says the count is often wrong, but not always: a hall with one row of one seat is fine. For the hall above the starter says \`6\`. Find the bug and fix it.

Before changing anything, make a small **trace table** for the example above: one line per pass of the inner loop, with columns for \`row\`, \`seat\` and the value the code reads. Which seats does the code really look at?

| Call | Returns |
| --- | --- |
| \`freeSeats([[0, 1, 1], [1, 0, 0]])\` | \`3\` |
| \`freeSeats([[0]])\` | \`1\` |
| \`freeSeats([[1, 0], [0, 0], [0]])\` | \`4\` |`,
  functionName: "freeSeats",
  starter: `function freeSeats(hall) {
  let free = 0;
  // 1. The outer loop picks a row, the inner loop picks a seat in that row.
  // 2. Check which index each loop variable belongs to, and which ones the
  //    code actually uses to read a seat.
  for (let row = 0; row < hall.length; row++) {
    for (let seat = 0; seat < hall[row].length; seat++) {
      if (hall[row][row] === 0) {
        free++;
      }
    }
  }
  return free;
}
`,
  visibleTests: [
    { args: [[[0, 1, 1], [1, 0, 0]]], expected: 3 },
    { args: [[[0]]], expected: 1 },
    { args: [[[1, 0], [0, 0], [0]]], expected: 4 },
  ],
  hiddenTests: [
    { args: [[]], expected: 0, label: "an empty hall" },
    { args: [[[], [0, 0]]], expected: 2, label: "a row with no seats" },
    { args: [[[1, 1], [1, 1]]], expected: 0, label: "a full hall" },
    { args: [[[0, 1], [1, 0]]], expected: 2, label: "free seats off the diagonal" },
    { args: [[[1, 0, 0, 0, 0]]], expected: 4, label: "one long row" },
    { args: [[[0], [0], [0], [1]]], expected: 3, label: "many short rows" },
  ],
  solution: `function freeSeats(hall) {
  let free = 0;
  for (let row = 0; row < hall.length; row++) {
    for (let seat = 0; seat < hall[row].length; seat++) {
      if (hall[row][seat] === 0) {
        free++;
      }
    }
  }
  return free;
}
`,
  explanation: `The inner loop counts with \`seat\`, but the code reads \`hall[row][row]\`. So for every seat in a row it looks at the **same** seat: the one where the row number and seat number happen to be equal (the diagonal). In the first example it reads \`hall[0][0]\` three times for row 0 and \`hall[1][1]\` three times for row 1; both are \`0\`, so it counts 6 free seats instead of 3. When the diagonal index does not exist, it reads \`undefined\`, which is never \`0\`.

That explains why one-seat halls work: \`hall[0][0]\` is the only seat, and \`row\` and \`seat\` are both \`0\`. Bugs that hide in the simplest test are the reason to test more than one shape of input.

A trace table finds this in a minute: the column "value read" never changes while \`seat\` counts up, which is impossible if the code really used \`seat\`.

Loop variables named after what they count (\`row\`, \`seat\`) make the mismatch visible when you read \`hall[row][row]\`; with \`i\` and \`j\` it is much easier to miss.`,
  alternative: {
    code: `function freeSeats(hall) {
  let free = 0;
  for (const row of hall) {
    for (const seat of row) {
      if (seat === 0) {
        free++;
      }
    }
  }
  return free;
}
`,
    note: "for...of hands you each row and each seat directly, so there are no indexes to mix up at all.",
  },
});
