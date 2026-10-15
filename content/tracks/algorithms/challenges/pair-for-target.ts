import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "pair-for-target",
  track: "algorithms",
  title: "A pair that hits the target",
  difficulty: "easy",
  access: "pro",
  concepts: ["hash-maps", "map-collection", "lookup", "big-o"],
  statement: `You read a list of numbers from left to right, and you want to stop as soon as two **different** positions hold numbers that add up to \`target\`. Write \`pairForTarget(numbers, target)\` that returns those two positions (indices) as \`[i, j]\`, with \`i\` smaller than \`j\`.

"As soon as" decides which pair you report when several pairs work:

- Pick the pair whose **second** index \`j\` is smallest: that is the first moment, reading left to right, when a pair is complete.
- If several earlier numbers pair with that same \`j\`, pick the smallest \`i\`.
- If no pair adds up to \`target\`, return \`[]\`.

| Call | Returns | Why |
| --- | --- | --- |
| \`pairForTarget([4, 9, 2, 7, 5], 11)\` | \`[1, 2]\` | \`9 + 2\` is complete at index 2; \`4 + 7\` only at index 3 |
| \`pairForTarget([6, 1, 6], 12)\` | \`[0, 2]\` | the same value may appear twice |
| \`pairForTarget([3, 8], 20)\` | \`[]\` | no pair works |

A number cannot pair with itself: \`pairForTarget([5], 10)\` is \`[]\`.

Constraints: up to 10,000 numbers, whole numbers, possibly negative or zero. Aim for one pass over the list: for each number, ask "have I already seen the number that completes it?". A [Map](/reference/map-collection) answers that question in one step.`,
  functionName: "pairForTarget",
  starter: `function pairForTarget(numbers, target) {
  for (let i = 0; i < numbers.length; i += 1) {
    for (let j = i + 1; j < numbers.length; j += 1) {
      if (numbers[i] + numbers[j] === target) {
        return [i, j];
      }
    }
  }
  return [];
}
`,
  visibleTests: [
    { args: [[4, 9, 2, 7, 5], 11], expected: [1, 2] },
    { args: [[6, 1, 6], 12], expected: [0, 2] },
    { args: [[3, 8], 20], expected: [] },
  ],
  hiddenTests: [
    { args: [[], 5], expected: [], label: "an empty list" },
    { args: [[5], 10], expected: [], label: "a number cannot pair with itself" },
    { args: [[2, 2, 2], 4], expected: [0, 1], label: "the same value three times" },
    { args: [[-3, 10, 7, 0], 7], expected: [0, 1], label: "negative numbers and zero" },
    {
      args: [[7, 2, 7, 4, 3], 11],
      expected: [0, 3],
      label: "two earlier matches: the first one wins",
    },
  ],
  solution: `function pairForTarget(numbers, target) {
  const firstIndexOf = new Map();
  for (let j = 0; j < numbers.length; j += 1) {
    const needed = target - numbers[j];
    if (firstIndexOf.has(needed)) {
      return [firstIndexOf.get(needed), j];
    }
    if (!firstIndexOf.has(numbers[j])) {
      firstIndexOf.set(numbers[j], j);
    }
  }
  return [];
}
`,
  explanation: `The starter checks every pair with two nested loops. It finds **a** pair, but the outer loop fixes \`i\` first, so it reports the pair with the smallest \`i\` (\`[0, 3]\` for \`4 + 7\`) instead of the one that is complete first (\`[1, 2]\`). It is also slow: for n numbers it tries about n × n / 2 pairs, which is O(n²). For 10,000 numbers that is fifty million additions, and every time the list doubles the work goes up four times.

The solution walks the list once. At position \`j\` it works out the number it **needs**, \`target - numbers[j]\`, and asks a Map whether that number was seen earlier. A Map is a [hash map](/reference/hash-map): a lookup takes the same short time however many entries it holds, so the whole walk is O(n).

Two details make the order rule come out right:

- The lookup happens **before** \`numbers[j]\` is stored, so a number never pairs with itself, and the first \`j\` that completes a pair returns straight away.
- The Map keeps the **first** index of each value (\`if (!firstIndexOf.has(...))\`), so the smallest \`i\` wins when a value repeats.

**Complexity:** O(n) time, and O(n) extra memory for the Map. Trading memory for time like this is the most common move in this track.`,
  alternative: {
    code: `function pairForTarget(numbers, target) {
  for (let j = 1; j < numbers.length; j += 1) {
    for (let i = 0; i < j; i += 1) {
      if (numbers[i] + numbers[j] === target) {
        return [i, j];
      }
    }
  }
  return [];
}
`,
    note: "Swapping the loops (j outside, i inside) fixes the order rule with no extra memory: the first j that has any partner wins, and the inner loop finds its smallest i. It is still O(n²) time and O(1) memory, fine for the sizes here, but it slows down four times whenever the list doubles.",
  },
});
