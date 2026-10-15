import { defineChallenge } from "@/lib/content/define";

const signup = [
  { name: "user", type: "text", value: "  ada " },
  { name: "age", type: "number", value: "36" },
  { name: "news", type: "checkbox", value: "yes", checked: true },
  { name: "plan", type: "radio", value: "free", checked: false },
  { name: "plan", type: "radio", value: "pro", checked: true },
];

export default defineChallenge({
  id: "form-data",
  track: "the-dom",
  title: "Read a whole form",
  difficulty: "medium",
  access: "pro",
  concepts: ["forms", "validation", "objects", "arrays", "conditionals"],
  statement: `When a form is submitted, the page reads every field into one object. Each field arrives as an object with the \`name\`, \`type\`, \`value\` and \`checked\` the element has in the page.

Write \`formValues(fields)\` so it returns an object with one key per field name:

| \`type\` | Value stored under its \`name\` |
| --- | --- |
| \`"number"\` | the value as a number, or \`null\` when the box is blank |
| \`"checkbox"\` | \`true\` or \`false\`: whether it is \`checked\` |
| \`"radio"\` | the \`value\` of the checked radio button with that name, or \`null\` when none is checked |
| any other type | the value with spaces trimmed from both ends |

Fields with an empty \`name\` are skipped, as browsers do.

\`\`\`js
formValues([
  { name: "user", type: "text", value: "  ada " },
  { name: "age", type: "number", value: "36" },
  { name: "news", type: "checkbox", value: "yes", checked: true },
  { name: "plan", type: "radio", value: "free", checked: false },
  { name: "plan", type: "radio", value: "pro", checked: true },
]);
// { user: "ada", age: 36, news: true, plan: "pro" }
\`\`\`

Several radio buttons share one name and make up one group. Every field has a \`value\`; only checkboxes and radio buttons have \`checked\`.`,
  functionName: "formValues",
  starter: `function formValues(fields) {
  const values = {};
  // 1. Skip fields without a name.
  // 2. Store each field's value according to its type.
  // 3. A radio group stores the value of its checked button, or null.
  for (const field of fields) {
    values[field.name] = field.value;
  }
  return values;
}
`,
  visibleTests: [
    { args: [signup], expected: { user: "ada", age: 36, news: true, plan: "pro" } },
    { args: [[]], expected: {} },
    {
      args: [
        [
          { name: "size", type: "radio", value: "s", checked: false },
          { name: "size", type: "radio", value: "m", checked: false },
        ],
      ],
      expected: { size: null },
    },
  ],
  hiddenTests: [
    {
      args: [[{ name: "age", type: "number", value: "" }]],
      expected: { age: null },
      label: "a blank number box",
    },
    {
      args: [[{ name: "price", type: "number", value: "3.5" }]],
      expected: { price: 3.5 },
      label: "a decimal number",
    },
    {
      args: [[{ name: "terms", type: "checkbox", value: "on", checked: false }]],
      expected: { terms: false },
      label: "an unticked checkbox",
    },
    {
      args: [
        [
          { name: "size", type: "radio", value: "s", checked: true },
          { name: "size", type: "radio", value: "m", checked: false },
        ],
      ],
      expected: { size: "s" },
      label: "the first radio button is the checked one",
    },
    {
      args: [
        [
          { name: "", type: "text", value: "ignored" },
          { name: "email", type: "email", value: " a@b.test " },
        ],
      ],
      expected: { email: "a@b.test" },
      label: "an unnamed field and an email field",
    },
    {
      args: [[{ name: "note", type: "textarea", value: "" }]],
      expected: { note: "" },
      label: "a blank text area stays empty text",
    },
  ],
  solution: `function formValues(fields) {
  const values = {};
  for (const field of fields) {
    if (field.name === "") {
      continue;
    }
    if (field.type === "number") {
      values[field.name] = field.value.trim() === "" ? null : Number(field.value);
    } else if (field.type === "checkbox") {
      values[field.name] = field.checked;
    } else if (field.type === "radio") {
      if (field.checked) {
        values[field.name] = field.value;
      } else if (values[field.name] === undefined) {
        values[field.name] = null;
      }
    } else {
      values[field.name] = field.value.trim();
    }
  }
  return values;
}
`,
  explanation: `Every value in a form arrives as **text**, even from a number box, so each type needs its own reading.

- \`Number("")\` is \`0\`, not "nothing". Checking for a blank box first stops an empty age being saved as zero.
- A checkbox's \`value\` is the same whether it is ticked or not, so read \`checked\`.
- A radio group is several fields with one name. An unchecked button may only fill in \`null\` while the group has nothing yet; otherwise the unchecked button **after** the checked one would wipe out the answer. That is the bug the "first radio button" test catches.

In a real form, \`new FormData(form)\` collects the values, but it leaves unticked checkboxes and unanswered radio groups out completely, which is why apps often write a reader like this one.`,
  alternative: {
    code: `function formValues(fields) {
  const named = fields.filter((field) => field.name !== "");
  const values = {};
  for (const field of named) {
    if (field.type === "radio") {
      const chosen = named.find((f) => f.name === field.name && f.checked);
      values[field.name] = chosen === undefined ? null : chosen.value;
    } else if (field.type === "checkbox") {
      values[field.name] = field.checked;
    } else if (field.type === "number") {
      values[field.name] = field.value === "" ? null : Number(field.value);
    } else {
      values[field.name] = field.value.trim();
    }
  }
  return values;
}
`,
    note: "For a radio button, ask the whole group at once: find returns the checked button with that name, or undefined. Every button in the group writes the same answer, so their order no longer matters.",
  },
});
