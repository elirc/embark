import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "first-word",
  track: "first-steps",
  title: "The first word",
  difficulty: "medium",
  access: "free",
  concepts: ["strings", "string-methods", "slicing", "indexes"],
  statement: `Finish the function \`firstWord(sentence)\` so it returns the first word of a sentence. A word ends at a space.

| Call | Returns |
| --- | --- |
| \`firstWord("hello there")\` | \`"hello"\` |
| \`firstWord("  Ready set go")\` | \`"Ready"\` |
| \`firstWord("Wait")\` | \`"Wait"\` |

The sentence may start or end with spaces, and it may be a single word with no space after it. Punctuation is part of a word.

\`indexOf(" ")\` gives the position of the first space, or \`-1\` when there is none. Think about what \`slice(0, -1)\` would do to a single word, and how you could make sure there is always a space to find.`,
  functionName: "firstWord",
  starter: `function firstWord(sentence) {
  // 1. Remove the spaces at the start.
  // 2. Make sure there is always a space to find.
  // 3. Return everything before the first space.
  return sentence.slice(0, sentence.indexOf(" "));
}
`,
  visibleTests: [
    { args: ["hello there"], expected: "hello" },
    { args: ["  Ready set go"], expected: "Ready" },
    { args: ["Wait"], expected: "Wait" },
  ],
  hiddenTests: [
    { args: ["I am here"], expected: "I", label: "a one-letter first word" },
    { args: ["Stop. Look"], expected: "Stop.", label: "punctuation stays with the word" },
    { args: ["well  spaced"], expected: "well", label: "two spaces in a row" },
    { args: ["ten-minute walk"], expected: "ten-minute", label: "a hyphen is not a space" },
    { args: ["  solo  "], expected: "solo", label: "one word with spaces around it" },
    { args: [""], expected: "", label: "an empty sentence" },
  ],
  solution: `function firstWord(sentence) {
  const text = sentence.trim() + " ";
  return text.slice(0, text.indexOf(" "));
}
`,
  explanation: `Two problems hide in this one.

1. **Spaces at the start.** If the sentence starts with a space, \`indexOf(" ")\` finds it at position \`0\` and the answer is empty. \`trim()\` removes those spaces first.
2. **No space at all.** For \`"Wait"\`, \`indexOf\` gives \`-1\`, and \`slice(0, -1)\` cuts off the last letter, giving \`"Wai"\`. Adding one space to the end guarantees there is always a space to find, right after the last word.

With both fixed, \`slice(0, position)\` cuts out everything before the first space.`,
  alternative: {
    code: `function firstWord(sentence) {
  const text = sentence.trim();
  const space = text.indexOf(" ");
  const end = (space + text.length + 1) % (text.length + 1);
  return text.slice(0, end);
}
`,
    note: "The remainder turns -1 into the full length and leaves every real position unchanged, because it only wraps numbers that go past text.length. Clever, but adding a space says what it means more plainly.",
  },
});
