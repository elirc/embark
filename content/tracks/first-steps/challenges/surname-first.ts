import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "surname-first",
  track: "first-steps",
  title: "Surname first",
  difficulty: "easy",
  access: "free",
  concepts: ["strings", "string-methods", "template-literals"],
  statement: `Library catalogues often list people by surname, written in capitals, then a comma and the first name.

Finish the function \`surnameFirst(first, last)\` so it returns the name in that form.

| Call | Returns |
| --- | --- |
| \`surnameFirst("Ada", "Lovelace")\` | \`"LOVELACE, Ada"\` |
| \`surnameFirst("Alan", "Turing")\` | \`"TURING, Alan"\` |

Only the surname changes to capitals. The first name stays exactly as it was given. There is one space after the comma.`,
  functionName: "surnameFirst",
  starter: `function surnameFirst(first, last) {
  // 1. Turn the surname into capitals.
  // 2. Join it to the first name with ", " in between.
  return first + " " + last;
}
`,
  visibleTests: [
    { args: ["Ada", "Lovelace"], expected: "LOVELACE, Ada" },
    { args: ["Alan", "Turing"], expected: "TURING, Alan" },
  ],
  hiddenTests: [
    {
      args: ["grace", "hopper"],
      expected: "HOPPER, grace",
      label: "the first name is kept as given",
    },
    { args: ["Mary Ann", "Evans"], expected: "EVANS, Mary Ann", label: "a first name with a space" },
    { args: ["Kim", "de la Cruz"], expected: "DE LA CRUZ, Kim", label: "a surname of several words" },
    { args: ["Li", "O'Neil"], expected: "O'NEIL, Li", label: "an apostrophe in the surname" },
    { args: ["Bo", "NG"], expected: "NG, Bo", label: "a surname already in capitals" },
  ],
  solution: `function surnameFirst(first, last) {
  return \`\${last.toUpperCase()}, \${first}\`;
}
`,
  explanation: `A template literal lets you write the result the way it should look: the surname, a comma and a space, then the first name. \`last.toUpperCase()\` goes inside \`\${...}\`, so only the surname changes.

A common slip is calling \`toUpperCase()\` on the whole result, which turns the first name into capitals too.`,
  alternative: {
    code: `function surnameFirst(first, last) {
  return last.toUpperCase() + ", " + first;
}
`,
    note: 'Joining with + does the same job. Remember the space inside ", ": joining never adds one for you.',
  },
});
