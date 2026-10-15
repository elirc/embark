import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "first-unique-letter",
  track: "algorithms",
  title: "The first character that appears once",
  difficulty: "easy",
  access: "pro",
  concepts: ["frequency-map", "hash-maps", "map-collection", "strings"],
  statement: `Write \`firstUnique(text)\` that returns the **index** of the first character in \`text\` that appears exactly once in the whole text. If every character repeats, return \`-1\`.

- Capitals matter: \`"S"\` and \`"s"\` are different characters.
- Spaces and punctuation are characters like any other.

| Call | Returns | Why |
| --- | --- | --- |
| \`firstUnique("level up")\` | \`2\` | \`l\` and \`e\` appear twice; \`v\` (index 2) appears once |
| \`firstUnique("aabbcc")\` | \`-1\` | every character repeats |
| \`firstUnique("Swiss")\` | \`0\` | \`S\` appears once; \`s\` appears twice |

Constraints: \`text\` has up to 100,000 characters. Two passes over the text are enough: one to count, one to find.`,
  functionName: "firstUnique",
  starter: `function firstUnique(text) {
  for (let i = 0; i < text.length; i += 1) {
    if (text.indexOf(text[i]) === i) {
      return i;
    }
  }
  return -1;
}
`,
  visibleTests: [
    { args: ["level up"], expected: 2 },
    { args: ["aabbcc"], expected: -1 },
    { args: ["Swiss"], expected: 0 },
  ],
  hiddenTests: [
    { args: [""], expected: -1, label: "empty text" },
    { args: ["z"], expected: 0, label: "a single character" },
    { args: ["tattoo"], expected: 1, label: "the unique one is in the middle" },
    { args: ["abcabcd"], expected: 6, label: "the only unique character is last" },
    { args: ["  x  "], expected: 2, label: "spaces count as characters" },
  ],
  solution: `function firstUnique(text) {
  const counts = new Map();
  for (const ch of text) {
    counts.set(ch, (counts.get(ch) ?? 0) + 1);
  }
  for (let i = 0; i < text.length; i += 1) {
    if (counts.get(text[i]) === 1) {
      return i;
    }
  }
  return -1;
}
`,
  explanation: `The starter asks "is this the **first** time I see this character?", which is true for index 0 of every non-empty text. The question is "does this character appear **only once**?", and that needs the whole text, including the part after \`i\`.

A **frequency map** (a [frequency count](/reference/frequency-count)) answers it. The first loop counts every character in a Map: \`counts.get(ch) ?? 0\` gives 0 for a character not seen yet, and adding 1 records this sighting. After that loop the Map knows the full count of every character.

The second loop walks the text **in order** and returns the first index whose count is exactly 1. Walking the text (not the Map) is what makes it the *first* such character.

**Complexity:** two passes of n steps, and each Map \`get\`/\`set\` takes constant time, so O(n) time. The Map holds one entry per different character: at most O(n), and in practice small (the alphabet plus punctuation).`,
  alternative: {
    code: `function firstUnique(text) {
  for (let i = 0; i < text.length; i += 1) {
    if (text.indexOf(text[i]) === text.lastIndexOf(text[i])) {
      return i;
    }
  }
  return -1;
}
`,
    note: "A character appears once exactly when its first and last positions are the same. Short, with no Map, but indexOf and lastIndexOf each scan the text, so the worst case is O(n²) time. It is fast in practice on ordinary text, where repeats are found quickly, and slow on text with many different characters.",
  },
});
