import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "pluck-values",
  track: "arrays-and-objects",
  title: "Pluck one field",
  difficulty: "easy",
  access: "pro",
  concepts: ["arrays", "objects", "map", "bracket-notation"],
  statement: `Write \`pluck(records, field)\` so it returns a new array holding the value of \`field\` from every record, in order.

| Call | Returns |
| --- | --- |
| \`pluck([{ name: "Ada", age: 36 }, { name: "Alan", age: 41 }], "name")\` | \`["Ada", "Alan"]\` |
| \`pluck([{ name: "Ada", age: 36 }, { name: "Alan", age: 41 }], "age")\` | \`[36, 41]\` |
| \`pluck([], "name")\` | \`[]\` |

Every record has the field. The field name is chosen by the caller, so it can be any text, including one with a space in it.`,
  functionName: "pluck",
  starter: `function pluck(records, field) {
  // 1. Make a new array with one entry per record.
  // 2. Each entry is the value stored under field.
  return records;
}
`,
  visibleTests: [
    {
      args: [
        [
          { name: "Ada", age: 36 },
          { name: "Alan", age: 41 },
        ],
        "name",
      ],
      expected: ["Ada", "Alan"],
    },
    {
      args: [
        [
          { name: "Ada", age: 36 },
          { name: "Alan", age: 41 },
        ],
        "age",
      ],
      expected: [36, 41],
    },
    { args: [[], "name"], expected: [] },
  ],
  hiddenTests: [
    { args: [[{ id: 7 }], "id"], expected: [7], label: "a single record" },
    {
      args: [[{ "dark mode": true }, { "dark mode": false }], "dark mode"],
      expected: [true, false],
      label: "a field name with a space",
    },
    {
      args: [[{ n: 0 }, { n: "" }, { n: null }, { n: false }], "n"],
      expected: [0, "", null, false],
      label: "falsy values are kept",
    },
    {
      args: [[{ pos: { x: 1, y: 2 } }, { pos: { x: 3, y: 4 } }], "pos"],
      expected: [
        { x: 1, y: 2 },
        { x: 3, y: 4 },
      ],
      label: "values that are objects",
    },
    {
      args: [[{ tags: ["a"] }, { tags: [] }], "tags"],
      expected: [["a"], []],
      label: "values that are arrays",
    },
  ],
  solution: `function pluck(records, field) {
  return records.map((record) => record[field]);
}
`,
  explanation: `\`map\` builds a new array of the same length, with each record replaced by whatever the arrow function returns.

The field name lives in a **variable**, so you need bracket notation: \`record[field]\` reads the property whose name is the text inside \`field\`. Dot notation, \`record.field\`, looks for a property literally called \`field\`, and gives \`undefined\` for every record. Brackets also handle names with spaces, which dots never can.`,
  alternative: {
    code: `function pluck(records, field) {
  const values = [];
  for (const record of records) {
    values.push(record[field]);
  }
  return values;
}
`,
    note: "The same work with for...of and push: start empty and add one value per record. map says it in one line because \"one output per input\" is exactly what it does.",
  },
});
