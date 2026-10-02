import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "shout",
  track: "first-steps",
  title: "Shout it",
  difficulty: "easy",
  access: "free",
  concepts: ["strings", "string-methods", "return-values"],
  statement: `Finish the function \`shout(words)\` so it returns the same words in capital letters, followed by an exclamation mark.

| Call | Returns |
| --- | --- |
| \`shout("hello")\` | \`"HELLO!"\` |
| \`shout("Run")\` | \`"RUN!"\` |
| \`shout("time for lunch")\` | \`"TIME FOR LUNCH!"\` |

Spaces, digits and punctuation stay as they are. Only letters change.`,
  functionName: "shout",
  starter:
    'function shout(words) {\n  // Turn the words into capitals, then add "!" to the end.\n  return words;\n}\n',
  visibleTests: [
    { args: ["hello"], expected: "HELLO!" },
    { args: ["Run"], expected: "RUN!" },
    { args: ["time for lunch"], expected: "TIME FOR LUNCH!" },
  ],
  hiddenTests: [
    { args: ["ALREADY LOUD"], expected: "ALREADY LOUD!", label: "capitals stay capitals" },
    { args: ["room 101"], expected: "ROOM 101!", label: "digits stay as they are" },
    { args: ["wait."], expected: "WAIT.!", label: "punctuation is kept" },
    { args: [""], expected: "!", label: "no words at all" },
  ],
  solution: 'function shout(words) {\n  return words.toUpperCase() + "!";\n}\n',
  explanation: `\`toUpperCase()\` is a string method: it gives back a copy of the string with every letter in capitals. Characters that are not letters are copied unchanged, which is why \`"room 101"\` becomes \`"ROOM 101"\`.

The method does not change \`words\` itself. It returns a new string, and \`+ "!"\` joins the exclamation mark onto the end of that new string before \`return\` hands it back.`,
  alternative: {
    code: "function shout(words) {\n  return `${words.toUpperCase()}!`;\n}\n",
    note: "A template literal can hold the method call inside ${...}, with the exclamation mark written straight after it.",
  },
});
