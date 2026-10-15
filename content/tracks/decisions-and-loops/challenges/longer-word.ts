import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "longer-word",
  track: "decisions-and-loops",
  title: "The longer word",
  difficulty: "easy",
  access: "pro",
  concepts: ["conditional-operator", "comparison-operators", "string-length"],
  statement: `Finish the function \`longerWord(a, b)\` so it returns whichever of the two strings has more characters. When they are the same length, return the **first** one, \`a\`.

| Call | Returns |
| --- | --- |
| \`longerWord("apple", "fig")\` | \`"apple"\` |
| \`longerWord("kiwi", "banana")\` | \`"banana"\` |
| \`longerWord("pear", "plum")\` | \`"pear"\` |

Spaces and punctuation count as characters.`,
  functionName: "longerWord",
  starter: `function longerWord(a, b) {
  // 1. Compare the two lengths.
  // 2. On a tie, keep a.
  return a;
}
`,
  visibleTests: [
    { args: ["apple", "fig"], expected: "apple" },
    { args: ["kiwi", "banana"], expected: "banana" },
    { args: ["pear", "plum"], expected: "pear" },
  ],
  hiddenTests: [
    { args: ["x", "yy"], expected: "yy", label: "the second is longer by one" },
    { args: ["same", "SAME"], expected: "same", label: "a tie keeps the first" },
    { args: ["", "a"], expected: "a", label: "an empty first string" },
    { args: ["", ""], expected: "", label: "two empty strings" },
    { args: ["a  b", "abc"], expected: "a  b", label: "spaces count as characters" },
  ],
  solution: `function longerWord(a, b) {
  return a.length >= b.length ? a : b;
}
`,
  explanation: `Compare the \`length\` of each string, not the strings themselves: \`"pear" > "plum"\` compares them in dictionary order, which has nothing to do with size.

The tie rule decides between \`>\` and \`>=\`. With \`a.length > b.length\`, a tie falls through to \`b\`, so \`"pear"\` and \`"plum"\` would give \`"plum"\`. Using \`>=\` sends ties to \`a\`.`,
  alternative: {
    code: `function longerWord(a, b) {
  if (b.length > a.length) {
    return b;
  }
  return a;
}
`,
    note: "Turn the question around: only switch to b when it is strictly longer. Everything else, ties included, returns a.",
  },
});
