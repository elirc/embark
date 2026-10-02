import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "class-names",
  track: "the-dom",
  title: "Read a class attribute",
  difficulty: "easy",
  access: "pro",
  concepts: ["css-classes", "attributes", "strings", "arrays"],
  statement: `An element's \`class\` attribute is one piece of text, such as \`"card big"\`. The browser reads it as a list of class names: it splits the text at the spaces, skips the gaps, and keeps each name only once. That list is what \`element.classList\` gives you.

Write \`parseClasses(classText)\` so it does the same and returns the names as an array, in the order they first appear.

| Call | Returns |
| --- | --- |
| \`parseClasses("card big")\` | \`["card", "big"]\` |
| \`parseClasses("  card  big card ")\` | \`["card", "big"]\` |
| \`parseClasses("")\` | \`[]\` |

Names are separated by one or more spaces. Capitals matter: \`"Card"\` and \`"card"\` are two different classes.`,
  functionName: "parseClasses",
  starter: `function parseClasses(classText) {
  // Split the text into names, skip the empty ones, and keep each name only once.
  return classText.split(" ");
}
`,
  visibleTests: [
    { args: ["card big"], expected: ["card", "big"] },
    { args: ["  card  big card "], expected: ["card", "big"] },
    { args: [""], expected: [] },
  ],
  hiddenTests: [
    { args: ["solo"], expected: ["solo"], label: "a single class" },
    { args: ["open open open"], expected: ["open"], label: "the same name three times" },
    { args: ["     "], expected: [], label: "only spaces" },
    {
      args: ["Card card"],
      expected: ["Card", "card"],
      label: "capitals make a different class",
    },
    {
      args: ["btn btn-primary  btn"],
      expected: ["btn", "btn-primary"],
      label: "a name that starts like another one",
    },
  ],
  solution: `function parseClasses(classText) {
  const names = [];
  for (const name of classText.split(" ")) {
    if (name !== "" && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}
`,
  explanation: `\`split(" ")\` cuts the text at every single space. Two spaces in a row, or a space at either end, leave an empty string \`""\` in the result: \`"  a"\` splits into \`["", "", "a"]\`. Those empty strings are not class names, so the loop skips them.

\`names.includes(name)\` asks whether the name is already in the list. Pushing only new names removes the repeats, and because the loop walks from left to right, each name stays where it first appeared.

This is exactly what the browser does when it builds \`element.classList\`, which is why \`classList.contains("card")\` is safer than searching the attribute text yourself: \`"cardigan".includes("card")\` is \`true\`, but \`cardigan\` is not the class \`card\`.`,
  alternative: {
    code: `const parseClasses = (classText) => [
  ...new Set(classText.split(" ").filter((name) => name !== "")),
];
`,
    note: "A Set keeps each value once and remembers the order values were added, so filtering out the empty strings and passing the rest through a Set does the same job. Spreading the Set into [ ] turns it back into an array.",
  },
});
