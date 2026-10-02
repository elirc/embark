import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "top-words",
  track: "arrays-and-objects",
  title: "Most common words",
  difficulty: "hard",
  access: "pro",
  concepts: ["maps", "sorting", "compare-functions", "string-methods", "nested-arrays"],
  statement: `Write \`topWords(text, n)\` so it finds the \`n\` most common words in \`text\`.

- \`text\` holds only letters and spaces. Words may be separated by more than one space, and there may be spaces at the start or end.
- Capitals do not matter: \`"Go"\` and \`"go"\` are the same word. Report every word in small letters.
- Return an array of \`[word, count]\` pairs, the most common first. Words with the same count go in alphabetical order.
- Return at most \`n\` pairs (fewer if the text has fewer different words).

| Call | Returns |
| --- | --- |
| \`topWords("the cat and the hat", 2)\` | \`[["the", 2], ["and", 1]]\` |
| \`topWords("Go go GO stop", 5)\` | \`[["go", 3], ["stop", 1]]\` |
| \`topWords("", 3)\` | \`[]\` |

In a compare function, \`a.localeCompare(b)\` compares two pieces of text: it is negative when \`a\` comes first in alphabetical order, positive when \`b\` does, and \`0\` when they are the same.`,
  functionName: "topWords",
  starter: `function topWords(text, n) {
  const counts = new Map();
  // 1. Count each word: small letters, and skip the empty pieces split makes.
  // 2. Turn counts into an array of [word, count] pairs.
  // 3. Sort the pairs: highest count first, ties in alphabetical order.
  // 4. Keep the first n pairs.
  return [];
}
`,
  visibleTests: [
    {
      args: ["the cat and the hat", 2],
      expected: [
        ["the", 2],
        ["and", 1],
      ],
    },
    {
      args: ["Go go GO stop", 5],
      expected: [
        ["go", 3],
        ["stop", 1],
      ],
    },
    { args: ["", 3], expected: [] },
  ],
  hiddenTests: [
    {
      args: ["  spaced   out  words  ", 2],
      expected: [
        ["out", 1],
        ["spaced", 1],
      ],
      label: "extra spaces everywhere",
    },
    {
      args: ["b a c b a b", 3],
      expected: [
        ["b", 3],
        ["a", 2],
        ["c", 1],
      ],
      label: "every count different",
    },
    { args: ["one two three", 0], expected: [], label: "n is zero" },
    {
      args: ["pear apple pear fig apple pear", 2],
      expected: [
        ["pear", 3],
        ["apple", 2],
      ],
      label: "fewer pairs than words",
    },
    {
      args: ["zeta alpha mid", 3],
      expected: [
        ["alpha", 1],
        ["mid", 1],
        ["zeta", 1],
      ],
      label: "every word tied",
    },
    {
      args: ["Sun sun moon Moon star", 3],
      expected: [
        ["moon", 2],
        ["sun", 2],
        ["star", 1],
      ],
      label: "a tie at the top",
    },
  ],
  solution: `function topWords(text, n) {
  const counts = new Map();
  for (const piece of text.toLowerCase().split(" ")) {
    if (piece === "") {
      continue;
    }
    if (counts.has(piece)) {
      counts.set(piece, counts.get(piece) + 1);
    } else {
      counts.set(piece, 1);
    }
  }
  const pairs = [...counts];
  pairs.sort((a, b) => {
    if (a[1] !== b[1]) {
      return b[1] - a[1];
    }
    return a[0].localeCompare(b[0]);
  });
  return pairs.slice(0, n);
}
`,
  explanation: `**Counting.** \`split(" ")\` cuts the text at every single space, so two spaces in a row, or a space at either end, leave empty pieces \`""\`. Skipping them is what keeps \`""\` out of the counts. A \`Map\` holds one counter per word: \`has\` asks whether the word is new, \`get\` reads its counter and \`set\` stores the new one.

**Pairs.** Spreading a Map, \`[...counts]\`, gives an array of \`[key, value]\` pairs in the order the words were first seen, which is exactly the shape the answer needs.

**Sorting on two rules.** The compare function looks at the counts first. Only when they are equal does it fall back to the words, with \`localeCompare\`. This "first rule, then tie-breaker" pattern works for any number of rules.

\`slice(0, n)\` then keeps the top \`n\`, and returns fewer when there are fewer pairs.`,
  alternative: {
    code: `function topWords(text, n) {
  const words = text
    .toLowerCase()
    .split(" ")
    .filter((word) => word !== "");
  words.sort();
  const pairs = [];
  for (const word of words) {
    const last = pairs[pairs.length - 1];
    if (last !== undefined && last[0] === word) {
      last[1] = last[1] + 1;
    } else {
      pairs.push([word, 1]);
    }
  }
  pairs.sort((a, b) => b[1] - a[1]);
  return pairs.slice(0, n);
}
`,
    note: "No Map: sort the words alphabetically so equal words sit next to each other, then count each run. The pairs are already in alphabetical order, and sort is stable, so sorting by count alone keeps ties alphabetical. sort() with no compare function is fine here because every word is small letters.",
  },
});
