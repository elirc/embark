import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "last-character",
  track: "first-steps",
  title: "The last character",
  difficulty: "easy",
  access: "free",
  concepts: ["strings", "string-methods", "slicing"],
  statement: `Finish the function \`lastCharacter(text)\` so it returns the last character of \`text\`, as a string.

| Call | Returns |
| --- | --- |
| \`lastCharacter("apple")\` | \`"e"\` |
| \`lastCharacter("Hoist")\` | \`"t"\` |

If \`text\` is empty, there is no last character: return an empty string, \`""\`.`,
  functionName: "lastCharacter",
  starter:
    'function lastCharacter(text) {\n  // Return the final character of text.\n  return "";\n}\n',
  visibleTests: [
    { args: ["apple"], expected: "e" },
    { args: ["Hoist"], expected: "t" },
  ],
  hiddenTests: [
    { args: ["a"], expected: "a", label: "a single character" },
    { args: ["the end."], expected: ".", label: "punctuation counts" },
    { args: ["two words"], expected: "s", label: "a space in the middle" },
    { args: ["2026"], expected: "6", label: "digits are characters too" },
    { args: [""], expected: "", label: "an empty string" },
  ],
  solution: "function lastCharacter(text) {\n  return text.slice(-1);\n}\n",
  explanation: `\`slice\` usually counts positions from the start, but a **negative** start counts back from the end: \`-1\` is the last character, \`-2\` the one before it. \`text.slice(-1)\` therefore gives back a string holding just the last character.

\`slice\` never fails on a string that is too short. On an empty string it gives back \`""\`, which is exactly what the last test expects.`,
  alternative: {
    code: "function lastCharacter(text) {\n  return text.charAt(text.length - 1);\n}\n",
    note: "Positions start at 0, so the last one is length - 1. charAt(position) gives back the character there, or an empty string when the position does not exist.",
  },
});
