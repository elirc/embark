import { defineChallenge } from "@/lib/content/define";

const people = [
  ["Ada", "36"],
  ["bo", "4"],
  ["Cy", "100"],
];

export default defineChallenge({
  id: "sort-table-rows",
  track: "the-dom",
  title: "Sort a table by a column",
  difficulty: "medium",
  access: "pro",
  concepts: ["events", "rendering", "arrays", "sorting", "compare-functions"],
  statement: `Clicking a table header sorts the table by that column. The cells were read from the page, so every cell is **text**, even the numbers.

Write \`sortRows(rows, column, direction)\` so it returns a new array of the rows sorted by the cell at index \`column\`. \`direction\` is \`"asc"\` (smallest first) or \`"desc"\` (largest first).

- If every cell in the column is a number written as text, sort by number value: \`"4"\` comes before \`"36"\`.
- Otherwise sort as text, ignoring capitals: \`"bo"\` comes between \`"Ada"\` and \`"Cy"\`.
- Rows that are equal in that column keep their original order, in **both** directions.
- Do not change \`rows\`.

| Call | Returns |
| --- | --- |
| \`sortRows(people, 1, "asc")\` | \`[["bo", "4"], ["Ada", "36"], ["Cy", "100"]]\` |
| \`sortRows(people, 0, "asc")\` | \`[["Ada", "36"], ["bo", "4"], ["Cy", "100"]]\` |
| \`sortRows(people, 1, "desc")\` | \`[["Cy", "100"], ["Ada", "36"], ["bo", "4"]]\` |

Here \`people\` is \`[["Ada", "36"], ["bo", "4"], ["Cy", "100"]]\`. A cell counts as a number when it is not blank and \`Number(cell)\` is not \`NaN\`; \`Number.isNaN(value)\` tells you whether a value is \`NaN\`.`,
  functionName: "sortRows",
  starter: `function sortRows(rows, column, direction) {
  // 1. Decide whether the column holds numbers or text.
  // 2. Sort a copy with a compare function for that kind of value.
  // 3. For "desc", flip the comparison (not the finished array).
  return rows.toSorted((a, b) => (a[column] < b[column] ? -1 : 1));
}
`,
  visibleTests: [
    {
      args: [people, 1, "asc"],
      expected: [
        ["bo", "4"],
        ["Ada", "36"],
        ["Cy", "100"],
      ],
    },
    {
      args: [people, 0, "asc"],
      expected: [
        ["Ada", "36"],
        ["bo", "4"],
        ["Cy", "100"],
      ],
    },
    {
      args: [people, 1, "desc"],
      expected: [
        ["Cy", "100"],
        ["Ada", "36"],
        ["bo", "4"],
      ],
    },
  ],
  hiddenTests: [
    { args: [[], 0, "asc"], expected: [], label: "an empty table" },
    {
      args: [people, 0, "desc"],
      expected: [
        ["Cy", "100"],
        ["bo", "4"],
        ["Ada", "36"],
      ],
      label: "text, largest first",
    },
    {
      args: [
        [
          ["a", "2"],
          ["b", "1"],
          ["c", "2"],
        ],
        1,
        "desc",
      ],
      expected: [
        ["a", "2"],
        ["c", "2"],
        ["b", "1"],
      ],
      label: "ties keep their order when sorting largest first",
    },
    {
      args: [
        [
          ["x", "-1.5"],
          ["y", "0"],
          ["z", "-10"],
        ],
        1,
        "asc",
      ],
      expected: [
        ["z", "-10"],
        ["x", "-1.5"],
        ["y", "0"],
      ],
      label: "negative and decimal numbers",
    },
    {
      args: [
        [
          ["p", "10"],
          ["q", "n/a"],
          ["r", "9"],
        ],
        1,
        "asc",
      ],
      expected: [
        ["p", "10"],
        ["r", "9"],
        ["q", "n/a"],
      ],
      label: "one cell that is not a number makes the column text",
    },
    {
      args: [
        [
          ["k", ""],
          ["m", "3"],
        ],
        1,
        "asc",
      ],
      expected: [
        ["k", ""],
        ["m", "3"],
      ],
      label: "a blank cell makes the column text",
    },
  ],
  solution: `function sortRows(rows, column, direction) {
  const numeric = rows.every((row) => {
    const cell = row[column].trim();
    return cell !== "" && !Number.isNaN(Number(cell));
  });
  const compare = (a, b) => {
    if (numeric) {
      return Number(a[column]) - Number(b[column]);
    }
    const x = a[column].toLowerCase();
    const y = b[column].toLowerCase();
    if (x < y) {
      return -1;
    }
    return x > y ? 1 : 0;
  };
  const sign = direction === "desc" ? -1 : 1;
  return rows.toSorted((a, b) => sign * compare(a, b));
}
`,
  explanation: `Three decisions make the table behave:

1. **Numbers or text?** Text comparison puts \`"100"\` before \`"36"\`, because it compares character by character. \`every\` checks the whole column once, so all rows are sorted the same way.
2. **Return 0 for ties.** \`sort\` is stable: rows whose comparison is \`0\` keep their order. A compare function that never returns \`0\` (like the starter's) gives up that promise.
3. **Flip the comparison, not the result.** Multiplying by \`-1\` sorts largest first and still returns \`0\` for ties. Sorting smallest first and then calling \`reverse()\` would also reverse the ties.

\`toSorted\` returns a new array, so \`rows\` stays as it was. In the page you would then rebuild the table body from the returned rows.`,
  alternative: {
    code: `function sortRows(rows, column, direction) {
  const isNumber = (cell) => cell.trim() !== "" && !Number.isNaN(Number(cell));
  const numeric = rows.every((row) => isNumber(row[column]));
  const key = (row) => (numeric ? Number(row[column]) : row[column].toLowerCase());
  const sorted = [...rows];
  sorted.sort((a, b) => {
    const [x, y] = direction === "desc" ? [key(b), key(a)] : [key(a), key(b)];
    return x < y ? -1 : x > y ? 1 : 0;
  });
  return sorted;
}
`,
    note: "Turn each row into a sort key first, then one comparison works for numbers and text alike. Swapping a and b for \"desc\" flips the order while ties still compare as 0.",
  },
});
