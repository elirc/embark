import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "map-parseint",
  track: "debugging-and-testing",
  title: "Why is the second score NaN?",
  difficulty: "easy",
  access: "pro",
  concepts: ["debugging", "callback", "nan", "array-map", "parameter"],
  statement: `A quiz app reads the scores people type into a form. They arrive as text, so \`toNumbers(texts)\` turns them into numbers. Each text is a whole number written with the digits 0 to 9, possibly with a minus sign, leading zeros or spaces around it.

\`\`\`js
toNumbers(["7", "12", "3"]); // [7, 12, 3]
toNumbers([" 08", "-4"]);    // [8, -4]
\`\`\`

The report is strange: the first score is always right, but most of the others come out as \`NaN\` or as the wrong number. Find out why and fix it.

A good way in: log what \`map\` really passes to its callback. \`["7", "12"].map((...args) => console.log(args))\` shows every argument.

| Call | Returns |
| --- | --- |
| \`toNumbers(["7", "12", "3"])\` | \`[7, 12, 3]\` |
| \`toNumbers(["10", "10", "10", "10"])\` | \`[10, 10, 10, 10]\` |
| \`toNumbers([" 08", "-4"])\` | \`[8, -4]\` |`,
  functionName: "toNumbers",
  starter: `function toNumbers(texts) {
  // 1. map calls its callback with three arguments: the item, its index and the array.
  // 2. parseInt takes a second argument too. What does parseInt("12", 1) mean?
  // 3. Pass only what parseInt needs, and say which base the digits are in.
  return texts.map(parseInt);
}
`,
  visibleTests: [
    { args: [["7", "12", "3"]], expected: [7, 12, 3] },
    { args: [["10", "10", "10", "10"]], expected: [10, 10, 10, 10] },
    { args: [[" 08", "-4"]], expected: [8, -4] },
  ],
  hiddenTests: [
    { args: [[]], expected: [], label: "no scores at all" },
    { args: [["42"]], expected: [42], label: "a single score, which the bug gets right" },
    { args: [["0", "1", "2", "3"]], expected: [0, 1, 2, 3], label: "small numbers" },
    { args: [["09", "010", "0011"]], expected: [9, 10, 11], label: "leading zeros mean base 10, not base 8" },
    { args: [["  5  ", "-0", "100"]], expected: [5, 0, 100], label: "spaces around the digits, and minus zero" },
    { args: [["35", "36", "37"]], expected: [35, 36, 37], label: "digits that look valid in larger bases" },
  ],
  solution: `function toNumbers(texts) {
  return texts.map((text) => parseInt(text, 10));
}
`,
  explanation: `\`map\` calls its callback with **three** arguments: the item, its index and the whole array. \`parseInt\` also takes a second argument, the **radix**: the number base to read the digits in. Passing \`parseInt\` straight to \`map\` hands it the index as the base:

| Call made by map | Means | Result |
| --- | --- | --- |
| \`parseInt("10", 0)\` | base 0, treated as "work it out" | \`10\` |
| \`parseInt("10", 1)\` | base 1 does not exist | \`NaN\` |
| \`parseInt("10", 2)\` | binary | \`2\` |
| \`parseInt("10", 3)\` | base 3 | \`3\` |

That is why the first item always looks right: it is the only one with index \`0\`.

The fix is to wrap the call in an arrow function that passes exactly what you mean: \`(text) => parseInt(text, 10)\`. Always give \`parseInt\` its base; the \`10\` also makes \`"09"\` read as nine in every case.

The debugging lesson is bigger than this one function: when you pass a function by name to \`map\`, \`forEach\` or \`filter\`, it receives **every** argument the caller sends, not just the ones you were thinking of.`,
  alternative: {
    code: `function toNumbers(texts) {
  return texts.map((text) => Number(text.trim()));
}
`,
    note: "Number converts the whole text or gives NaN, instead of stopping halfway like parseInt, and it uses only its first argument, so the index cannot confuse it. It reads leading zeros as base 10 too; trim removes the spaces first.",
  },
});
