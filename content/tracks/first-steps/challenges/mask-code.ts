import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "mask-code",
  track: "first-steps",
  title: "Hide all but four",
  difficulty: "medium",
  access: "free",
  concepts: ["strings", "string-methods", "slicing", "string-length"],
  statement: `When a screen shows a membership code, it often hides most of it. Finish the function \`maskCode(code)\` so it returns the code with every character replaced by \`*\` except the last four.

| Call | Returns |
| --- | --- |
| \`maskCode("12345678")\` | \`"****5678"\` |
| \`maskCode("AB-7731-XY")\` | \`"******1-XY"\` |

The returned text is always as long as the code. Every code has at least four characters.

Two string methods may help: \`"*".repeat(3)\` gives \`"***"\`, and \`"42".padStart(5, "*")\` gives \`"***42"\`.`,
  functionName: "maskCode",
  starter:
    "function maskCode(code) {\n  // Keep the last four characters and hide the rest with *.\n  return code;\n}\n",
  visibleTests: [
    { args: ["12345678"], expected: "****5678" },
    { args: ["AB-7731-XY"], expected: "******1-XY" },
  ],
  hiddenTests: [
    { args: ["1234"], expected: "1234", label: "exactly four characters" },
    { args: ["98765"], expected: "*8765", label: "one character to hide" },
    { args: ["secret code"], expected: "*******code", label: "a space is hidden too" },
    { args: ["0000111122223333"], expected: "************3333", label: "a long code" },
  ],
  solution:
    'function maskCode(code) {\n  const hidden = "*".repeat(code.length - 4);\n  return hidden + code.slice(-4);\n}\n',
  explanation: `The answer has two parts. The visible part is the last four characters, which \`code.slice(-4)\` gives you: a negative start counts back from the end.

The hidden part is one \`*\` for every other character. There are \`code.length - 4\` of those, and \`"*".repeat(n)\` builds a string of \`n\` stars. When the code is exactly four characters long, \`repeat(0)\` gives an empty string, so nothing is hidden.`,
  alternative: {
    code: 'function maskCode(code) {\n  return code.slice(-4).padStart(code.length, "*");\n}\n',
    note: "padStart(length, fill) adds the fill character to the front until the string is that long. Starting from the last four characters and padding back to the full length gives the same result in one line.",
  },
});
