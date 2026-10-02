import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "title-case",
  track: "modern-javascript",
  title: "Title case with a replacer",
  difficulty: "medium",
  access: "pro",
  concepts: ["regular-expressions", "replace", "callbacks", "global-flag"],
  statement: `A book shop gets titles typed in every style: \`"the lord of the rings"\`, \`"a TALE of TWO cities"\`. Write \`titleCase(text)\` that tidies them.

\`\`\`js
titleCase("the lord of the rings"); // "The Lord of the Rings"
titleCase("a TALE of TWO cities");  // "A Tale of Two Cities"
\`\`\`

The rules:

- A **word** is a run of the letters \`a\` to \`z\` (either case). An apostrophe **between** letters belongs to the word: \`don't\` is one word.
- Each word becomes a capital letter followed by lowercase letters.
- These small words stay all lowercase: \`a\`, \`an\`, \`and\`, \`in\`, \`of\`, \`on\`, \`the\`, \`to\`. The **first** word of the text is always capitalized, even when it is a small word.
- Everything that is not part of a word (spaces, digits, punctuation) stays exactly where it is.

\`replace\` can take a function instead of replacement text. With a regular expression that has the \`g\` (global) flag, it calls the function once per match and puts whatever the function returns in place of that match:

\`\`\`js
"3 cats and 12 dogs".replace(/\\d+/g, (digits) => String(Number(digits) * 2));
// "6 cats and 24 dogs"
\`\`\``,
  functionName: "titleCase",
  starter: String.raw`function titleCase(text) {
  return text.replace(/\b[a-z]/, (letter) => letter.toUpperCase());
}
`,
  visibleTests: [
    { args: ["the lord of the rings"], expected: "The Lord of the Rings" },
    { args: ["a TALE of TWO cities"], expected: "A Tale of Two Cities" },
  ],
  hiddenTests: [
    { args: [""], expected: "", label: "empty text" },
    { args: ["don't stop me now"], expected: "Don't Stop Me Now", label: "an apostrophe" },
    { args: ["war AND peace"], expected: "War and Peace", label: "a small word in the middle" },
    {
      args: ["  spaces   stay   put "],
      expected: "  Spaces   Stay   Put ",
      label: "spacing is kept",
    },
    {
      args: ["the-end: part 2 of 3"],
      expected: "The-End: Part 2 of 3",
      label: "punctuation and digits",
    },
    { args: ["of mice and men"], expected: "Of Mice and Men", label: "a small first word" },
  ],
  solution: String.raw`const SMALL_WORDS = ["a", "an", "and", "in", "of", "on", "the", "to"];

function titleCase(text) {
  let count = 0;
  return text.replace(/[a-z]+(?:'[a-z]+)*/gi, (word) => {
    count += 1;
    const lower = word.toLowerCase();
    if (count > 1 && SMALL_WORDS.includes(lower)) {
      return lower;
    }
    return lower[0].toUpperCase() + lower.slice(1);
  });
}
`,
  explanation: `The pattern \`/[a-z]+(?:'[a-z]+)*/gi\` reads as "letters, then any number of (apostrophe and more letters)". \`(?: ... )\` groups without capturing, and the flags do two jobs:

- \`g\` (global) makes \`replace\` handle **every** match, not just the first;
- \`i\` (ignore case) lets \`[a-z]\` match capitals too.

Because the pattern only matches words, everything between them (spaces, hyphens, digits, colons) is never touched, so spacing and punctuation survive unchanged.

The callback decides each word's new form. \`count\` lives outside the callback, and each call adds one to it, so the first word is the one where \`count\` is \`1\`. Every word is lowercased first, which tidies \`"TALE"\` and makes the small-word check work on \`"AND"\`.

The starter had no \`g\` flag, so only the first letter of the whole text changed, and nothing lowercased the rest.`,
  alternative: {
    code: String.raw`const SMALL_WORDS = ["a", "an", "and", "in", "of", "on", "the", "to"];

function titleCase(text) {
  const firstWordAt = text.search(/[a-z]/i);
  return text.replace(/[a-z]+(?:'[a-z]+)*/gi, (word, offset) => {
    const lower = word.toLowerCase();
    if (offset !== firstWordAt && SMALL_WORDS.includes(lower)) {
      return lower;
    }
    return lower[0].toUpperCase() + lower.slice(1);
  });
}
`,
    note: "The replacer also receives the position (offset) of each match as its second argument. search finds where the first word starts, so the callback can tell the first word apart without a counter.",
  },
});
