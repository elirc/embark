import { defineChallenge } from "@/lib/content/define";

/** 150,000 sorted whole numbers from -75,000 upwards. */
function bigSorted(): number[] {
  const list: number[] = [];
  for (let i = -75_000; i < 75_000; i += 1) {
    list.push(i);
  }
  return list;
}

const BIG = bigSorted();

/** The same fingerprint the driver computes for a big result. */
function fingerprint(list: number[]) {
  let checksum = 0;
  for (const n of list) checksum = (checksum * 31 + n) % 1_000_003;
  return { length: list.length, first: list[0], last: list[list.length - 1], checksum };
}

const DRIVER = `// The tests call squareReport. Leave everything below as it is.
// spec is a sorted list, or { from, to }: the whole numbers from \`from\` up to
// (not including) \`to\`, built here. For that big list the report shows a short
// fingerprint of your result (length, first, last and a checksum).
function fingerprint(list) {
  let checksum = 0;
  for (const n of list) {
    checksum = (checksum * 31 + n) % 1000003;
  }
  return { length: list.length, first: list[0], last: list[list.length - 1], checksum };
}

function squareReport(spec) {
  if (Array.isArray(spec)) {
    return sortedSquares(spec);
  }
  const numbers = [];
  for (let n = spec.from; n < spec.to; n++) {
    numbers.push(n);
  }
  return fingerprint(sortedSquares(numbers));
}
`;

export default defineChallenge({
  id: "sorted-squares",
  track: "algorithms",
  title: "Square a sorted list",
  difficulty: "easy",
  access: "pro",
  concepts: ["two-pointers", "array", "time-complexity", "array-sort"],
  statement: `Write \`sortedSquares(numbers)\` that takes whole numbers sorted from smallest to largest, possibly negative, and returns a **new** array of their squares, also sorted from smallest to largest.

| Call | Returns |
| --- | --- |
| \`squareReport([-4, -1, 0, 3, 10])\` | \`[0, 1, 9, 16, 100]\` |
| \`squareReport([-7, -3, 2, 3, 11])\` | \`[4, 9, 9, 49, 121]\` |
| \`squareReport([1, 2, 3])\` | \`[1, 4, 9]\` |

The starter includes \`squareReport(spec)\`, which passes a list to your function, or builds a big one for the largest test. The tests call \`squareReport\`. Leave it as it is.

Squaring breaks the order because negative numbers have big squares. But the input is already sorted, so the largest square is always at **one of the two ends**. Use that to build the answer in **O(n)** time, without sorting.

Constraints: up to 150,000 numbers, each from -100,000 to 100,000. A slow sort that compares every pair, O(n²), is too slow for the largest hidden test.`,
  functionName: "squareReport",
  starter: `function sortedSquares(numbers) {
  // 1. Make a result array of the same length.
  // 2. Keep a pointer at each end of numbers, and fill the result from the back.
  // 3. Each step, compare the squares at the two ends: the bigger one goes in
  //    the current back slot, and that end's pointer moves inwards.
  // This forgets that negative numbers have big squares.
  return numbers.map((n) => n * n);
}

${DRIVER}`,
  visibleTests: [
    { args: [[-4, -1, 0, 3, 10]], expected: [0, 1, 9, 16, 100] },
    { args: [[-7, -3, 2, 3, 11]], expected: [4, 9, 9, 49, 121] },
    { args: [[1, 2, 3]], expected: [1, 4, 9] },
  ],
  hiddenTests: [
    { args: [[]], expected: [], label: "an empty list" },
    { args: [[-5]], expected: [25], label: "one negative number" },
    { args: [[-3, -2, -1]], expected: [1, 4, 9], label: "only negative numbers" },
    { args: [[-2, -2, 2, 2]], expected: [4, 4, 4, 4], label: "equal squares from both ends" },
    { args: [[-100000, 0, 100000]], expected: [0, 10000000000, 10000000000], label: "the largest allowed numbers" },
    { args: [{ from: -75_000, to: 75_000 }], expected: fingerprint(BIG.map((n) => n * n).sort((a, b) => a - b)), label: "150,000 numbers" },
  ],
  solution: `function sortedSquares(numbers) {
  const result = new Array(numbers.length);
  let left = 0;
  let right = numbers.length - 1;
  for (let slot = numbers.length - 1; slot >= 0; slot--) {
    const leftSquare = numbers[left] * numbers[left];
    const rightSquare = numbers[right] * numbers[right];
    if (leftSquare > rightSquare) {
      result[slot] = leftSquare;
      left++;
    } else {
      result[slot] = rightSquare;
      right--;
    }
  }
  return result;
}

${DRIVER}`,
  explanation: `In a sorted list, the numbers furthest from zero are at the two ends: the most negative on the left, the most positive on the right. So the largest square is always one of the two end squares.

That gives a **two pointers** method that fills the answer from the back:

1. Compare the squares at \`left\` and \`right\`.
2. Put the bigger one in the last empty slot of \`result\`, and move that pointer one step inwards.
3. Repeat until every slot is filled.

Each number is looked at once: **O(n)** time, plus the result array.

The obvious version, \`numbers.map((n) => n * n).sort((a, b) => a - b)\`, is also correct and takes O(n log n), which is fine in practice. It does throw away what the input already tells you, which is the point of the exercise. And beware \`sort()\` with no compare function: it sorts as text, so \`100\` would come before \`16\`.`,
  alternative: {
    code: `function sortedSquares(numbers) {
  return numbers.map((n) => n * n).sort((a, b) => a - b);
}

${DRIVER}`,
    note: "Square everything, then sort numerically. O(n log n) instead of O(n), but short and hard to get wrong; the compare function matters, because the default sort compares numbers as text.",
  },
});
