import { defineChallenge } from "@/lib/content/define";

const DRIVER = `
// The tests call welcome. Leave it as it is.
function welcome(name, city) {
  return [upper\`Hello \${name}, welcome to \${city}!\`, upper\`\${name}\`, upper\`No values here.\`];
}
`;

export default defineChallenge({
  id: "upper-tag",
  track: "modern-javascript",
  title: "A shouting tag",
  difficulty: "easy",
  access: "pro",
  concepts: ["tagged-templates", "template-literals", "rest-parameters"],
  statement:
    "A **tagged template** is a template literal with a function name in front: `` upper`Hello ${name}!` ``." +
    ` JavaScript does not build the text itself. It calls the **tag function** \`upper\` with two things:

- an array of the fixed text parts, here \`["Hello ", "!"]\`;
- then each \`\${...}\` value as its own argument, here \`name\`.

There is always **one more** text part than there are values, because the text can start and end around them. Some parts may be empty strings.

Write the tag function \`upper(strings, ...values)\`. It returns the full text, with every **value** in capital letters and the fixed text unchanged. Turn each value into text with \`String(value)\` before you change its case.

The starter includes \`welcome(name, city)\`, which uses your tag on three templates and returns the three results. The tests call \`welcome\`. Leave it as it is.

\`\`\`js
welcome("Ada", "Lima");
// ["Hello ADA, welcome to LIMA!", "ADA", "No values here."]
\`\`\``,
  functionName: "welcome",
  starter: `function upper(strings, ...values) {
  let result = "";
  for (let i = 0; i < values.length; i++) {
    result += strings[i] + values[i].toUpperCase();
  }
  return result;
}
${DRIVER}`,
  visibleTests: [
    { args: ["Ada", "Lima"], expected: ["Hello ADA, welcome to LIMA!", "ADA", "No values here."] },
    {
      args: ["ming", "new york"],
      expected: ["Hello MING, welcome to NEW YORK!", "MING", "No values here."],
    },
  ],
  hiddenTests: [
    {
      args: ["", "Oslo"],
      expected: ["Hello , welcome to OSLO!", "", "No values here."],
      label: "an empty name",
    },
    {
      args: ["José", "Málaga"],
      expected: ["Hello JOSÉ, welcome to MÁLAGA!", "JOSÉ", "No values here."],
      label: "accented letters",
    },
    {
      args: ["R2", "base 7"],
      expected: ["Hello R2, welcome to BASE 7!", "R2", "No values here."],
      label: "digits stay as they are",
    },
    {
      args: [42, "Rome"],
      expected: ["Hello 42, welcome to ROME!", "42", "No values here."],
      label: "a number as a value",
    },
  ],
  solution: `function upper(strings, ...values) {
  let result = strings[0];
  for (let i = 0; i < values.length; i++) {
    result += String(values[i]).toUpperCase() + strings[i + 1];
  }
  return result;
}
${DRIVER}`,
  explanation:
    "For `` upper`Hello ${name}, welcome to ${city}!` ``," +
    ` \`strings\` is \`["Hello ", ", welcome to ", "!"]\` and \`values\` is \`[name, city]\`. The text parts and values take turns, starting **and ending** with a text part.

So the solution starts with \`strings[0]\`, then for each value adds the value and the text part that **follows** it, \`strings[i + 1]\`. The starter added the text part **before** each value instead, so the last part (\`"!"\`) was never added, and a template with no values came out as an empty string.

\`String(value)\` matters too: \`42\` has no \`toUpperCase\` method, so the starter would throw a TypeError on a number.`,
  alternative: {
    code: `function upper(strings, ...values) {
  return strings
    .map((part, i) => (i < values.length ? part + String(values[i]).toUpperCase() : part))
    .join("");
}
${DRIVER}`,
    note: 'Map over the text parts instead: every part except the last is followed by its value. join("") glues the pieces together. Same result, no running total.',
  },
});
