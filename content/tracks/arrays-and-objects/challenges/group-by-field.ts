import { defineChallenge } from "@/lib/content/define";

const pets = [
  { name: "Biscuit", kind: "dog", age: 3 },
  { name: "Mochi", kind: "cat", age: 3 },
  { name: "Pepper", kind: "dog", age: 7 },
];

export default defineChallenge({
  id: "group-by-field",
  track: "arrays-and-objects",
  title: "Group by a field",
  difficulty: "medium",
  access: "pro",
  concepts: ["arrays", "objects", "nested-data", "bracket-notation", "for-of"],
  statement: `Write \`groupBy(records, field)\` so it sorts records into groups. \`records\` is an array of objects and \`field\` is the name of one of their properties.

Return an object with one key per different value of that field. Each key holds an array of the records with that value, in the order they appear in \`records\`.

\`\`\`js
const pets = [
  { name: "Biscuit", kind: "dog", age: 3 },
  { name: "Mochi", kind: "cat", age: 3 },
  { name: "Pepper", kind: "dog", age: 7 },
];

groupBy(pets, "kind");
// {
//   dog: [{ name: "Biscuit", kind: "dog", age: 3 }, { name: "Pepper", kind: "dog", age: 7 }],
//   cat: [{ name: "Mochi", kind: "cat", age: 3 }],
// }

groupBy([], "kind"); // {}
\`\`\`

The field is chosen by the caller, so it can be any property name. Object keys are always text, so grouping by \`age\` gives the keys \`"3"\` and \`"7"\`.`,
  functionName: "groupBy",
  starter: `function groupBy(records, field) {
  const groups = {};
  for (const record of records) {
    // 1. Read this record's value for the field.
    // 2. If groups has no array for that value yet, start an empty one.
    // 3. Push the record onto that array.
  }
  return groups;
}
`,
  visibleTests: [
    {
      args: [pets, "kind"],
      expected: { dog: [pets[0], pets[2]], cat: [pets[1]] },
    },
    { args: [[], "kind"], expected: {} },
  ],
  hiddenTests: [
    {
      args: [pets, "age"],
      expected: { 3: [pets[0], pets[1]], 7: [pets[2]] },
      label: "grouping by a number field",
    },
    {
      args: [pets, "name"],
      expected: { Biscuit: [pets[0]], Mochi: [pets[1]], Pepper: [pets[2]] },
      label: "every record in its own group",
    },
    {
      args: [
        [
          { title: "Dune", shelf: "A" },
          { title: "Emma", shelf: "A" },
        ],
        "shelf",
      ],
      expected: {
        A: [
          { title: "Dune", shelf: "A" },
          { title: "Emma", shelf: "A" },
        ],
      },
      label: "one group holds everything",
    },
    {
      args: [
        [
          { city: "Oslo", zone: "north" },
          { city: "Lima", zone: "south" },
          { city: "Bergen", zone: "north" },
          { city: "Quito", zone: "middle" },
        ],
        "zone",
      ],
      expected: {
        north: [
          { city: "Oslo", zone: "north" },
          { city: "Bergen", zone: "north" },
        ],
        south: [{ city: "Lima", zone: "south" }],
        middle: [{ city: "Quito", zone: "middle" }],
      },
      label: "three groups, first-seen order kept inside each",
    },
  ],
  solution: `function groupBy(records, field) {
  const groups = {};
  for (const record of records) {
    const key = record[field];
    if (groups[key] === undefined) {
      groups[key] = [];
    }
    groups[key].push(record);
  }
  return groups;
}
`,
  explanation: `\`field\` holds the **name** of a property, so \`record[field]\` reads it with bracket notation. Writing \`record.field\` would look for a property literally called \`"field"\` and give \`undefined\` for every record.

The result is **nested data**: an object whose values are arrays of objects. The first record with a new key finds no array there (\`undefined\`), so you create an empty one; every record is then pushed onto its group's array. Because you walk \`records\` from the start, each group keeps the original order.

The groups hold the very same record objects, not copies. That is fine here, but changing a record through a group would change it in \`records\` too.`,
  alternative: {
    code: `function groupBy(records, field) {
  return records.reduce((groups, record) => {
    const key = record[field];
    groups[key] = [...(groups[key] || []), record];
    return groups;
  }, {});
}
`,
    note: "reduce passes the groups object along. groups[key] || [] gives the existing array or an empty one, and spreading it into a new array with the record at the end avoids a separate if. It makes a new array each time, which is fine for small lists.",
  },
});
