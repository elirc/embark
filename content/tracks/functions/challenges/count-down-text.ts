import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "count-down-text",
  track: "functions",
  title: "Count down",
  difficulty: "easy",
  access: "pro",
  concepts: ["functions", "loops", "strings", "recursion"],
  statement: `Finish the function \`countDown(from)\` so it returns a countdown as one piece of text: every whole number from \`from\` down to \`1\`, each followed by a comma and a space, and then \`go!\`.

| Call | Returns |
| --- | --- |
| \`countDown(3)\` | \`"3, 2, 1, go!"\` |
| \`countDown(1)\` | \`"1, go!"\` |
| \`countDown(0)\` | \`"go!"\` |

\`from\` is always a whole number, 0 or more. Return the text; do not print it.`,
  functionName: "countDown",
  starter: `function countDown(from) {
  // Build the text from \`from\` down to 1, then add "go!".
  return "go!";
}
`,
  visibleTests: [
    { args: [3], expected: "3, 2, 1, go!" },
    { args: [1], expected: "1, go!" },
    { args: [0], expected: "go!" },
  ],
  hiddenTests: [
    { args: [2], expected: "2, 1, go!", label: "from two" },
    { args: [5], expected: "5, 4, 3, 2, 1, go!", label: "from five" },
    {
      args: [10],
      expected: "10, 9, 8, 7, 6, 5, 4, 3, 2, 1, go!",
      label: "a two-digit start",
    },
  ],
  solution: `function countDown(from) {
  let text = "";
  for (let n = from; n > 0; n--) {
    text = text + n + ", ";
  }
  return text + "go!";
}
`,
  explanation: `The loop counts \`n\` down from \`from\`, stopping before \`0\`. Each pass adds the number and \`", "\` to the end of \`text\`, so after \`countDown(3)\`'s loop \`text\` is \`"3, 2, 1, "\`. Adding \`"go!"\` finishes the line.

When \`from\` is \`0\`, the condition \`n > 0\` is false straight away, the loop body never runs, and only \`"go!"\` comes back. No special case is needed.

Joining a number to a string with \`+\` turns the number into text, as you saw in track 1.`,
  alternative: {
    code: `function countDown(from) {
  if (from === 0) {
    return "go!";
  }
  return \`\${from}, \${countDown(from - 1)}\`;
}
`,
    note: 'A recursive version: a countdown from 3 is "3, " followed by the countdown from 2. The base case, a countdown from 0, is just "go!", and every call moves one step closer to it.',
  },
});
