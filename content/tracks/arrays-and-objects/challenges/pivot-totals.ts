import { defineChallenge } from "@/lib/content/define";

const sales = [
  { region: "north", month: "jan", amount: 10 },
  { region: "north", month: "jan", amount: 5 },
  { region: "south", month: "feb", amount: 7 },
  { region: "north", month: "feb", amount: 2 },
];

export default defineChallenge({
  id: "pivot-totals",
  track: "arrays-and-objects",
  title: "Totals in two directions",
  difficulty: "hard",
  access: "pro",
  concepts: ["nested-data", "objects", "arrays", "bracket-notation", "reduce"],
  statement: `A sales report sums amounts by two things at once, such as region **and** month. Write \`pivot(records, rowKey, columnKey, valueKey)\` so it returns a nested object of totals: the outer keys are the values of \`rowKey\`, the inner keys are the values of \`columnKey\`, and each inner value is the sum of \`valueKey\` for the records with that pair.

\`\`\`js
const sales = [
  { region: "north", month: "jan", amount: 10 },
  { region: "north", month: "jan", amount: 5 },
  { region: "south", month: "feb", amount: 7 },
  { region: "north", month: "feb", amount: 2 },
];

pivot(sales, "region", "month", "amount");
// { north: { jan: 15, feb: 2 }, south: { feb: 7 } }

pivot(sales, "month", "region", "amount");
// { jan: { north: 15 }, feb: { south: 7, north: 2 } }

pivot([], "region", "month", "amount"); // {}
\`\`\`

- A pair that never appears is left out, not given \`0\`. A pair whose amounts add up to \`0\` is kept.
- Object keys are always text, so a year of \`2024\` becomes the key \`"2024"\`.
- Do not change \`records\`. The order of keys does not matter to the tests.`,
  functionName: "pivot",
  starter: `function pivot(records, rowKey, columnKey, valueKey) {
  const totals = {};
  // 1. For each record, read its row name, column name and amount.
  // 2. Make sure totals has an inner object for that row.
  // 3. Add the amount to that row's total for that column.
  return totals;
}
`,
  visibleTests: [
    {
      args: [sales, "region", "month", "amount"],
      expected: { north: { jan: 15, feb: 2 }, south: { feb: 7 } },
    },
    {
      args: [sales, "month", "region", "amount"],
      expected: { jan: { north: 15 }, feb: { south: 7, north: 2 } },
    },
    { args: [[], "region", "month", "amount"], expected: {} },
  ],
  hiddenTests: [
    {
      args: [[{ shop: "A", day: "mon", sold: 3 }], "shop", "day", "sold"],
      expected: { A: { mon: 3 } },
      label: "one record and other key names",
    },
    {
      args: [
        [
          { year: 2024, kind: "refund", value: 5 },
          { year: 2024, kind: "refund", value: -5 },
        ],
        "year",
        "kind",
        "value",
      ],
      expected: { 2024: { refund: 0 } },
      label: "a total of zero is kept",
    },
    {
      args: [
        [
          { a: "x", b: "y", n: 0.1 },
          { a: "x", b: "y", n: 0.2 },
        ],
        "a",
        "b",
        "n",
      ],
      expected: { x: { y: 0.3 } },
      label: "decimal amounts",
    },
    {
      args: [
        [
          { team: "red", player: "Bo", goals: 1 },
          { team: "blue", player: "Bo", goals: 2 },
          { team: "red", player: "Cy", goals: 3 },
          { team: "red", player: "Bo", goals: 4 },
        ],
        "team",
        "player",
        "goals",
      ],
      expected: { red: { Bo: 5, Cy: 3 }, blue: { Bo: 2 } },
      label: "the same column name under different rows",
    },
    {
      args: [
        [
          { from: "a", to: "b", km: 0 },
          { from: "a", to: "c", km: 4 },
        ],
        "from",
        "to",
        "km",
      ],
      expected: { a: { b: 0, c: 4 } },
      label: "a first amount of zero",
    },
  ],
  solution: `function pivot(records, rowKey, columnKey, valueKey) {
  const totals = {};
  for (const record of records) {
    const row = record[rowKey];
    const column = record[columnKey];
    if (totals[row] === undefined) {
      totals[row] = {};
    }
    if (totals[row][column] === undefined) {
      totals[row][column] = 0;
    }
    totals[row][column] += record[valueKey];
  }
  return totals;
}
`,
  explanation: `The result is two levels deep, so each record needs two lookups, and both keys come from the data. All four names arrive as parameters, which means bracket notation everywhere: \`record[rowKey]\`, \`totals[row][column]\`.

Before adding, both levels must exist:

- the inner object for the row is created the first time that row appears;
- the running total for a column starts from \`0\` the first time that column appears in that row.

Writing \`totals[row][column] = record[valueKey]\` replaces the total instead of adding to it, so the two January sales give \`5\` instead of \`15\`. Skipping the start-at-\`0\` step is the other slip: \`undefined + 10\` is \`NaN\`.`,
  alternative: {
    code: `function pivot(records, rowKey, columnKey, valueKey) {
  return records.reduce((totals, record) => {
    const row = record[rowKey];
    const column = record[columnKey];
    const rowTotals = totals[row] === undefined ? {} : totals[row];
    const before = rowTotals[column] === undefined ? 0 : rowTotals[column];
    return {
      ...totals,
      [row]: { ...rowTotals, [column]: before + record[valueKey] },
    };
  }, {});
}
`,
    note: "reduce with copies: each step returns a new totals object instead of changing the old one. Square brackets inside an object literal, [row]: ..., use a variable's value as the key. It never mutates anything, but it copies the objects on every record, so the loop is faster for big reports.",
  },
});
