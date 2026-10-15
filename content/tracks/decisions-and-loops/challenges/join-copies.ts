import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "join-copies",
  track: "decisions-and-loops",
  title: "Copies with a separator",
  difficulty: "easy",
  access: "pro",
  concepts: ["for-loops", "accumulators", "strings", "if-statements"],
  statement: `Finish the function \`joinCopies(word, times, separator)\` so it returns \`times\` copies of \`word\`, with \`separator\` **between** each pair of copies. There is no separator before the first copy or after the last one.

| Call | Returns |
| --- | --- |
| \`joinCopies("ha", 3, "-")\` | \`"ha-ha-ha"\` |
| \`joinCopies("go", 2, " ")\` | \`"go go"\` |
| \`joinCopies("yes", 1, ", ")\` | \`"yes"\` |

\`times\` is a whole number, 0 or more. Zero copies is an empty string.`,
  functionName: "joinCopies",
  starter: `function joinCopies(word, times, separator) {
  let result = "";
  // 1. Loop once for each copy.
  // 2. Add the separator only between copies.
  // 3. Add the word.
  return result;
}
`,
  visibleTests: [
    { args: ["ha", 3, "-"], expected: "ha-ha-ha" },
    { args: ["go", 2, " "], expected: "go go" },
    { args: ["yes", 1, ", "], expected: "yes" },
  ],
  hiddenTests: [
    { args: ["ha", 0, "-"], expected: "", label: "zero copies" },
    { args: ["ab", 4, ""], expected: "abababab", label: "an empty separator" },
    { args: ["x", 5, ", "], expected: "x, x, x, x, x", label: "five copies" },
    { args: ["", 3, "+"], expected: "++", label: "an empty word still gets separators" },
    { args: ["hip", 2, " and "], expected: "hip and hip", label: "a separator of several characters" },
  ],
  solution: `function joinCopies(word, times, separator) {
  let result = "";
  for (let i = 0; i < times; i++) {
    if (i > 0) {
      result = result + separator;
    }
    result = result + word;
  }
  return result;
}
`,
  explanation: `There is always one separator fewer than there are copies, so a loop that adds "word plus separator" every time ends with one too many. The \`if (i > 0)\` skips the separator on the first pass only: every later copy gets a separator in front of it.

Starting with \`result = word\` and looping from 1 also avoids the extra separator, but then zero copies still returns one word.`,
  alternative: {
    code: `function joinCopies(word, times, separator) {
  let result = "";
  for (let i = 0; i < times; i++) {
    result = result + word + separator;
  }
  return result.slice(0, result.length - separator.length);
}
`,
    note: "Add a separator after every copy, then cut the last one off. Using the separator's length (not -1) makes it work for separators of any size, and for an empty result there is nothing to cut.",
  },
});
