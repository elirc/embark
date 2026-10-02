import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "initials",
  track: "first-steps",
  title: "Initials from a name",
  difficulty: "hard",
  access: "free",
  concepts: ["strings", "string-methods", "indexes", "slicing"],
  statement: `Finish the function \`initials(fullName)\` so it returns the initials of a two-word name: the first letter of each word in capitals, each followed by a full stop.

| Call | Returns |
| --- | --- |
| \`initials("mira chen")\` | \`"M.C."\` |
| \`initials("Tomas Okafor")\` | \`"T.O."\` |

The name is always two words separated by exactly one space, with no spaces at the ends. The words can be any length and in any mix of capitals.

The second word starts just after the space. \`indexOf\` can tell you where the space is.`,
  functionName: "initials",
  starter:
    'function initials(fullName) {\n  // Find the space, take the first letter of each word,\n  // and build text such as "M.C.".\n  return "";\n}\n',
  visibleTests: [
    { args: ["mira chen"], expected: "M.C." },
    { args: ["Tomas Okafor"], expected: "T.O." },
  ],
  hiddenTests: [
    { args: ["jo park"], expected: "J.P.", label: "short words" },
    { args: ["x y"], expected: "X.Y.", label: "one-letter words" },
    { args: ["ANNA LUND"], expected: "A.L.", label: "already in capitals" },
    { args: ["leila de-souza"], expected: "L.D.", label: "a hyphen in the second word" },
    { args: ["Bartholomew wright"], expected: "B.W.", label: "a long first word" },
  ],
  solution:
    'function initials(fullName) {\n  const space = fullName.indexOf(" ");\n  const first = fullName.slice(0, 1).toUpperCase();\n  const second = fullName.slice(space + 1, space + 2).toUpperCase();\n  return `${first}.${second}.`;\n}\n',
  explanation: `The first initial is easy: it is always at position \`0\`, so \`slice(0, 1)\` cuts it out.

The second initial moves around, because the first word can be any length. \`fullName.indexOf(" ")\` finds the space; the second word starts one position after it. \`slice(space + 1, space + 2)\` cuts out exactly that one character.

Each initial goes through \`toUpperCase()\`, and a template literal adds the full stops.`,
  alternative: {
    code: 'function initials(fullName) {\n  const space = fullName.indexOf(" ");\n  const letters = fullName.charAt(0) + "." + fullName.charAt(space + 1) + ".";\n  return letters.toUpperCase();\n}\n',
    note: "charAt(position) reads one character, like a one-character slice. Building the whole result first and calling toUpperCase() once at the end saves calling it on each letter; the full stops are not letters, so they are unchanged.",
  },
});
