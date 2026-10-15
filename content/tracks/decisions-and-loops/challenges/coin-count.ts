import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "coin-count",
  track: "decisions-and-loops",
  title: "Fewest coins",
  difficulty: "medium",
  access: "pro",
  concepts: ["while-loops", "if-statements", "counters", "comparison-operators"],
  statement: `A machine gives change using coins worth 50, 20, 10, 5, 2 and 1 cents. It always uses as few coins as possible, which for these coins means: take the biggest coin that still fits, again and again.

Finish the function \`coinCount(cents)\` so it returns how many coins the machine gives for that amount.

| Call | Returns |
| --- | --- |
| \`coinCount(37)\` | \`4\` |
| \`coinCount(100)\` | \`2\` |
| \`coinCount(3)\` | \`2\` |

For 37 cents the machine gives 20, 10, 5 and 2: four coins. \`cents\` is a whole number, 0 or more.`,
  functionName: "coinCount",
  starter: `function coinCount(cents) {
  let left = cents;
  let coins = 0;
  // 1. While there is change still to give, pick the biggest coin that fits.
  // 2. Take its value off what is left, and count the coin.
  return coins;
}
`,
  visibleTests: [
    { args: [37], expected: 4 },
    { args: [100], expected: 2 },
    { args: [3], expected: 2 },
  ],
  hiddenTests: [
    { args: [0], expected: 0, label: "no change at all" },
    { args: [1], expected: 1, label: "one cent" },
    { args: [4], expected: 2, label: "two of the same coin" },
    { args: [88], expected: 6, label: "one of every coin" },
    { args: [99], expected: 6, label: "two twenties and two twos" },
    { args: [250], expected: 5, label: "only the largest coin" },
  ],
  solution: `function coinCount(cents) {
  let left = cents;
  let coins = 0;
  while (left > 0) {
    if (left >= 50) {
      left = left - 50;
    } else if (left >= 20) {
      left = left - 20;
    } else if (left >= 10) {
      left = left - 10;
    } else if (left >= 5) {
      left = left - 5;
    } else if (left >= 2) {
      left = left - 2;
    } else {
      left = left - 1;
    }
    coins++;
  }
  return coins;
}
`,
  explanation: `Each pass of the loop gives one coin. The \`else if\` chain runs from the biggest coin down, so the first test that passes picks the largest coin that fits, and only that one.

The order of the chain is what matters. Checking \`left >= 1\` first would give one-cent coins every time. When \`left\` reaches 0 the loop stops, which also makes 0 cents give 0 coins.`,
  alternative: {
    code: `function coinCount(cents) {
  let left = cents;
  let coins = 0;
  coins = coins + Math.floor(left / 50);
  left = left % 50;
  coins = coins + Math.floor(left / 20);
  left = left % 20;
  coins = coins + Math.floor(left / 10);
  left = left % 10;
  coins = coins + Math.floor(left / 5);
  left = left % 5;
  coins = coins + Math.floor(left / 2);
  left = left % 2;
  return coins + left;
}
`,
    note: "No loop: for each coin, Math.floor counts how many fit at once and % keeps what is left over. Whatever remains at the end is made of one-cent coins. It does far fewer steps for large amounts.",
  },
});
