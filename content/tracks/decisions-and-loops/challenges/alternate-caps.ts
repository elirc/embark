import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "alternate-caps",
  track: "decisions-and-loops",
  title: "Alternating capitals",
  difficulty: "easy",
  access: "pro",
  concepts: ["for-loops", "remainder", "conditional-operator", "string-methods"],
  statement: `Finish the function \`alternateCaps(text)\` so it returns the text with its characters alternating between small and capital letters: the character at position 0 in lower case, position 1 in upper case, position 2 in lower case, and so on.

| Call | Returns |
| --- | --- |
| \`alternateCaps("hello")\` | \`"hElLo"\` |
| \`alternateCaps("HOIST")\` | \`"hOiSt"\` |
| \`alternateCaps("ab cd")\` | \`"aB Cd"\` |

Every character takes up a position, including spaces and digits, even though they have no capital form.`,
  functionName: "alternateCaps",
  starter: `function alternateCaps(text) {
  let result = "";
  // 1. Loop over every position in text.
  // 2. Even positions become lower case, odd positions upper case.
  return result;
}
`,
  visibleTests: [
    { args: ["hello"], expected: "hElLo" },
    { args: ["HOIST"], expected: "hOiSt" },
    { args: ["ab cd"], expected: "aB Cd" },
  ],
  hiddenTests: [
    { args: [""], expected: "", label: "an empty string" },
    { args: ["a"], expected: "a", label: "one small letter" },
    { args: ["Q"], expected: "q", label: "one capital letter" },
    { args: ["1a2b"], expected: "1A2B", label: "digits take a position too" },
    { args: ["zzzz"], expected: "zZzZ", label: "the same letter repeated" },
  ],
  solution: `function alternateCaps(text) {
  let result = "";
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    result = result + (i % 2 === 0 ? char.toLowerCase() : char.toUpperCase());
  }
  return result;
}
`,
  explanation: `\`i % 2\` is \`0\` for even positions and \`1\` for odd ones, so it tells you which case each character needs. The conditional operator picks \`toLowerCase()\` or \`toUpperCase()\`, and the result is added to the accumulator.

Both cases need a method call. Changing only the odd positions leaves capitals at even positions untouched, so \`"HOIST"\` would stay \`"HOIST"\`.`,
  alternative: {
    code: `function alternateCaps(text) {
  let result = "";
  let upper = false;
  for (let i = 0; i < text.length; i++) {
    if (upper) {
      result = result + text[i].toUpperCase();
    } else {
      result = result + text[i].toLowerCase();
    }
    upper = !upper;
  }
  return result;
}
`,
    note: "Keep a boolean that flips after every character instead of working it out from the position. The ! operator turns true into false and back, so the case swaps on every pass.",
  },
});
