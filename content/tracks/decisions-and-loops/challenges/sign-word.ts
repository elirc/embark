import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "sign-word",
  track: "decisions-and-loops",
  title: "Above, below or zero",
  difficulty: "easy",
  access: "pro",
  concepts: ["comparison-operators", "if-statements", "booleans"],
  statement: `Finish the function \`signWord(n)\` so it describes where a number sits compared with zero. It returns one of three words.

| Call | Returns |
| --- | --- |
| \`signWord(5)\` | \`"positive"\` |
| \`signWord(-3)\` | \`"negative"\` |
| \`signWord(0)\` | \`"zero"\` |

A number greater than zero is \`"positive"\`, a number less than zero is \`"negative"\`, and zero itself is \`"zero"\`. Decimals count too: \`signWord(0.5)\` is \`"positive"\`.`,
  functionName: "signWord",
  starter: `function signWord(n) {
  // Compare n with 0 and return "positive", "negative" or "zero".
  return "";
}
`,
  visibleTests: [
    { args: [5], expected: "positive" },
    { args: [-3], expected: "negative" },
    { args: [0], expected: "zero" },
  ],
  hiddenTests: [
    { args: [0.5], expected: "positive", label: "a small decimal above zero" },
    { args: [-0.25], expected: "negative", label: "a small decimal below zero" },
    { args: [1000000], expected: "positive", label: "a large number" },
    { args: [-99], expected: "negative", label: "a large negative number" },
  ],
  solution: `function signWord(n) {
  if (n > 0) {
    return "positive";
  } else if (n < 0) {
    return "negative";
  } else {
    return "zero";
  }
}
`,
  explanation: `There are three possible answers, so the function needs three paths. An \`if ... else if ... else\` chain tests its conditions from top to bottom and runs the first block whose condition is \`true\`.

- \`n > 0\` is \`true\` for every number above zero, including \`0.5\`.
- If that failed, \`n < 0\` catches every number below zero.
- If both failed, \`n\` is neither above nor below zero, so it must be zero. The \`else\` block needs no condition of its own.

Each block ends with \`return\`, which hands the word back and leaves the function at once.`,
  alternative: {
    code: `function signWord(n) {
  return n > 0 ? "positive" : n < 0 ? "negative" : "zero";
}
`,
    note: "Two conditional operators in a row read like the else-if chain: if n > 0 the answer is positive, otherwise if n < 0 it is negative, otherwise zero. It fits on one line, but with more than three answers the if chain is easier to read.",
  },
});
