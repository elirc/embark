import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "triangle-kind",
  track: "decisions-and-loops",
  title: "What kind of triangle?",
  difficulty: "medium",
  access: "pro",
  concepts: ["if-statements", "logical-operators", "comparison-operators", "strict-equality"],
  statement: `Finish the function \`triangleKind(a, b, c)\` so it returns what kind of triangle three side lengths make:

| Sides | Returns |
| --- | --- |
| cannot make a triangle | \`"impossible"\` |
| all three equal | \`"equilateral"\` |
| exactly two equal | \`"isosceles"\` |
| all different | \`"scalene"\` |

Three sides cannot make a triangle when any side is 0 or less, or when one side is **as long as or longer than** the other two added together. (If it were exactly as long, the triangle would be flat.)

| Call | Returns |
| --- | --- |
| \`triangleKind(3, 3, 3)\` | \`"equilateral"\` |
| \`triangleKind(3, 4, 5)\` | \`"scalene"\` |
| \`triangleKind(5, 5, 8)\` | \`"isosceles"\` |
| \`triangleKind(1, 2, 10)\` | \`"impossible"\` |

The sides can come in any order.`,
  functionName: "triangleKind",
  starter: `function triangleKind(a, b, c) {
  // 1. Rule out sides that cannot make a triangle.
  // 2. Check for three equal sides.
  // 3. Check for two equal sides (any two).
  return "scalene";
}
`,
  visibleTests: [
    { args: [3, 3, 3], expected: "equilateral" },
    { args: [3, 4, 5], expected: "scalene" },
    { args: [5, 5, 8], expected: "isosceles" },
    { args: [1, 2, 10], expected: "impossible" },
  ],
  hiddenTests: [
    { args: [8, 5, 5], expected: "isosceles", label: "the equal sides come last" },
    { args: [5, 8, 5], expected: "isosceles", label: "the first and last sides are equal" },
    { args: [10, 1, 2], expected: "impossible", label: "the long side comes first" },
    { args: [1, 2, 3], expected: "impossible", label: "flat: two sides add up exactly to the third" },
    { args: [0, 0, 0], expected: "impossible", label: "sides of zero" },
    { args: [2.5, 2.5, 4], expected: "isosceles", label: "decimal sides" },
    { args: [7, 10, 5], expected: "scalene", label: "all different, in no order" },
  ],
  solution: `function triangleKind(a, b, c) {
  if (a <= 0 || b <= 0 || c <= 0) {
    return "impossible";
  }
  if (a >= b + c || b >= a + c || c >= a + b) {
    return "impossible";
  }
  if (a === b && b === c) {
    return "equilateral";
  }
  if (a === b || b === c || a === c) {
    return "isosceles";
  }
  return "scalene";
}
`,
  explanation: `Order the checks from the most special case down, and return as soon as one matches.

1. **Impossible first.** Otherwise \`0, 0, 0\` would be called equilateral. Each side must be checked against the other two, because the long side can be in any position, and \`>=\` (not \`>\`) rules out flat triangles.
2. **Equilateral before isosceles**, because three equal sides also have two equal sides.
3. **Isosceles** needs all three pairs: \`a === b\`, \`b === c\` **and** \`a === c\`. Forgetting the last pair misses \`5, 8, 5\`.`,
  alternative: {
    code: `function triangleKind(a, b, c) {
  const longest = Math.max(a, b, c);
  const total = a + b + c;
  if (Math.min(a, b, c) <= 0 || longest >= total - longest) {
    return "impossible";
  }
  const equalPairs = (a === b ? 1 : 0) + (b === c ? 1 : 0) + (a === c ? 1 : 0);
  if (equalPairs === 3) {
    return "equilateral";
  }
  return equalPairs === 1 ? "isosceles" : "scalene";
}
`,
    note: "Only the longest side can be too long, so compare it with the sum of the other two (the total minus itself). Counting equal pairs gives 3 for equilateral, 1 for isosceles and 0 for scalene; two equal pairs is impossible.",
  },
});
