import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "wrap-index",
  track: "first-steps",
  title: "Wrap around",
  difficulty: "hard",
  access: "free",
  concepts: ["numbers", "remainder", "arithmetic", "indexes"],
  statement: `A photo viewer numbers its photos from \`0\` to \`length - 1\`. Pressing "next" on the last photo goes back to photo \`0\`, and pressing "back" on photo \`0\` goes to the last one. So any number of presses, forwards or backwards, lands on a real photo.

Finish the function \`wrapIndex(index, length)\` so it turns any whole number \`index\`, even a negative one, into the matching position between \`0\` and \`length - 1\`.

| Call | Returns |
| --- | --- |
| \`wrapIndex(7, 5)\` | \`2\` |
| \`wrapIndex(-1, 5)\` | \`4\` |
| \`wrapIndex(3, 5)\` | \`3\` |

\`length\` is a whole number, at least 1. Try \`-1 % 5\` in the console before you start: the remainder operator keeps the sign of the left number.`,
  functionName: "wrapIndex",
  starter: `function wrapIndex(index, length) {
  // 1. Take the remainder after dividing by length.
  // 2. A negative remainder is still too small: lift it into range.
  return index % length;
}
`,
  visibleTests: [
    { args: [7, 5], expected: 2 },
    { args: [-1, 5], expected: 4 },
    { args: [3, 5], expected: 3 },
  ],
  hiddenTests: [
    { args: [0, 4], expected: 0, label: "the first position" },
    { args: [5, 5], expected: 0, label: "exactly one lap forwards" },
    { args: [-5, 5], expected: 0, label: "exactly one lap backwards" },
    { args: [-6, 5], expected: 4, label: "more than one lap backwards" },
    { args: [-13, 4], expected: 3, label: "several laps backwards" },
    { args: [100, 7], expected: 2, label: "many laps forwards" },
    { args: [-1, 1], expected: 0, label: "only one photo" },
  ],
  solution: `function wrapIndex(index, length) {
  const remainder = index % length;
  return (remainder + length) % length;
}
`,
  explanation: `\`index % length\` gets close: \`7 % 5\` is \`2\`. But for negative numbers JavaScript's remainder is negative too: \`-1 % 5\` is \`-1\`, not \`4\`.

The remainder is always between \`-(length - 1)\` and \`length - 1\`, so adding \`length\` once makes it 0 or more. That overshoots for numbers that were already fine (\`2 + 5\` is \`7\`), so a second \`% length\` brings everything back into range.

The tempting shortcut \`(index + length) % length\` only fixes indexes down to \`-length\`. One more lap back, such as \`-6\`, still comes out negative.`,
  alternative: {
    code: `function wrapIndex(index, length) {
  return index - Math.floor(index / length) * length;
}
`,
    note: "Math.floor always rounds down, even below zero (Math.floor(-0.2) is -1), so it counts whole laps correctly in both directions. Taking those laps away leaves the position inside the range.",
  },
});
