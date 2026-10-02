import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "nesting-depth",
  track: "functions",
  title: "How deep do the brackets go?",
  difficulty: "hard",
  access: "pro",
  concepts: ["functions", "loops", "conditionals", "strings"],
  statement: `Write \`deepestNesting(text)\` so it returns how deeply the round brackets in \`text\` are nested: \`1\` for a pair of brackets, \`2\` for a pair inside a pair, and so on. Text with no brackets has a depth of \`0\`. Other characters do not matter.

If the brackets do not match, return \`-1\`. They do not match when a \`)\` comes with no open \`(\` before it to close, or when a \`(\` is never closed.

| Call | Returns |
| --- | --- |
| \`deepestNesting("(a(b)c)")\` | \`2\` |
| \`deepestNesting("no brackets here")\` | \`0\` |
| \`deepestNesting("(()")\` | \`-1\` (one bracket is never closed) |

Walk through the text one character at a time and keep track of how deep you are right now, and of the deepest you have been.`,
  functionName: "deepestNesting",
  starter: `function deepestNesting(text) {
  let depth = 0;
  let deepest = 0;
  // Walk through text one character at a time.
  // "(" goes one level deeper; ")" comes back up one level.
  // Return -1 if a ")" has nothing to close, or if a "(" is never closed.
  return deepest;
}
`,
  visibleTests: [
    { args: ["(a(b)c)"], expected: 2 },
    { args: ["no brackets here"], expected: 0 },
    { args: ["(()"], expected: -1 },
  ],
  hiddenTests: [
    { args: [""], expected: 0, label: "empty text" },
    { args: [")("], expected: -1, label: "closing before opening" },
    { args: ["()()()"], expected: 1, label: "pairs side by side" },
    { args: ["(a)(b(c(d)))"], expected: 3, label: "the deepest part comes last" },
    { args: ["f(x) = (2 * (x + 1))"], expected: 2, label: "a formula" },
    {
      args: ["())(()"],
      expected: -1,
      label: "as many openings as closings, in the wrong order",
    },
  ],
  solution: `function deepestNesting(text) {
  let depth = 0;
  let deepest = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "(") {
      depth++;
      if (depth > deepest) {
        deepest = depth;
      }
    } else if (text[i] === ")") {
      depth--;
      if (depth < 0) {
        return -1;
      }
    }
  }
  if (depth !== 0) {
    return -1;
  }
  return deepest;
}
`,
  explanation: `Two counters do all the work. \`depth\` is how many brackets are open right now: \`(\` adds one and \`)\` takes one away. \`deepest\` remembers the largest \`depth\` seen so far, updated right after each \`(\`.

The two ways to fail are checked at different times:

- **During the walk:** if \`depth\` drops below \`0\`, a \`)\` just closed a bracket that was never opened. \`return -1\` stops the function at once; there is no need to read the rest. This catches \`")("\` and \`"())(()"\`, where simply counting openings and closings would wrongly say they match.
- **After the walk:** if \`depth\` is not \`0\`, some \`(\` was never closed.

Returning from inside a loop is a clean way to stop early: \`return\` ends the whole function, not just the loop.`,
  alternative: {
    code: `function deepestNesting(text, i = 0, depth = 0, deepest = 0) {
  if (depth < 0) {
    return -1;
  }
  if (i === text.length) {
    return depth === 0 ? deepest : -1;
  }
  if (text[i] === "(") {
    return deepestNesting(text, i + 1, depth + 1, Math.max(deepest, depth + 1));
  }
  if (text[i] === ")") {
    return deepestNesting(text, i + 1, depth - 1, deepest);
  }
  return deepestNesting(text, i + 1, depth, deepest);
}
`,
    note: "A recursive version that carries its position and both counters as default parameters, like the fast Fibonacci challenge. Each call handles one character. It makes one call per character, so a very long text would use a deep call stack; the loop has no such limit.",
  },
});
