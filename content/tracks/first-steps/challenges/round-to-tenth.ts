import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "round-to-tenth",
  track: "first-steps",
  title: "Round to one decimal place",
  difficulty: "medium",
  access: "free",
  concepts: ["numbers", "arithmetic", "rounding", "math-helpers"],
  statement: `Finish the function \`roundToTenth(n)\` so it returns \`n\` rounded to one decimal place, as a **number**.

| Call | Returns |
| --- | --- |
| \`roundToTenth(3.14159)\` | \`3.1\` |
| \`roundToTenth(2.75)\` | \`2.8\` |
| \`roundToTenth(10)\` | \`10\` |

\`Math.round\` only rounds to whole numbers. Think about how you could move the decimal point before rounding, and move it back afterwards.`,
  functionName: "roundToTenth",
  starter:
    "function roundToTenth(n) {\n  // Round n to one decimal place and return a number.\n  return n;\n}\n",
  visibleTests: [
    { args: [3.14159], expected: 3.1 },
    { args: [2.75], expected: 2.8 },
    { args: [10], expected: 10 },
  ],
  hiddenTests: [
    { args: [7.06], expected: 7.1, label: "rounds up across a whole number" },
    { args: [0.04], expected: 0, label: "rounds down to zero" },
    { args: [-1.26], expected: -1.3, label: "a negative number" },
    { args: [123.456], expected: 123.5, label: "a larger number" },
  ],
  solution: "function roundToTenth(n) {\n  return Math.round(n * 10) / 10;\n}\n",
  explanation: `Multiplying by 10 moves the decimal point one place to the right: \`2.75\` becomes \`27.5\`. Now \`Math.round\` can do the work, giving \`28\`. Dividing by 10 moves the point back, so the answer is \`2.8\`.

The same trick works for any number of places: multiply and divide by 100 for two decimal places.`,
  alternative: {
    code: "function roundToTenth(n) {\n  return Number(n.toFixed(1));\n}\n",
    note: 'toFixed(1) rounds to one decimal place but returns text, such as "2.8". Number(...) turns that text back into a number, which is what the tests expect.',
  },
});
