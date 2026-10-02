import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "unicode-word-counts",
  track: "modern-javascript",
  title: "Count words in any language",
  difficulty: "hard",
  access: "pro",
  concepts: ["regular-expressions", "unicode", "unicode-property-escapes", "normalize", "objects"],
  statement: `A comments page wants to show the most used words, and its readers write in many languages. Write \`wordCounts(text)\` that returns an object whose keys are the words, in lowercase, and whose values are how many times each word appears.

\`\`\`js
wordCounts("the cat and the hat");
// { the: 2, cat: 1, and: 1, hat: 1 }

wordCounts("Café, CAFÉ and café!");
// { café: 3, and: 1 }
\`\`\`

What counts as a **word**:

- a run of letters, digits and accent marks from **any** writing system: \`café\`, \`γεια\`, \`привет\`, \`42\`;
- an apostrophe (\`'\` or \`’\`) or a hyphen \`-\` **between** two such characters joins them into one word: \`don't\`, \`well-known\`. At the start or end of a word they are not part of it;
- everything else separates words: spaces, punctuation, emoji.

Two more rules:

- Make every word lowercase with \`toLowerCase()\`.
- The same accented letter can be typed in two ways: as one character \`"é"\`, or as \`"e"\` followed by a separate accent mark \`"\\u0301"\`. Both should count as the same word. \`text.normalize("NFC")\` rewrites the text so each such pair becomes the single character.

\`\\w\` only knows the English letters \`a\` to \`z\`, digits and \`_\`. With the \`u\` (unicode) flag, a regular expression can use **Unicode property escapes** instead: \`\\p{L}\` matches any letter, \`\\p{N}\` any digit or number character and \`\\p{M}\` any accent mark.

\`\`\`js
"añadir 3 ½".match(/\\p{L}+/gu); // ["añadir"]
"añadir 3 ½".match(/\\p{N}/gu);  // ["3", "½"]
\`\`\``,
  functionName: "wordCounts",
  starter: String.raw`function wordCounts(text) {
  const counts = {};
  for (const word of text.toLowerCase().match(/\w+/g)) {
    counts[word] = (counts[word] || 0) + 1;
  }
  return counts;
}
`,
  visibleTests: [
    { args: ["the cat and the hat"], expected: { the: 2, cat: 1, and: 1, hat: 1 } },
    { args: ["Café, CAFÉ and café!"], expected: { café: 3, and: 1 } },
    { args: ["Γεια σου, γεια!"], expected: { γεια: 2, σου: 1 } },
  ],
  hiddenTests: [
    { args: [""], expected: {}, label: "no words at all" },
    {
      args: ["a well-known rock'n'roll song"],
      expected: { a: 1, "well-known": 1, "rock'n'roll": 1, song: 1 },
      label: "hyphens and apostrophes inside words",
    },
    {
      args: ["Cafe\u0301 or café?"],
      expected: { café: 2, or: 1 },
      label: "an accent typed two ways",
    },
    {
      args: ["Привет, мир! ПРИВЕТ!"],
      expected: { привет: 2, мир: 1 },
      label: "Cyrillic letters",
    },
    {
      args: ["hi 👋 hi 🎉 -- 3 cats, 12 dogs -- don’t"],
      expected: { hi: 2, "3": 1, cats: 1, "12": 1, dogs: 1, "don’t": 1 },
      label: "emoji, numbers, edge hyphens and a curly apostrophe",
    },
  ],
  solution: String.raw`const WORD = /[\p{L}\p{M}\p{N}]+(?:['’-][\p{L}\p{M}\p{N}]+)*/gu;

function wordCounts(text) {
  const counts = {};
  const words = text.normalize("NFC").match(WORD) ?? [];
  for (const word of words) {
    const key = word.toLowerCase();
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}
`,
  explanation: `The pattern has two parts:

- \`[\\p{L}\\p{M}\\p{N}]+\`: one or more letters, accent marks or number characters, in any script. The \`u\` flag is what makes \`\\p{...}\` work; without it the pattern is a syntax error.
- \`(?:['’-][\\p{L}\\p{M}\\p{N}]+)*\`: any number of "joiner, then more word characters". A joiner must be **followed** by word characters, so a hyphen or apostrophe at the edge of a word is never included, and \`--\` on its own matches nothing.

\`normalize("NFC")\` runs **before** matching, so \`"e"\` plus a separate accent mark becomes the single character \`"é"\`, and both spellings give the same key. \`\\p{M}\` is still in the pattern for marks that have no one-character form.

\`match\` with the \`g\` flag returns every match, or \`null\` when there are none, so \`?? []\` turns "no words" into an empty list. The starter crashed there (it looped over \`null\`), and its \`\\w\` split \`café\` into \`caf\` and dropped Greek and Cyrillic words entirely.

\`counts[key] ?? 0\` reads a count that may not exist yet. \`||\` would work too, since a stored count is never \`0\`, but \`??\` says what you mean: "if there is no count yet".`,
  alternative: {
    code: String.raw`const WORD = /[\p{L}\p{M}\p{N}]+(?:['’-][\p{L}\p{M}\p{N}]+)*/gu;

function wordCounts(text) {
  const counts = new Map();
  for (const [word] of text.normalize("NFC").toLowerCase().matchAll(WORD)) {
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  return Object.fromEntries(counts);
}
`,
    note: "matchAll returns an iterator of match objects (never null), so the empty case needs no guard. Counting in a Map and converting with Object.fromEntries at the end avoids any clash with keys an object already has. Lowercasing the whole text first gives the same words, since case does not change what the pattern matches.",
  },
});
