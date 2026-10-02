import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "times-grid",
  track: "decisions-and-loops",
  title: "Times-table grid",
  difficulty: "hard",
  access: "pro",
  concepts: ["nested-loops", "for-loops", "strings", "string-methods", "conditional-operator"],
  statement: `Finish the function \`timesGrid(n)\` so it returns a times-table grid as one string, with \`n\` rows and \`n\` columns. The number in row \`r\` and column \`c\` is \`r * c\`, counting rows and columns from 1.

\`console.log(timesGrid(4))\` prints:

\`\`\`
 1  2  3  4
 2  4  6  8
 3  6  9 12
 4  8 12 16
\`\`\`

The rules:

- Every number is padded with spaces on the **left** to the width of the largest number, \`n * n\`. In the grid above, 16 has two digits, so 1 becomes \`" 1"\`.
- Numbers in a row are separated by one space. Rows are separated by a line break, \`"\\n"\`.
- There is no space at the end of a row and no line break after the last row.

| Call | Returns |
| --- | --- |
| \`timesGrid(1)\` | \`"1"\` |
| \`timesGrid(3)\` | \`"1 2 3\\n2 4 6\\n3 6 9"\` |
| \`timesGrid(4)\` | \`" 1  2  3  4\\n 2  4  6  8\\n 3  6  9 12\\n 4  8 12 16"\` |

\`n\` is a whole number from 1 to 12. \`String(16).length\` is \`2\`, and \`"7".padStart(3, " ")\` is \`"  7"\`.`,
  functionName: "timesGrid",
  starter: `function timesGrid(n) {
  let grid = "";
  // One loop for the rows, and inside it one loop for the columns.
  return grid;
}
`,
  visibleTests: [
    { args: [1], expected: "1" },
    { args: [3], expected: "1 2 3\n2 4 6\n3 6 9" },
    { args: [4], expected: " 1  2  3  4\n 2  4  6  8\n 3  6  9 12\n 4  8 12 16" },
  ],
  hiddenTests: [
    { args: [2], expected: "1 2\n2 4", label: "two rows" },
    {
      args: [5],
      expected: " 1  2  3  4  5\n 2  4  6  8 10\n 3  6  9 12 15\n 4  8 12 16 20\n 5 10 15 20 25",
      label: "five rows, padded to two characters",
    },
    {
      args: [9],
      expected:
        " 1  2  3  4  5  6  7  8  9\n 2  4  6  8 10 12 14 16 18\n 3  6  9 12 15 18 21 24 27\n 4  8 12 16 20 24 28 32 36\n 5 10 15 20 25 30 35 40 45\n 6 12 18 24 30 36 42 48 54\n 7 14 21 28 35 42 49 56 63\n 8 16 24 32 40 48 56 64 72\n 9 18 27 36 45 54 63 72 81",
      label: "the largest number, 81, still has two digits",
    },
    {
      args: [10],
      expected:
        "  1   2   3   4   5   6   7   8   9  10\n  2   4   6   8  10  12  14  16  18  20\n  3   6   9  12  15  18  21  24  27  30\n  4   8  12  16  20  24  28  32  36  40\n  5  10  15  20  25  30  35  40  45  50\n  6  12  18  24  30  36  42  48  54  60\n  7  14  21  28  35  42  49  56  63  70\n  8  16  24  32  40  48  56  64  72  80\n  9  18  27  36  45  54  63  72  81  90\n 10  20  30  40  50  60  70  80  90 100",
      label: "three-digit numbers: every cell is three characters wide",
    },
  ],
  solution: `function timesGrid(n) {
  const width = String(n * n).length;
  let grid = "";
  for (let row = 1; row <= n; row++) {
    let line = "";
    for (let col = 1; col <= n; col++) {
      const cell = String(row * col).padStart(width, " ");
      line = line + (col === 1 ? cell : " " + cell);
    }
    grid = grid + (row === 1 ? line : "\\n" + line);
  }
  return grid;
}
`,
  explanation: `A grid is a loop inside a loop. The **outer** loop runs once per row. For each row, the **inner** loop runs once per column, so the inner body runs \`n * n\` times in total.

- **Width.** The largest number is in the bottom-right corner, \`n * n\`. Its length as text is the width every cell is padded to.
- **Separators.** The tricky part is "between, not after". The first cell of a row is added on its own, and every later cell gets a space in front of it. Rows work the same way with \`"\\n"\`. That way nothing is left dangling at the end.
- **Fresh line.** \`line\` is declared inside the outer loop, so it starts empty for each row.

For \`timesGrid(3)\`, row 2 builds \`"2"\`, then \`"2 4"\`, then \`"2 4 6"\`, and the outer loop adds it after a line break.`,
  alternative: {
    code: `function timesGrid(n) {
  const width = String(n * n).length;
  let grid = "";
  for (let k = 0; k < n * n; k++) {
    const row = Math.floor(k / n) + 1;
    const col = (k % n) + 1;
    grid = grid + String(row * col).padStart(width, " ");
    grid = grid + (col === n ? "\\n" : " ");
  }
  return grid.slice(0, -1);
}
`,
    note: "One loop over every cell, numbered 0 to n * n - 1. Dividing by n gives the row and the remainder gives the column. Every cell is followed by a space, or a line break at the end of a row, and slice(0, -1) removes the one extra line break at the very end.",
  },
});
