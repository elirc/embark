import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "exact-matches",
  track: "debugging-and-testing",
  title: "Counting answers that only look the same",
  difficulty: "easy",
  access: "pro",
  concepts: ["strict-equality", "type-conversion", "debugging"],
  statement: `A survey tool counts how many answers are **exactly** equal to a target value. \`countMatches(values, target)\` should count a value only when it has the same type **and** the same value as \`target\`.

\`\`\`js
countMatches([1, "1", 1, true], 1);         // 2: only the two numbers 1
countMatches(["yes", "no", "yes"], "yes");  // 2
\`\`\`

The numbers in the report are too high. The text \`"1"\` and the boolean \`true\` are being counted as if they were the number \`1\`. Find the bug and fix it.`,
  functionName: "countMatches",
  starter: `function countMatches(values, target) {
  let count = 0;
  for (const value of values) {
    if (value == target) {
      count += 1;
    }
  }
  return count;
}
`,
  visibleTests: [
    { args: [[1, "1", 1, true], 1], expected: 2 },
    { args: [["yes", "no", "yes"], "yes"], expected: 2 },
  ],
  hiddenTests: [
    { args: [[0, "", false, "0", 0], 0], expected: 2, label: "zero, empty text and false" },
    { args: [[null, undefined, null], null], expected: 2, label: "null is not undefined" },
    { args: [["10", 10, "10.0", 10], "10"], expected: 1, label: "a number in text" },
    { args: [[], 5], expected: 0, label: "no answers" },
  ],
  solution: `function countMatches(values, target) {
  let count = 0;
  for (const value of values) {
    if (value === target) {
      count += 1;
    }
  }
  return count;
}
`,
  explanation: `\`==\` is **loose equality**: when the two sides have different types, it converts them first. \`"1" == 1\` turns the text into a number, and \`true == 1\` turns \`true\` into \`1\`, so both count. \`0 == ""\`, \`0 == false\` and \`null == undefined\` are \`true\` for the same reason.

\`===\` is **strict equality**: values of different types are never equal, so nothing is converted and nothing surprising is counted.

| Comparison | \`==\` | \`===\` |
| --- | --- | --- |
| \`"1"\` and \`1\` | \`true\` | \`false\` |
| \`true\` and \`1\` | \`true\` | \`false\` |
| \`""\` and \`0\` | \`true\` | \`false\` |
| \`null\` and \`undefined\` | \`true\` | \`false\` |

Use \`===\` and \`!==\` everywhere. If you really need to compare a text and a number, convert one side yourself with \`Number(...)\` or \`String(...)\`, so the conversion is visible to the next reader.`,
  alternative: {
    code: `function countMatches(values, target) {
  return values.filter((value) => value === target).length;
}
`,
    note: "filter keeps the values that pass the test, and length counts them. The fix is the same: === instead of ==.",
  },
});
