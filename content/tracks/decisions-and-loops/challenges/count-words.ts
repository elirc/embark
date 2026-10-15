import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "count-words",
  track: "decisions-and-loops",
  title: "Count the words",
  difficulty: "medium",
  access: "pro",
  concepts: ["for-loops", "counters", "logical-operators", "indexes"],
  statement: `Finish the function \`countWords(text)\` so it returns how many words are in \`text\`. A word is a run of characters that are not spaces.

| Call | Returns |
| --- | --- |
| \`countWords("one two three")\` | \`3\` |
| \`countWords("  hello   world ")\` | \`2\` |
| \`countWords("")\` | \`0\` |

Words can be separated by more than one space, and there may be spaces at the start or the end. Punctuation counts as part of a word.

Counting spaces does not work when there can be several in a row. Instead, count the places where a word **starts**: a character that is not a space, with a space (or nothing) just before it.`,
  functionName: "countWords",
  starter: `function countWords(text) {
  let count = 0;
  // 1. Look at every position in text.
  // 2. Is this the first character of a word?
  // 3. If so, count it.
  return count;
}
`,
  visibleTests: [
    { args: ["one two three"], expected: 3 },
    { args: ["  hello   world "], expected: 2 },
    { args: [""], expected: 0 },
  ],
  hiddenTests: [
    { args: ["     "], expected: 0, label: "nothing but spaces" },
    { args: ["solo"], expected: 1, label: "a single word" },
    { args: [" x"], expected: 1, label: "a space before a one-letter word" },
    { args: ["end. "], expected: 1, label: "punctuation and a space at the end" },
    { args: ["a b c d e"], expected: 5, label: "five one-letter words" },
    { args: ["wide  open  spaces"], expected: 3, label: "double spaces between words" },
  ],
  solution: `function countWords(text) {
  let count = 0;
  for (let i = 0; i < text.length; i++) {
    const isLetter = text[i] !== " ";
    const afterSpace = i === 0 || text[i - 1] === " ";
    if (isLetter && afterSpace) {
      count++;
    }
  }
  return count;
}
`,
  explanation: `Every word has exactly one first character, so counting first characters counts words, however many spaces surround them.

A character starts a word when it is not a space **and** the character before it is a space. The very first character has nothing before it, so \`i === 0 || ...\` treats the start of the text like a space. Because \`||\` short-circuits, \`text[i - 1]\` is never read when \`i\` is \`0\`.

"Spaces plus one" is the usual first try. It gives \`1\` for an empty string and far too many for \`"  hello   world "\`.`,
  alternative: {
    code: `function countWords(text) {
  let count = 0;
  let inWord = false;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === " ") {
      inWord = false;
    } else if (!inWord) {
      inWord = true;
      count++;
    }
  }
  return count;
}
`,
    note: "Remember whether you are inside a word. A space ends any word; a non-space while outside a word starts a new one and is counted. The flag replaces looking back at the previous character.",
  },
});
