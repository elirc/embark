import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "place-queens",
  track: "algorithms",
  title: "Queens that do not attack",
  difficulty: "hard",
  access: "pro",
  concepts: ["backtracking", "recursion", "pruning", "set-collection"],
  statement: `On an \`n\` by \`n\` chess board, a queen attacks every square in its row, its column and both of its diagonals. Write \`queens(n)\` that works out how to place \`n\` queens so that **no two attack each other**, and returns:

- \`count\`: how many different placements exist;
- \`first\`: the first placement in dictionary order, or \`null\` if there is none.

A placement is written as an array of \`n\` column numbers, one per row from top to bottom (each queen must be in a different row anyway). \`[1, 3, 0, 2]\` means row 0 has its queen in column 1, row 1 in column 3, and so on. Dictionary order compares the arrays number by number.

| Call | Returns |
| --- | --- |
| \`queens(4)\` | \`{ count: 2, first: [1, 3, 0, 2] }\` |
| \`queens(3)\` | \`{ count: 0, first: null }\` |
| \`queens(1)\` | \`{ count: 1, first: [0] }\` |

Constraints: \`n\` is from 1 to 11. Trying every arrangement of the columns (11! is almost 40 million, each needing a check) is far too slow for the largest hidden test. Use **backtracking** with **pruning**: place queens row by row, and never continue from a row where the new queen is already attacked.

Two squares \`(r1, c1)\` and \`(r2, c2)\` are on the same diagonal when \`r1 - c1 === r2 - c2\` or \`r1 + c1 === r2 + c2\`.`,
  functionName: "queens",
  starter: `function queens(n) {
  // 1. Keep the columns placed so far, plus Sets of used columns and used
  //    diagonals (row - col and row + col).
  // 2. place(row): if row === n, a full placement is found: count it, and keep a
  //    copy if it is the first. Otherwise try each column from 0 upwards that is
  //    not attacked: mark it, place(row + 1), then unmark it.
  // 3. Trying columns in increasing order finds the first placement first.
  // This never undoes a choice: it takes the first safe column in each row and
  // gives up at the first dead end, so it misses most placements.
  const columns = [];
  for (let row = 0; row < n; row++) {
    let chosen = -1;
    for (let col = 0; col < n && chosen === -1; col++) {
      const safe = columns.every((c, r) => c !== col && Math.abs(c - col) !== row - r);
      if (safe) {
        chosen = col;
      }
    }
    if (chosen === -1) {
      return { count: 0, first: null };
    }
    columns.push(chosen);
  }
  return { count: 1, first: columns };
}
`,
  visibleTests: [
    { args: [4], expected: { count: 2, first: [1, 3, 0, 2] } },
    { args: [3], expected: { count: 0, first: null } },
    { args: [1], expected: { count: 1, first: [0] } },
  ],
  hiddenTests: [
    { args: [2], expected: { count: 0, first: null }, label: "two queens always attack" },
    { args: [5], expected: { count: 10, first: [0, 2, 4, 1, 3] }, label: "five queens" },
    { args: [6], expected: { count: 4, first: [1, 3, 5, 0, 2, 4] }, label: "six queens: fewer than five" },
    { args: [8], expected: { count: 92, first: [0, 4, 7, 5, 2, 6, 1, 3] }, label: "the classic eight queens" },
    { args: [10], expected: { count: 724, first: [0, 2, 5, 7, 9, 4, 8, 1, 3, 6] }, label: "ten queens" },
    {
      args: [11],
      expected: { count: 2680, first: [0, 2, 4, 6, 8, 10, 1, 3, 5, 7, 9] },
      label: "eleven queens (too slow without pruning)",
    },
  ],
  solution: `function queens(n) {
  let count = 0;
  let first = null;
  const columns = [];
  const usedCols = new Set();
  const downDiagonals = new Set(); // row - col
  const upDiagonals = new Set(); // row + col

  function place(row) {
    if (row === n) {
      count++;
      if (first === null) {
        first = [...columns];
      }
      return;
    }
    for (let col = 0; col < n; col++) {
      if (usedCols.has(col) || downDiagonals.has(row - col) || upDiagonals.has(row + col)) {
        continue;
      }
      columns.push(col);
      usedCols.add(col);
      downDiagonals.add(row - col);
      upDiagonals.add(row + col);
      place(row + 1);
      columns.pop();
      usedCols.delete(col);
      downDiagonals.delete(row - col);
      upDiagonals.delete(row + col);
    }
  }

  place(0);
  return { count, first };
}
`,
  explanation: `**Backtracking** builds a placement one row at a time: choose a column, go on to the next row, and when that path is finished (a full board, or a dead end), **undo** the choice and try the next column. The undo step is what the name means, and forgetting part of it (say, removing the column but not the diagonals) quietly corrupts every later placement.

**Pruning** is what makes it fast. A queen is only placed on a square no earlier queen attacks, so a doomed partial board is abandoned at once instead of being completed and checked. For 11 queens the search visits about 170,000 partial boards instead of 40 million full ones.

Checking a square takes three Set lookups. All squares on one "down" diagonal share the same \`row - col\`, and all squares on one "up" diagonal share the same \`row + col\`, so each diagonal is identified by a single number.

Because columns are tried from \`0\` upwards in every row, complete placements are found in dictionary order: the first one found is the answer for \`first\`. It is copied with \`[...columns]\`, because \`columns\` itself keeps changing as the search goes on. Storing \`columns\` without the copy is a classic slip: at the end it is empty.

The starter is a **greedy** search: it takes the first safe column in every row and never goes back. For \`n = 4\` it puts the first queen in column 0, reaches a row with no safe square, and gives up, although two placements exist. Being able to go back and change an earlier choice is exactly what backtracking adds.`,
  alternative: {
    code: `function queens(n) {
  let count = 0;
  let first = null;
  const columns = [];

  const safe = (row, col) =>
    columns.every((c, r) => c !== col && Math.abs(c - col) !== row - r);

  function place(row) {
    if (row === n) {
      count++;
      first = first ?? [...columns];
      return;
    }
    for (let col = 0; col < n; col++) {
      if (safe(row, col)) {
        columns.push(col);
        place(row + 1);
        columns.pop();
      }
    }
  }

  place(0);
  return { count, first };
}
`,
    note: "Check each new queen against the earlier ones directly: same column, or a diagonal, where the column distance equals the row distance. Slower per check than Sets (O(n) instead of O(1)), but there is nothing to undo except the column list.",
  },
});
