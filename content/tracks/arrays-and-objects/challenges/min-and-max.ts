import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "min-and-max",
  track: "arrays-and-objects",
  title: "Smallest and largest",
  difficulty: "easy",
  access: "pro",
  concepts: ["arrays", "objects", "spread", "math-helpers"],
  statement: `Write \`range(numbers)\` so it returns an object with the smallest number as \`min\` and the largest as \`max\`. An empty array has neither, so return \`null\`.

| Call | Returns |
| --- | --- |
| \`range([3, 9, 1])\` | \`{ min: 1, max: 9 }\` |
| \`range([5])\` | \`{ min: 5, max: 5 }\` |
| \`range([])\` | \`null\` |

\`Math.min\` and \`Math.max\` take any number of separate arguments. Spread syntax, \`...numbers\`, passes an array's items as separate arguments.`,
  functionName: "range",
  starter: `function range(numbers) {
  // 1. Return null when there are no numbers.
  // 2. Find the smallest and the largest.
  // 3. Return them in an object.
  return { min: 0, max: 0 };
}
`,
  visibleTests: [
    { args: [[3, 9, 1]], expected: { min: 1, max: 9 } },
    { args: [[5]], expected: { min: 5, max: 5 } },
    { args: [[]], expected: null },
  ],
  hiddenTests: [
    { args: [[-4, -2, -9]], expected: { min: -9, max: -2 }, label: "all negative" },
    { args: [[0, 0, 0]], expected: { min: 0, max: 0 }, label: "all the same" },
    { args: [[2.5, 2.25]], expected: { min: 2.25, max: 2.5 }, label: "decimals" },
    { args: [[100, 7, 100, -1]], expected: { min: -1, max: 100 }, label: "the largest appears twice" },
    { args: [[12, 3, 45, 0, 8]], expected: { min: 0, max: 45 }, label: "zero is the smallest" },
  ],
  solution: `function range(numbers) {
  if (numbers.length === 0) {
    return null;
  }
  return { min: Math.min(...numbers), max: Math.max(...numbers) };
}
`,
  explanation: `\`Math.min(numbers)\` with the array itself does not work: \`Math.min\` expects separate numbers and gives \`NaN\` for an array. Spreading, \`Math.min(...numbers)\`, unpacks the array into separate arguments.

The empty array needs its own check. With no arguments, \`Math.min()\` is \`Infinity\` and \`Math.max()\` is \`-Infinity\`, which are not useful answers.

If you write a loop instead, start from the first item, not from \`0\`: a running minimum that starts at \`0\` never goes up to \`-2\` for an all-negative array.`,
  alternative: {
    code: `function range(numbers) {
  if (numbers.length === 0) {
    return null;
  }
  let min = numbers[0];
  let max = numbers[0];
  for (const n of numbers) {
    if (n < min) {
      min = n;
    }
    if (n > max) {
      max = n;
    }
  }
  return { min, max };
}
`,
    note: "One pass that tracks both values, starting from the first item. { min, max } is shorthand for { min: min, max: max }. Spreading a very large array into Math.min can fail, so the loop is the safer choice for huge lists.",
  },
});
