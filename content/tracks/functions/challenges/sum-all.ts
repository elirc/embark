import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "sum-all",
  track: "functions",
  title: "Add them all",
  difficulty: "easy",
  access: "pro",
  concepts: ["functions", "rest-parameters", "loops"],
  statement: `Finish the function \`sumAll(...numbers)\` so it returns the total of every number it is given. It can be called with any count of numbers, including none.

| Call | Returns |
| --- | --- |
| \`sumAll(1, 2, 3)\` | \`6\` |
| \`sumAll(10, 25)\` | \`35\` |
| \`sumAll()\` | \`0\` |

\`...numbers\` is a rest parameter: it gathers all the arguments into one list. \`numbers.length\` tells you how many there are, and \`numbers[0]\`, \`numbers[1]\` and so on read them one at a time.`,
  functionName: "sumAll",
  starter: `function sumAll(...numbers) {
  let total = 0;
  // Add every number in numbers to total.
  return total;
}
`,
  visibleTests: [
    { args: [1, 2, 3], expected: 6 },
    { args: [10, 25], expected: 35 },
    { args: [], expected: 0 },
  ],
  hiddenTests: [
    { args: [7], expected: 7, label: "a single number" },
    { args: [-4, 10, -6], expected: 0, label: "negative numbers" },
    { args: [0.1, 0.2], expected: 0.3, label: "decimals" },
    { args: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], expected: 55, label: "ten numbers" },
    { args: [0, 0, 0], expected: 0, label: "only zeros" },
  ],
  solution: `function sumAll(...numbers) {
  let total = 0;
  for (let i = 0; i < numbers.length; i++) {
    total = total + numbers[i];
  }
  return total;
}
`,
  explanation: `The rest parameter \`...numbers\` collects every argument, however many there are, so \`sumAll(1, 2, 3)\` sees three numbers and \`sumAll()\` sees none.

A \`for\` loop walks the positions from \`0\` up to, but not including, \`numbers.length\`, and adds each number to a running \`total\`. Starting \`total\` at \`0\` makes the empty case work for free: the loop runs zero times and \`0\` comes back.

The decimals test returns \`0.30000000000000004\`, which the tests accept as \`0.3\`: decimals are stored approximately, as in track 1.`,
  alternative: {
    code: `const sumAll = (...numbers) => {
  let total = 0;
  let i = numbers.length;
  while (i > 0) {
    i = i - 1;
    total += numbers[i];
  }
  return total;
};
`,
    note: "An arrow function can take a rest parameter too. This one walks the numbers from the last to the first with a while loop; the order does not change a sum.",
  },
});
