import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "average-of-three",
  track: "first-steps",
  title: "Average of three",
  difficulty: "easy",
  access: "free",
  concepts: ["numbers", "arithmetic", "operator-precedence"],
  statement: `The **average** of some numbers is their total divided by how many there are.

Finish the function \`averageOfThree(a, b, c)\` so it returns the average of its three numbers.

| Call | Returns |
| --- | --- |
| \`averageOfThree(2, 4, 6)\` | \`4\` |
| \`averageOfThree(1, 2, 3)\` | \`2\` |
| \`averageOfThree(10, 0, 5)\` | \`5\` |

Return a number. Do not round it.`,
  functionName: "averageOfThree",
  starter: `function averageOfThree(a, b, c) {
  // 1. Add the three numbers together.
  // 2. Divide the total by 3.
  return a + b + c;
}
`,
  visibleTests: [
    { args: [2, 4, 6], expected: 4 },
    { args: [1, 2, 3], expected: 2 },
    { args: [10, 0, 5], expected: 5 },
  ],
  hiddenTests: [
    { args: [7, 7, 7], expected: 7, label: "three equal numbers" },
    { args: [0, 0, 0], expected: 0, label: "all zero" },
    { args: [-3, 3, 0], expected: 0, label: "a negative and a positive cancel out" },
    { args: [-5, -10, -15], expected: -10, label: "all negative" },
    { args: [1, 2, 2], expected: 5 / 3, label: "an answer with decimals" },
    { args: [0.5, 1.5, 4], expected: 2, label: "decimal inputs" },
  ],
  solution: `function averageOfThree(a, b, c) {
  return (a + b + c) / 3;
}
`,
  explanation: `The round brackets matter. Division happens before addition, so \`a + b + c / 3\` only divides \`c\`: for \`2, 4, 6\` it gives \`2 + 4 + 2\`, which is \`8\`. Writing \`(a + b + c) / 3\` adds first and then divides the whole total.

The answer does not have to be a whole number. \`(1 + 2 + 2) / 3\` is \`1.666...\`, and the function returns it as it is.`,
  alternative: {
    code: `function averageOfThree(a, b, c) {
  const total = a + b + c;
  return total / 3;
}
`,
    note: "Storing the total in its own const removes the need for brackets: the addition is finished on the line before the division even starts.",
  },
});
