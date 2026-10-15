import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "count-letter",
  track: "first-steps",
  title: "Count one letter",
  difficulty: "hard",
  access: "free",
  concepts: ["strings", "string-methods", "string-length", "arithmetic"],
  statement: `Finish the function \`countLetter(text, letter)\` so it returns how many times \`letter\` appears in \`text\`. Capitals do not matter: \`"A"\` and \`"a"\` count as the same letter, whichever one you are asked for.

| Call | Returns |
| --- | --- |
| \`countLetter("banana", "a")\` | \`3\` |
| \`countLetter("Hoist", "h")\` | \`1\` |
| \`countLetter("tree", "z")\` | \`0\` |

\`letter\` is always one character, and it can be a space. You have not met loops yet, and you do not need one. Think about what happens to the **length** of the text if you remove every copy of the letter.`,
  functionName: "countLetter",
  starter: `function countLetter(text, letter) {
  // 1. Make the text and the letter the same case.
  // 2. Remove every copy of the letter.
  // 3. Compare the lengths before and after.
  return 0;
}
`,
  visibleTests: [
    { args: ["banana", "a"], expected: 3 },
    { args: ["Hoist", "h"], expected: 1 },
    { args: ["tree", "z"], expected: 0 },
  ],
  hiddenTests: [
    { args: ["", "a"], expected: 0, label: "empty text" },
    { args: ["AaAa", "a"], expected: 4, label: "capitals in the text count too" },
    { args: ["Mississippi", "S"], expected: 4, label: "asked for a capital letter" },
    { args: ["a b c", " "], expected: 2, label: "spaces can be counted" },
    { args: ["bookkeeper", "e"], expected: 3, label: "letters spread through the word" },
    { args: ["zzz", "z"], expected: 3, label: "the text is nothing but the letter" },
  ],
  solution: `function countLetter(text, letter) {
  const lower = text.toLowerCase();
  const without = lower.replaceAll(letter.toLowerCase(), "");
  return lower.length - without.length;
}
`,
  explanation: `Every copy of the letter you remove makes the text one character shorter. So the difference between the length before and after \`replaceAll(letter, "")\` is the number of copies.

Ignoring capitals means changing **both** strings to the same case. Lower-casing only the text is the usual slip: \`countLetter("Mississippi", "S")\` then looks for a capital \`S\` in \`"mississippi"\` and finds none.`,
  alternative: {
    code: `function countLetter(text, letter) {
  const upper = text.toUpperCase();
  const target = letter.toUpperCase();
  const removed = upper.length - upper.replaceAll(target, "").length;
  return removed / target.length;
}
`,
    note: "The same idea in capitals, divided by the length of what was removed. For one letter that changes nothing, but it means the function would also count whole words: removing three copies of \"cat\" shortens the text by nine.",
  },
});
