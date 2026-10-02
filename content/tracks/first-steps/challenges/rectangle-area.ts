import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "rectangle-area",
  track: "first-steps",
  title: "Area of a rectangle",
  difficulty: "easy",
  access: "free",
  concepts: ["numbers", "arithmetic", "return-values"],
  statement: `A rectangle's **area** is the space it covers: its width multiplied by its height.

Finish the function \`rectangleArea(width, height)\` so it returns the area of a rectangle with those sides.

| Call | Returns |
| --- | --- |
| \`rectangleArea(3, 4)\` | \`12\` |
| \`rectangleArea(10, 2.5)\` | \`25\` |

Return a number, not text.`,
  functionName: "rectangleArea",
  starter:
    "function rectangleArea(width, height) {\n  // Multiply the two sides together.\n  return 0;\n}\n",
  visibleTests: [
    { args: [3, 4], expected: 12 },
    { args: [10, 2.5], expected: 25 },
  ],
  hiddenTests: [
    { args: [1, 1], expected: 1, label: "a 1 by 1 square" },
    { args: [12, 12], expected: 144, label: "a larger square" },
    { args: [0, 7], expected: 0, label: "a side of zero" },
    { args: [0.5, 0.5], expected: 0.25, label: "sides smaller than 1" },
  ],
  solution: "function rectangleArea(width, height) {\n  return width * height;\n}\n",
  explanation: `In JavaScript, \`*\` multiplies two numbers. \`width * height\` works out the area, and \`return\` hands the result back to whoever called the function.

The order of the two sides does not matter: \`3 * 4\` and \`4 * 3\` are both \`12\`. Decimals work the same way as whole numbers, so \`10 * 2.5\` is \`25\`.`,
  alternative: {
    code: "function rectangleArea(width, height) {\n  const area = width * height;\n  return area;\n}\n",
    note: "Keeping the result in a const before returning it gives it a name. It does the same job, and makes it easy to add console.log(area) while you check your work.",
  },
});
