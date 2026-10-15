import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "csv-to-objects",
  track: "arrays-and-objects",
  title: "Rows of text to objects",
  difficulty: "medium",
  access: "pro",
  concepts: ["arrays", "objects", "string-methods", "map", "bracket-notation"],
  statement: `Spreadsheets can be saved as **CSV** text: one row per line, with commas between the values. The first line holds the column names.

\`\`\`
name,age
Ada,36
Alan,41
\`\`\`

Write \`parseCsv(text)\` so it returns an array with one object per data row, using the column names as keys. All values stay as text.

| Call | Returns |
| --- | --- |
| \`parseCsv("name,age\\nAda,36\\nAlan,41")\` | \`[{ name: "Ada", age: "36" }, { name: "Alan", age: "41" }]\` |
| \`parseCsv("city\\nOslo")\` | \`[{ city: "Oslo" }]\` |
| \`parseCsv("a,b")\` | \`[]\` |

- Lines are separated by \`"\\n"\`. Lines that are empty or only spaces are skipped, wherever they are.
- Spaces around column names and values are removed.
- A row with fewer values than there are columns gets \`""\` for the missing ones.
- Text with no lines at all gives \`[]\`. No value contains a comma.`,
  functionName: "parseCsv",
  starter: `function parseCsv(text) {
  // 1. Split the text into lines and drop the blank ones.
  // 2. The first line gives the column names.
  // 3. Turn every other line into an object, one key per column.
  return [];
}
`,
  visibleTests: [
    {
      args: ["name,age\nAda,36\nAlan,41"],
      expected: [
        { name: "Ada", age: "36" },
        { name: "Alan", age: "41" },
      ],
    },
    { args: ["city\nOslo"], expected: [{ city: "Oslo" }] },
    { args: ["a,b"], expected: [] },
  ],
  hiddenTests: [
    { args: [""], expected: [], label: "empty text" },
    { args: ["name\nAda\n"], expected: [{ name: "Ada" }], label: "a line break at the end" },
    {
      args: ["name , age\n Ada , 36 "],
      expected: [{ name: "Ada", age: "36" }],
      label: "spaces around names and values",
    },
    {
      args: ["n\n1\n\n   \n2"],
      expected: [{ n: "1" }, { n: "2" }],
      label: "blank lines in the middle",
    },
    {
      args: ["a,b,c\n1"],
      expected: [{ a: "1", b: "", c: "" }],
      label: "a row with missing values",
    },
    {
      args: ["a,b\n1,"],
      expected: [{ a: "1", b: "" }],
      label: "an empty value at the end of a row",
    },
  ],
  solution: `function parseCsv(text) {
  const lines = text.split("\\n").filter((line) => line.trim() !== "");
  if (lines.length === 0) {
    return [];
  }
  const columns = lines[0].split(",").map((name) => name.trim());
  return lines.slice(1).map((line) => {
    const values = line.split(",");
    const row = {};
    columns.forEach((column, i) => {
      row[column] = values[i] === undefined ? "" : values[i].trim();
    });
    return row;
  });
}
`,
  explanation: `The work is a short pipeline of array methods:

1. \`split("\\n")\` cuts the text into lines, and \`filter\` drops the blank ones, including the empty line after a final line break.
2. The first line, split on commas and trimmed, gives the column names.
3. \`slice(1)\` skips the header, and \`map\` turns each remaining line into one object.

Inside, each column name becomes a key with **bracket notation**, \`row[column]\`, because the names come from the data. A short row has fewer values than columns, so \`values[i]\` is \`undefined\` there; calling \`trim()\` on it would throw, which is why it is checked first.`,
  alternative: {
    code: `function parseCsv(text) {
  const [header, ...rows] = text
    .split("\\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");
  if (header === undefined) {
    return [];
  }
  const columns = header.split(",").map((name) => name.trim());
  return rows.map((line) => {
    const values = line.split(",").map((value) => value.trim());
    return Object.fromEntries(columns.map((column, i) => [column, values[i] || ""]));
  });
}
`,
    note: "Destructuring with rest separates the header from the data rows in one line. Object.fromEntries builds each row from [column, value] pairs; values[i] || \"\" fills in missing values, which is safe here because every real value is text.",
  },
});
