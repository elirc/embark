import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "censor-word",
  track: "first-steps",
  title: "Star out a word",
  difficulty: "medium",
  access: "free",
  concepts: ["strings", "string-methods", "string-length"],
  statement: `A chat filter hides a word by replacing each of its letters with \`*\`.

Finish the function \`censor(text, word)\` so it returns \`text\` with **every** appearance of \`word\` replaced by as many stars as \`word\` has characters.

| Call | Returns |
| --- | --- |
| \`censor("the cat sat on the mat", "the")\` | \`"*** cat sat on *** mat"\` |
| \`censor("bad", "bad")\` | \`"***"\` |

Capitals must match exactly, so \`"Bad"\` is not the same as \`"bad"\`. The word is hidden even when it is part of a longer word. \`word\` is never empty.`,
  functionName: "censor",
  starter: `function censor(text, word) {
  // 1. Build a row of stars as long as the word.
  // 2. Replace every appearance of the word with it.
  return text.replace(word, "***");
}
`,
  visibleTests: [
    { args: ["the cat sat on the mat", "the"], expected: "*** cat sat on *** mat" },
    { args: ["bad", "bad"], expected: "***" },
  ],
  hiddenTests: [
    { args: ["nothing here", "zzz"], expected: "nothing here", label: "the word is not there" },
    {
      args: ["a pin and a needle", "needle"],
      expected: "a pin and a ******",
      label: "a longer word needs more stars",
    },
    { args: ["Bad bad BAD", "bad"], expected: "Bad *** BAD", label: "capitals must match exactly" },
    {
      args: ["catalogue of cats", "cat"],
      expected: "***alogue of ***s",
      label: "inside longer words too",
    },
    { args: ["aaaa", "aa"], expected: "****", label: "two appearances side by side" },
    { args: ["no no no", "no"], expected: "** ** **", label: "a two-letter word" },
  ],
  solution: `function censor(text, word) {
  const stars = "*".repeat(word.length);
  return text.replaceAll(word, stars);
}
`,
  explanation: `Two details cause most mistakes.

1. \`replace\` only changes the **first** match. \`replaceAll\` changes every one.
2. The number of stars depends on the word. Typing \`"***"\` works for three-letter words only. \`"*".repeat(word.length)\` builds exactly as many stars as the word has characters.`,
  alternative: {
    code: `function censor(text, word) {
  return text.replaceAll(word, "".padEnd(word.length, "*"));
}
`,
    note: "padEnd fills a string with a character until it reaches a length. Starting from an empty string, it builds the row of stars just like repeat.",
  },
});
