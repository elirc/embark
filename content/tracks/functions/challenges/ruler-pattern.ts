import { defineChallenge } from "@/lib/content/define";

const RULER_5 = "1213121412131215121312141213121";

export default defineChallenge({
  id: "ruler-pattern",
  track: "functions",
  title: "Marks on a ruler",
  difficulty: "medium",
  access: "pro",
  concepts: ["functions", "recursion", "base-case", "strings"],
  statement: `Look at the marks on a ruler between two whole centimetres. The mark in the middle is the tallest. Each half has a slightly shorter mark in its middle, each quarter a shorter one again, and so on.

Write the mark heights as digits and you get a pattern: a ruler of size \`n\` is a ruler of size \`n - 1\`, then the digit \`n\`, then another ruler of size \`n - 1\`.

Finish the function \`ruler(n)\` so it returns the pattern for size \`n\` as a string.

| Call | Returns |
| --- | --- |
| \`ruler(1)\` | \`"1"\` |
| \`ruler(2)\` | \`"121"\` |
| \`ruler(3)\` | \`"1213121"\` |

\`n\` is a whole number from 0 to 9. A ruler of size 0 has no marks.`,
  functionName: "ruler",
  starter: `function ruler(n) {
  // 1. Base case: size 0 has no marks.
  // 2. Recursive case: the smaller ruler, the digit n, the smaller ruler again.
  return String(n);
}
`,
  visibleTests: [
    { args: [1], expected: "1" },
    { args: [2], expected: "121" },
    { args: [3], expected: "1213121" },
  ],
  hiddenTests: [
    { args: [0], expected: "", label: "size 0 has no marks" },
    { args: [4], expected: "121312141213121", label: "size 4" },
    { args: [5], expected: RULER_5, label: "size 5" },
    { args: [6], expected: `${RULER_5}6${RULER_5}`, label: "size 6, built from two of size 5" },
  ],
  solution: `function ruler(n) {
  if (n === 0) {
    return "";
  }
  const smaller = ruler(n - 1);
  return smaller + n + smaller;
}
`,
  explanation: `The statement already describes the recursion: the answer for \`n\` is built from the answer for \`n - 1\`. The **base case** is \`0\`, an empty string, which also makes \`ruler(1)\` come out as \`"" + 1 + ""\`, so size 1 needs no special case.

Calling \`ruler(n - 1)\` once and keeping the result in \`smaller\` matters. Writing \`ruler(n - 1) + n + ruler(n - 1)\` gives the same answer, but each call then makes two calls, which make four, and so on: the work doubles with every size.

Starting from size 1 as the base case leaves \`ruler(0)\` calling \`ruler(-1)\` forever, until the call stack runs out.`,
  alternative: {
    code: `function ruler(n) {
  let pattern = "";
  for (let size = 1; size <= n; size++) {
    pattern = pattern + size + pattern;
  }
  return pattern;
}
`,
    note: "The same rule run forwards: start with no marks and grow the pattern one size at a time. The right-hand side is worked out before pattern changes, so both copies are the old pattern.",
  },
});
