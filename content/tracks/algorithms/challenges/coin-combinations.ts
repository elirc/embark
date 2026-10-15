import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "coin-combinations",
  track: "algorithms",
  title: "Exact change from a coin jar",
  difficulty: "hard",
  access: "pro",
  concepts: ["backtracking", "recursion", "sorting", "compare-functions", "duplicates"],
  statement: `A coin jar holds some coins, written as their values. Some values repeat, and each coin in the jar can be used **at most once**. Write \`coinCombos(coins, target)\` that returns every different way to pick coins that add up to exactly \`target\`.

- Each combination is an array of coin values sorted from smallest to largest.
- Two combinations with the same values are the **same** combination, even if they use different coins from the jar. List it once.
- Sort the list of combinations by comparing them coin by coin, like words in a dictionary but with numbers: first by the first coin, then by the second, and so on.
- If no combination works, return \`[]\`.

| Call | Returns |
| --- | --- |
| \`coinCombos([5, 1, 2, 2, 3], 5)\` | \`[[1, 2, 2], [2, 3], [5]]\` |
| \`coinCombos([10, 20], 15)\` | \`[]\` |
| \`coinCombos([2, 2, 2], 4)\` | \`[[2, 2]]\` |

In the first example, \`2 + 3\` can be made with either \`2\` from the jar, but it is listed once.

Constraints: up to 24 coins, every value a whole number from 1 to 100, and \`target\` from 1 to 500.`,
  functionName: "coinCombos",
  starter: `function coinCombos(coins, target) {
  const found = [];
  const total = 2 ** coins.length;
  for (let mask = 0; mask < total; mask += 1) {
    const picked = [];
    for (let i = 0; i < coins.length; i += 1) {
      if (mask & (2 ** i)) {
        picked.push(coins[i]);
      }
    }
    const sum = picked.reduce((a, b) => a + b, 0);
    if (sum === target) {
      found.push(picked.sort((a, b) => a - b));
    }
  }
  return found;
}
`,
  visibleTests: [
    {
      args: [[5, 1, 2, 2, 3], 5],
      expected: [[1, 2, 2], [2, 3], [5]],
    },
    { args: [[10, 20], 15], expected: [] },
    { args: [[2, 2, 2], 4], expected: [[2, 2]] },
  ],
  hiddenTests: [
    { args: [[4], 4], expected: [[4]], label: "one coin that is exactly right" },
    { args: [[1, 1, 1, 1, 1], 3], expected: [[1, 1, 1]], label: "many equal coins" },
    {
      args: [[7, 3, 2, 5, 1, 4], 10],
      expected: [
        [1, 2, 3, 4],
        [1, 2, 7],
        [1, 4, 5],
        [2, 3, 5],
        [3, 7],
      ],
      label: "six different coins",
    },
    {
      args: [[20, 10, 50, 5, 15, 30], 50],
      expected: [[5, 10, 15, 20], [5, 15, 30], [20, 30], [50]],
      label: "coins with one and two digits",
    },
    {
      args: [[1, 1, 2, 5, 6, 7, 10], 8],
      expected: [
        [1, 1, 6],
        [1, 2, 5],
        [1, 7],
        [2, 6],
      ],
      label: "repeats and a coin bigger than the target",
    },
    {
      args: [[3, 9, 1, 7, 2, 8, 2, 6, 4, 5, 3, 1, 9, 7, 4, 6, 8, 5, 2, 1, 10, 10, 6, 3], 6],
      expected: [
        [1, 1, 1, 3],
        [1, 1, 2, 2],
        [1, 1, 4],
        [1, 2, 3],
        [1, 5],
        [2, 2, 2],
        [2, 4],
        [3, 3],
        [6],
      ],
      label: "a full jar of 24 coins",
    },
  ],
  solution: `function coinCombos(coins, target) {
  const sorted = [...coins].sort((a, b) => a - b);
  const found = [];
  const picked = [];

  function choose(from, left) {
    if (left === 0) {
      found.push([...picked]);
      return;
    }
    for (let i = from; i < sorted.length; i += 1) {
      if (sorted[i] > left) {
        break;
      }
      if (i > from && sorted[i] === sorted[i - 1]) {
        continue;
      }
      picked.push(sorted[i]);
      choose(i + 1, left - sorted[i]);
      picked.pop();
    }
  }

  choose(0, target);
  return found;
}
`,
  explanation: `This is [backtracking](/reference/backtracking): build a combination one choice at a time, go deeper while it can still work, and undo the last choice (\`picked.pop()\`) to try the next one. The recursive function \`choose(from, left)\` means "pick more coins, only from position \`from\` onwards, adding up to \`left\`".

Sorting the coins first (with a compare function, so \`10\` comes after \`5\`) pays off three times:

- **[Pruning](/reference/pruning).** Once a coin is bigger than what is \`left\`, every later coin is too, so \`break\` skips the rest of the loop and the whole branch behind it.
- **No duplicates.** Equal coins sit next to each other. At one level of the search, picking the second \`2\` gives exactly the same combinations as picking the first, so \`i > from && sorted[i] === sorted[i - 1]\` skips it. Deeper levels may still use both \`2\`s (\`[1, 2, 2]\`), because there \`i === from\`.
- **Order for free.** Coins are tried smallest first and each combination is built in rising order, so combinations come out already sorted the way the statement asks.

The starter tried all 2ⁿ subsets with a bit mask. It found every combination, but each \`[2, 3]\` once per pair of coins that makes it, and in mask order rather than sorted. For 24 coins that is 16 million subsets of 24 steps each, which is slow and does not even need doing.

**Complexity:** in the worst case backtracking still explores O(2ⁿ) partial combinations, but pruning and duplicate skipping cut most branches, so it is far faster in practice. Memory is O(n) for the current path and the recursion, plus the output.`,
  alternative: {
    code: `function coinCombos(coins, target) {
  const counts = new Map();
  for (const coin of coins) {
    counts.set(coin, (counts.get(coin) ?? 0) + 1);
  }
  const values = [...counts.keys()].sort((a, b) => a - b);
  const found = [];

  function choose(index, left, picked) {
    if (left === 0) {
      found.push(picked);
      return;
    }
    if (index === values.length || values[index] > left) {
      return;
    }
    const value = values[index];
    const most = Math.min(counts.get(value), Math.floor(left / value));
    for (let take = most; take >= 0; take -= 1) {
      const more = Array(take).fill(value);
      choose(index + 1, left - take * value, [...picked, ...more]);
    }
  }

  choose(0, target, []);
  return found;
}
`,
    note: "Count each value first, then decide per different value how many copies to take, from the most possible down to none. Duplicates cannot happen, because each value is decided once. Taking more small coins first makes the results come out in dictionary order. Uses a frequency map instead of a skip rule.",
  },
});
