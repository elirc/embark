import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "middle-character",
  track: "first-steps",
  title: "The middle of a word",
  difficulty: "hard",
  access: "free",
  concepts: ["strings", "slicing", "string-length", "rounding", "arithmetic"],
  statement: `Finish the function \`middle(text)\` so it returns the middle of the text:

- when the length is **odd**, the one character in the middle;
- when the length is **even**, the two characters in the middle.

| Call | Returns |
| --- | --- |
| \`middle("hoist")\` | \`"i"\` |
| \`middle("code")\` | \`"od"\` |
| \`middle("a")\` | \`"a"\` |

An empty string has no middle, so it gives back \`""\`.

You have not met \`if\` yet, and you do not need it. Work out where the middle starts and where it ends with arithmetic and \`Math.floor\`, and test your formula on lengths 4 and 5 by hand.`,
  functionName: "middle",
  starter: `function middle(text) {
  // 1. Work out the position where the middle starts.
  // 2. Work out the position just after it ends.
  // 3. Slice between them.
  return text.charAt(Math.floor(text.length / 2));
}
`,
  visibleTests: [
    { args: ["hoist"], expected: "i" },
    { args: ["code"], expected: "od" },
    { args: ["a"], expected: "a" },
  ],
  hiddenTests: [
    { args: [""], expected: "", label: "an empty string" },
    { args: ["ab"], expected: "ab", label: "two characters" },
    { args: ["middle"], expected: "dd", label: "an even length of six" },
    { args: ["racecar"], expected: "e", label: "an odd length of seven" },
    { args: ["one two"], expected: " ", label: "the middle is a space" },
    { args: ["abcdefghij"], expected: "ef", label: "a longer even length" },
  ],
  solution: `function middle(text) {
  const start = Math.floor((text.length - 1) / 2);
  const end = Math.floor(text.length / 2) + 1;
  return text.slice(start, end);
}
`,
  explanation: `Write out both cases and look for one formula that fits.

- \`"hoist"\` (length 5): the middle is position 2, so slice from 2 to 3.
- \`"code"\` (length 4): the middle is positions 1 and 2, so slice from 1 to 3.

The start is \`Math.floor((length - 1) / 2)\`: that is \`2\` for 5 and \`1\` for 4. The end is \`Math.floor(length / 2) + 1\`: that is \`3\` for both. For odd lengths the two formulas land one apart, and for even lengths two apart, which is exactly the one or two characters you need.

Picking one character with \`charAt(length / 2)\` is the usual first try. It is right for odd lengths and loses a character for even ones.`,
  alternative: {
    code: `function middle(text) {
  const cut = Math.floor((text.length - 1) / 2);
  return text.slice(cut, text.length - cut);
}
`,
    note: "Peel the same number of characters off both ends. Removing (length - 1) / 2 rounded down from each side leaves one character when the length is odd and two when it is even.",
  },
});
