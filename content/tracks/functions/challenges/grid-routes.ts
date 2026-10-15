import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "grid-routes",
  track: "functions",
  title: "Routes across a grid",
  difficulty: "medium",
  access: "pro",
  concepts: ["functions", "recursion", "base-case", "call-stack"],
  statement: `A delivery robot drives on a grid of streets. It has to go \`right\` blocks east and \`down\` blocks south, and it only ever moves east or south, one block at a time.

Finish the function \`routes(right, down)\` so it returns how many different routes the robot can take.

| Call | Returns |
| --- | --- |
| \`routes(1, 1)\` | \`2\` |
| \`routes(2, 2)\` | \`6\` |
| \`routes(3, 0)\` | \`1\` |

Both numbers are whole numbers, 0 or more. Think about the robot's **first** move: it is either east or south, and each choice leaves a smaller grid to cross.`,
  functionName: "routes",
  starter: `function routes(right, down) {
  // 1. Base case: when one direction has no blocks left, there is only one route.
  // 2. Otherwise, count the routes that start by going east...
  // 3. ...add the routes that start by going south, and return the total.
  return 0;
}
`,
  visibleTests: [
    { args: [1, 1], expected: 2 },
    { args: [2, 2], expected: 6 },
    { args: [3, 0], expected: 1 },
  ],
  hiddenTests: [
    { args: [0, 0], expected: 1, label: "already there: one route that does nothing" },
    { args: [0, 5], expected: 1, label: "only south" },
    { args: [2, 1], expected: 3, label: "a grid that is wider than it is tall" },
    { args: [3, 3], expected: 20, label: "three by three" },
    { args: [4, 2], expected: 15, label: "four by two" },
    { args: [6, 6], expected: 924, label: "six by six" },
  ],
  solution: `function routes(right, down) {
  if (right === 0 || down === 0) {
    return 1;
  }
  return routes(right - 1, down) + routes(right, down - 1);
}
`,
  explanation: `Every route starts with one move. Going east first leaves a grid one block narrower, \`routes(right - 1, down)\`. Going south first leaves one block shorter, \`routes(right, down - 1)\`. No route can start both ways, so the answer is the sum of the two.

The **base case** is a straight line: with no blocks left in one direction, there is exactly one way to go. Checking only for \`right === 0 && down === 0\` is not enough. \`routes(3, 0)\` would then call \`routes(3, -1)\`, and the numbers would keep falling past zero until the call stack runs out.`,
  alternative: {
    code: `function routes(right, down) {
  let count = 1;
  for (let i = 1; i <= right; i++) {
    count = (count * (down + i)) / i;
  }
  return count;
}
`,
    note: "Every route is right + down moves, of which exactly right go east, so counting routes means counting ways to choose which moves those are. This loop works that number out directly, and stays fast for grids where the recursive version would make millions of calls.",
  },
});
