import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "sum-of-evens",
  track: "arrays-and-objects",
  title: "Sum of the evens",
  difficulty: "easy",
  access: "pro",
  concepts: ["arrays", "for-of", "remainder", "accumulator"],
  statement: `Write \`sumEvens(numbers)\` so it returns the total of the **even** numbers in the array and ignores the odd ones. An empty array, or one with no even numbers, gives \`0\`.

| Call | Returns |
| --- | --- |
| \`sumEvens([1, 2, 3, 4])\` | \`6\` (2 + 4) |
| \`sumEvens([5, 7])\` | \`0\` |
| \`sumEvens([-2, 10, 3])\` | \`8\` (-2 + 10) |

A number is even when dividing it by 2 leaves nothing over: \`n % 2 === 0\`. The numbers can be negative.`,
  functionName: "sumEvens",
  starter: `function sumEvens(numbers) {
  let total = 0;
  for (const n of numbers) {
    // Add n to total, but only when n is even.
  }
  return total;
}
`,
  visibleTests: [
    { args: [[1, 2, 3, 4]], expected: 6 },
    { args: [[5, 7]], expected: 0 },
    { args: [[-2, 10, 3]], expected: 8 },
  ],
  hiddenTests: [
    { args: [[]], expected: 0, label: "an empty array" },
    { args: [[0, 1]], expected: 0, label: "zero is even but adds nothing" },
    { args: [[-3, -4, 5]], expected: -4, label: "a negative odd number is still odd" },
    { args: [[2, 2, 2]], expected: 6, label: "repeated numbers count every time" },
    { args: [[11, 13, 20, 100, 7]], expected: 120, label: "the evens are in the middle" },
  ],
  solution: `function sumEvens(numbers) {
  let total = 0;
  for (const n of numbers) {
    if (n % 2 === 0) {
      total = total + n;
    }
  }
  return total;
}
`,
  explanation: `\`for...of\` hands you each item of the array in turn, so you never touch an index. \`total\` is an **accumulator**: it starts at \`0\` and grows by each even number.

Test for "even" with \`n % 2 === 0\`, not "odd" with \`n % 2 === 1\`. The remainder keeps the sign of the number, so \`-3 % 2\` is \`-1\`, not \`1\`. A check written as \`n % 2 !== 1\` would call \`-3\` even and add it. The hidden test with \`-3\` catches exactly that.

Starting \`total\` at \`0\` also answers the empty array: the loop never runs and \`0\` comes back.`,
  alternative: {
    code: `function sumEvens(numbers) {
  return numbers
    .filter((n) => n % 2 === 0)
    .reduce((total, n) => total + n, 0);
}
`,
    note: "filter keeps the even numbers in a new array, then reduce adds them up. The 0 at the end of reduce is the starting total; without it, reduce on an empty array throws a TypeError.",
  },
});
