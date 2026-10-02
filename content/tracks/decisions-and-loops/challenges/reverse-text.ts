import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "reverse-text",
  track: "decisions-and-loops",
  title: "Backwards",
  difficulty: "medium",
  access: "pro",
  concepts: ["for-loops", "strings", "indexes", "string-length"],
  statement: `Finish the function \`reverseText(text)\` so it returns the same characters in the opposite order.

| Call | Returns |
| --- | --- |
| \`reverseText("lamp")\` | \`"pmal"\` |
| \`reverseText("Hoist")\` | \`"tsioH"\` |
| \`reverseText("a b c")\` | \`"c b a"\` |

Every character moves, including spaces, digits and punctuation. Use a loop: \`text[i]\` is the character at position \`i\`, and the last position is \`text.length - 1\`.`,
  functionName: "reverseText",
  starter: `function reverseText(text) {
  let reversed = "";
  // Add the characters to reversed, last one first.
  return reversed;
}
`,
  visibleTests: [
    { args: ["lamp"], expected: "pmal" },
    { args: ["Hoist"], expected: "tsioH" },
    { args: ["a b c"], expected: "c b a" },
  ],
  hiddenTests: [
    { args: [""], expected: "", label: "an empty string" },
    { args: ["x"], expected: "x", label: "a single character" },
    { args: ["level"], expected: "level", label: "a word that reads the same both ways" },
    { args: ["12:30!"], expected: "!03:21", label: "digits and punctuation" },
    { args: ["  two spaces"], expected: "secaps owt  ", label: "leading spaces end up at the end" },
  ],
  solution: `function reverseText(text) {
  let reversed = "";
  for (let i = text.length - 1; i >= 0; i--) {
    reversed = reversed + text[i];
  }
  return reversed;
}
`,
  explanation: `The loop counts **down**: it starts at the last position, \`text.length - 1\`, and stops after position 0. Each pass adds one character to the end of \`reversed\`.

For \`"lamp"\`:

| \`i\` | \`text[i]\` | \`reversed\` after the pass |
| --- | --- | --- |
| 3 | \`"p"\` | \`"p"\` |
| 2 | \`"m"\` | \`"pm"\` |
| 1 | \`"a"\` | \`"pma"\` |
| 0 | \`"l"\` | \`"pmal"\` |

Starting at \`text.length\` instead is an off-by-one mistake: \`text[4]\` does not exist, so it is \`undefined\`, and the result would begin with the word "undefined". For an empty string the loop starts at \`-1\`, the condition is \`false\` straight away, and \`""\` is returned.`,
  alternative: {
    code: `function reverseText(text) {
  let reversed = "";
  for (let i = 0; i < text.length; i++) {
    reversed = text[i] + reversed;
  }
  return reversed;
}
`,
    note: "Walk forwards through the text as usual, but put each character in front of what you have so far. The first character ends up last because every later character is added before it.",
  },
});
