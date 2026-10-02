import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "capitalize-word",
  track: "first-steps",
  title: "Capitalise a word",
  difficulty: "medium",
  access: "free",
  concepts: ["strings", "string-methods", "slicing"],
  statement: `Finish the function \`capitalize(word)\` so it returns the word with its first letter in capitals and every other letter in lower case.

| Call | Returns |
| --- | --- |
| \`capitalize("world")\` | \`"World"\` |
| \`capitalize("hELLO")\` | \`"Hello"\` |

The word may arrive in any mix of capitals. An empty string should come back as an empty string.`,
  functionName: "capitalize",
  starter:
    "function capitalize(word) {\n  // Capitalise the first character and lower-case the rest.\n  return word;\n}\n",
  visibleTests: [
    { args: ["world"], expected: "World" },
    { args: ["hELLO"], expected: "Hello" },
  ],
  hiddenTests: [
    { args: ["JAVASCRIPT"], expected: "Javascript", label: "all capitals" },
    { args: ["a"], expected: "A", label: "a single letter" },
    { args: ["Ready"], expected: "Ready", label: "already tidy" },
    { args: ["x-RAY"], expected: "X-ray", label: "a hyphen in the word" },
    { args: [""], expected: "", label: "an empty string" },
  ],
  solution:
    "function capitalize(word) {\n  const first = word.slice(0, 1).toUpperCase();\n  const rest = word.slice(1).toLowerCase();\n  return first + rest;\n}\n",
  explanation: `Split the word into two pieces and treat each one differently. \`word.slice(0, 1)\` is the first character and \`word.slice(1)\` is everything after it. The first piece goes through \`toUpperCase()\`, the rest through \`toLowerCase()\`, and \`+\` joins them again.

\`slice\` is safe on an empty string: both pieces are \`""\`, so the function returns \`""\` without any special handling.`,
  alternative: {
    code: "function capitalize(word) {\n  const lower = word.toLowerCase();\n  return lower.charAt(0).toUpperCase() + lower.slice(1);\n}\n",
    note: "Lower-casing the whole word first means only one character needs changing afterwards. charAt(0) reads the first character, like slice(0, 1).",
  },
});
