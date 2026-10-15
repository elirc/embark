import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "swap-halves",
  track: "first-steps",
  title: "Swap the halves",
  difficulty: "medium",
  access: "free",
  concepts: ["strings", "slicing", "string-length", "rounding"],
  statement: `Finish the function \`swapHalves(text)\` so it cuts the text in half and returns the second half followed by the first half.

When the text has an odd number of characters, the middle character belongs to the **second** half, so the first half is the shorter one.

| Call | Returns |
| --- | --- |
| \`swapHalves("abcdef")\` | \`"defabc"\` |
| \`swapHalves("lemon")\` | \`"monle"\` |
| \`swapHalves("ab")\` | \`"ba"\` |

For \`"lemon"\`, the first half is \`"le"\` and the second half is \`"mon"\`.`,
  functionName: "swapHalves",
  starter: `function swapHalves(text) {
  // 1. Work out where the first half ends.
  // 2. Cut out both halves with slice.
  // 3. Join them, second half first.
  return text;
}
`,
  visibleTests: [
    { args: ["abcdef"], expected: "defabc" },
    { args: ["lemon"], expected: "monle" },
    { args: ["ab"], expected: "ba" },
  ],
  hiddenTests: [
    { args: [""], expected: "", label: "an empty string" },
    { args: ["x"], expected: "x", label: "a single character" },
    { args: ["abc"], expected: "bca", label: "three characters" },
    { args: ["noon"], expected: "onno", label: "an even length" },
    { args: ["hello world"], expected: " worldhello", label: "the space goes with the second half" },
  ],
  solution: `function swapHalves(text) {
  const middle = Math.floor(text.length / 2);
  const first = text.slice(0, middle);
  const second = text.slice(middle);
  return second + first;
}
`,
  explanation: `Everything depends on where you cut. Half of \`"lemon"\`'s length is \`2.5\`, which is not a position. \`Math.floor\` rounds it down to \`2\`, so the first half is the two characters before position \`2\` and the second half starts there, including the middle \`m\`.

\`Math.ceil\` or \`Math.round\` would give \`3\` and put the middle character in the first half instead: \`"onlem"\`.

Even and empty strings need no special care: half of \`6\` is already whole, and for \`""\` both halves are empty.`,
  alternative: {
    code: `function swapHalves(text) {
  const middle = Math.floor(text.length / 2);
  return (text + text).slice(middle, middle + text.length);
}
`,
    note: "Writing the text twice in a row puts the second half right before a fresh copy of the first half. Cutting a window as long as the original from the middle reads off the swapped text in one slice.",
  },
});
