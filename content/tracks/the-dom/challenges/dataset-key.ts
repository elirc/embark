import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "dataset-key",
  track: "the-dom",
  title: "Data attribute to dataset name",
  difficulty: "easy",
  access: "pro",
  concepts: ["data-attributes", "dataset", "attributes", "strings", "loops"],
  statement: `HTML lets you store your own values on an element with attributes that start with \`data-\`. JavaScript reads them through \`element.dataset\`, under a changed name:

- the \`data-\` at the start is dropped;
- each hyphen followed by a letter becomes that letter in capitals.

So \`<li data-user-id="7">\` is read as \`li.dataset.userId\`.

Write \`datasetKey(attribute)\` so it returns the \`dataset\` name for an attribute name.

| Call | Returns |
| --- | --- |
| \`datasetKey("data-user-id")\` | \`"userId"\` |
| \`datasetKey("data-colour")\` | \`"colour"\` |
| \`datasetKey("data-max-items-per-page")\` | \`"maxItemsPerPage"\` |

Every attribute starts with \`data-\` and uses small letters and digits, with single hyphens between words.`,
  functionName: "datasetKey",
  starter: `function datasetKey(attribute) {
  // 1. Drop the "data-" at the start.
  // 2. Copy the rest, character by character.
  // 3. Skip each hyphen and put the letter after it in capitals.
  return attribute;
}
`,
  visibleTests: [
    { args: ["data-user-id"], expected: "userId" },
    { args: ["data-colour"], expected: "colour" },
    { args: ["data-max-items-per-page"], expected: "maxItemsPerPage" },
  ],
  hiddenTests: [
    { args: ["data-x"], expected: "x", label: "a one-letter name" },
    { args: ["data-a-b"], expected: "aB", label: "one-letter words" },
    { args: ["data-id2"], expected: "id2", label: "a digit in the name" },
    { args: ["data-very-long-name-here"], expected: "veryLongNameHere", label: "four hyphens" },
    { args: ["data-data-set"], expected: "dataSet", label: "data appears again later" },
  ],
  solution: `function datasetKey(attribute) {
  const rest = attribute.slice("data-".length);
  let key = "";
  let capitalNext = false;
  for (const char of rest) {
    if (char === "-") {
      capitalNext = true;
    } else if (capitalNext) {
      key += char.toUpperCase();
      capitalNext = false;
    } else {
      key += char;
    }
  }
  return key;
}
`,
  explanation: `\`slice("data-".length)\` cuts off exactly the prefix. Using \`replaceAll("data-", "")\` instead would also remove a later \`data-\`, as in \`data-data-set\`.

The loop copies characters one by one. A hyphen is never copied: it only sets a flag that says "the next character is the start of a new word", and the next character goes in as a capital.

In the browser it works both ways: setting \`li.dataset.userId = "8"\` writes the attribute \`data-user-id="8"\`, and every \`dataset\` value is text.`,
  alternative: {
    code: `function datasetKey(attribute) {
  const words = attribute.slice(5).split("-");
  return words
    .map((word, i) => (i === 0 ? word : word[0].toUpperCase() + word.slice(1)))
    .join("");
}
`,
    note: "Split the name into words at the hyphens, give every word but the first a capital first letter, and join them with nothing in between.",
  },
});
