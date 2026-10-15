import { defineChallenge } from "@/lib/content/define";

/** 2,000 repeatable "random" heights from 0 to 999 (a Park-Miller generator, no Math.random). */
function heights(count: number, seed: number): number[] {
  const values: number[] = [];
  let state = seed;
  for (let i = 0; i < count; i += 1) {
    state = (state * 48271) % 2147483647;
    values.push(state % 1000);
  }
  return values;
}

/** The expected answer for the generated test (smallest tail of each length, binary search). */
function longestRise(values: number[]): number {
  const tails: number[] = [];
  for (const value of values) {
    let low = 0;
    let high = tails.length;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      if (tails[middle]! < value) low = middle + 1;
      else high = middle;
    }
    tails[low] = value;
  }
  return tails.length;
}

const TRAIL = heights(2000, 4242);
const ASCENDING = Array.from({ length: 50 }, (_, i) => i * 3);

export default defineChallenge({
  id: "longest-rising-subsequence",
  track: "algorithms",
  title: "The longest climb",
  difficulty: "hard",
  access: "pro",
  concepts: ["dynamic-programming", "binary-search", "subsequences", "big-o"],
  statement: `A hiking app records the height of a trail at fixed points. A walker who may **skip** points wants the longest possible climb: a chain of points, kept in their original order, where every height is **strictly higher** than the one before. The points in the chain do not have to be next to each other.

Write \`longestRise(heights)\` that returns how many points the longest such chain has. (The chain is called a **subsequence**: some items of the list, in their original order.)

| Call | Returns | One longest chain |
| --- | --- | --- |
| \`longestRise([5, 2, 8, 6, 3, 6, 9, 7])\` | \`4\` | \`2, 3, 6, 9\` |
| \`longestRise([10, 9, 8])\` | \`1\` | any single point |
| \`longestRise([1, 2, 2, 3])\` | \`3\` | \`1, 2, 3\`: equal heights do not count as a climb |

An empty list gives \`0\`. Constraints: up to 2,000 heights, whole numbers. Trying every possible chain is out of the question (2,000 points have more possible chains than there are atoms in the universe); an O(n²) plan is fine, and O(n log n) is possible.`,
  functionName: "longestRise",
  starter: `function longestRise(heights) {
  if (heights.length === 0) {
    return 0;
  }
  let count = 1;
  let last = heights[0];
  for (const height of heights) {
    if (height > last) {
      count += 1;
      last = height;
    }
  }
  return count;
}
`,
  visibleTests: [
    { args: [[5, 2, 8, 6, 3, 6, 9, 7]], expected: 4 },
    { args: [[10, 9, 8]], expected: 1 },
    { args: [[1, 2, 2, 3]], expected: 3 },
  ],
  hiddenTests: [
    { args: [[]], expected: 0, label: "no heights" },
    { args: [[7]], expected: 1, label: "a single point" },
    { args: [[4, 4, 4, 4]], expected: 1, label: "a flat trail" },
    { args: [[9, 1, 8, 2, 7, 3, 6, 4, 5]], expected: 5, label: "a zigzag" },
    { args: [ASCENDING], expected: 50, label: "always climbing" },
    {
      args: [TRAIL],
      expected: longestRise(TRAIL),
      label: "2,000 points with heights from 0 to 999",
    },
  ],
  solution: `function longestRise(heights) {
  const tails = [];
  for (const height of heights) {
    let low = 0;
    let high = tails.length;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      if (tails[middle] < height) {
        low = middle + 1;
      } else {
        high = middle;
      }
    }
    tails[low] = height;
  }
  return tails.length;
}
`,
  explanation: `The starter was **greedy**: it always took the next higher point. In \`[5, 2, 8, 6, 3, 6, 9, 7]\` it starts at 5 and grabs 8, after which 6 and 3 are too low, so it finds only \`5, 8, 9\`. Starting low and climbing slowly (\`2, 3, 6, 9\`) does better. A good choice now can be a bad choice later, so greedy fails here.

The solution keeps one small array, \`tails\`. \`tails[k]\` is the **lowest** height at which any climb of \`k + 1\` points found so far can end. A low ending is the most useful, because more points can still follow it. For each new height:

- if it is higher than every tail, it extends the longest climb: it goes on the end;
- otherwise it replaces the first tail that is **not lower** than it, giving a climb of that length a lower ending.

\`tails\` is always sorted, so "the first tail not lower than \`height\`" is found with [binary search](/reference/binary-search), the same boundary search as in \`first-position\`. Using \`<\` (not \`<=\`) is what makes equal heights not count. The length of \`tails\` is the answer. (\`tails\` itself is not always a real chain; only its length is guaranteed.)

**Complexity:** n heights, each with a binary search over at most n tails: O(n log n) time and O(n) memory.`,
  alternative: {
    code: `function longestRise(heights) {
  const best = [];
  let longest = 0;
  for (let i = 0; i < heights.length; i += 1) {
    best[i] = 1;
    for (let j = 0; j < i; j += 1) {
      if (heights[j] < heights[i] && best[j] + 1 > best[i]) {
        best[i] = best[j] + 1;
      }
    }
    longest = Math.max(longest, best[i]);
  }
  return longest;
}
`,
    note: "Dynamic programming: best[i] is the longest climb that ends exactly at point i. It is 1 plus the best of every earlier, lower point. Each answer is built from smaller answers already stored, so nothing is worked out twice. Easier to explain, but O(n²) time: 4 million steps for 2,000 points, fine here and too slow for a million.",
  },
});
