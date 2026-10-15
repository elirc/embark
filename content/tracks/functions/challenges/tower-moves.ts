import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "tower-moves",
  track: "functions",
  title: "Move the tower",
  difficulty: "hard",
  access: "pro",
  concepts: ["functions", "recursion", "base-case", "call-stack", "strings"],
  statement: `A puzzle has three pegs and a tower of \`n\` discs on one of them, each disc smaller than the one below. Move the whole tower to another peg. The rules:

- move one disc at a time, always the top disc of a peg;
- never put a larger disc on top of a smaller one.

Finish the function \`hanoi(n, from, to, spare)\` so it returns the moves that carry \`n\` discs from peg \`from\` to peg \`to\`, using peg \`spare\` to help. Write each move as \`from>to\`, and separate the moves with single spaces.

| Call | Returns |
| --- | --- |
| \`hanoi(1, "A", "C", "B")\` | \`"A>C"\` |
| \`hanoi(2, "A", "C", "B")\` | \`"A>B A>C B>C"\` |
| \`hanoi(3, "A", "C", "B")\` | \`"A>C A>B C>B A>C B>A B>C A>C"\` |

The key idea: the largest disc can only move once every disc above it is out of the way, on the spare peg. Moving those \`n - 1\` discs is the same puzzle, only smaller, with the pegs playing different parts. With no discs there are no moves.`,
  functionName: "hanoi",
  starter: `function hanoi(n, from, to, spare) {
  // 1. Base case: no discs means no moves.
  // 2. Move the top n - 1 discs from "from" onto "spare".
  // 3. Move the largest disc from "from" to "to".
  // 4. Move the n - 1 discs from "spare" onto "to".
  // Join the moves with single spaces, with no space at either end.
  return \`\${from}>\${to}\`;
}
`,
  visibleTests: [
    { args: [1, "A", "C", "B"], expected: "A>C" },
    { args: [2, "A", "C", "B"], expected: "A>B A>C B>C" },
    { args: [3, "A", "C", "B"], expected: "A>C A>B C>B A>C B>A B>C A>C" },
  ],
  hiddenTests: [
    { args: [0, "A", "C", "B"], expected: "", label: "no discs" },
    { args: [1, "B", "A", "C"], expected: "B>A", label: "one disc between other pegs" },
    { args: [2, "L", "R", "M"], expected: "L>M L>R M>R", label: "other peg names" },
    {
      args: [3, "X", "Y", "Z"],
      expected: "X>Y X>Z Y>Z X>Y Z>X Z>Y X>Y",
      label: "three discs to a different peg",
    },
    {
      args: [4, "A", "C", "B"],
      expected: "A>B A>C B>C A>B C>A C>B A>B A>C B>C B>A C>A B>C A>B A>C B>C",
      label: "four discs take fifteen moves",
    },
  ],
  solution: `function hanoi(n, from, to, spare) {
  if (n === 0) {
    return "";
  }
  const before = hanoi(n - 1, from, spare, to);
  const after = hanoi(n - 1, spare, to, from);
  let moves = \`\${from}>\${to}\`;
  if (before !== "") {
    moves = \`\${before} \${moves}\`;
  }
  if (after !== "") {
    moves = \`\${moves} \${after}\`;
  }
  return moves;
}
`,
  explanation: `Trust the smaller call. To move \`n\` discs from \`from\` to \`to\`:

1. \`hanoi(n - 1, from, spare, to)\` moves the smaller discs out of the way. Look at the argument order: for this call, \`spare\` is the target and \`to\` is the helper.
2. One move, \`from>to\`, carries the largest disc across. Nothing is on top of it, and the target peg is empty.
3. \`hanoi(n - 1, spare, to, from)\` brings the smaller discs back on top of it.

Swapping the pegs in either recursive call is the usual mistake: the moves still look tidy, but they break the rules.

Joining the pieces needs care. For one disc, both recursive calls return \`""\`, so a plain \`before + " " + move + " " + after\` would leave spaces at the ends. Each \`if\` adds a space only next to moves that exist. Every extra disc doubles the work: \`n\` discs always take \`2 ** n - 1\` moves.`,
  alternative: {
    code: `function hanoi(n, from, to, spare, moves = "") {
  if (n === 0) {
    return moves;
  }
  const soFar = hanoi(n - 1, from, spare, to, moves);
  const withLargest = soFar === "" ? \`\${from}>\${to}\` : \`\${soFar} \${from}>\${to}\`;
  return hanoi(n - 1, spare, to, from, withLargest);
}
`,
    note: "Pass the moves made so far down through the calls instead of joining results on the way back up. The default parameter starts the list empty, so callers still pass four arguments, and each call only adds its own move to the end.",
  },
});
