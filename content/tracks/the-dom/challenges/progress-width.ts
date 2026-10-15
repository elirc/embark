import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "progress-width",
  track: "the-dom",
  title: "Progress bar width",
  difficulty: "easy",
  access: "pro",
  concepts: ["styles", "numbers", "rounding", "conditionals"],
  statement: `A to-do app shows a progress bar. Its inner bar gets a CSS width such as \`"40%"\`, set with \`bar.style.width = ...\`.

Write \`progressWidth(done, total)\` so it returns the width for \`done\` tasks finished out of \`total\`, as a whole percentage followed by \`%\`.

| Call | Returns |
| --- | --- |
| \`progressWidth(2, 5)\` | \`"40%"\` |
| \`progressWidth(5, 5)\` | \`"100%"\` |
| \`progressWidth(0, 8)\` | \`"0%"\` |

- Round to the nearest whole number (halves round up).
- The width never goes below \`0%\` or above \`100%\`, even if the numbers are odd.
- With no tasks at all (\`total\` is 0), the bar is empty: \`"0%"\`.`,
  functionName: "progressWidth",
  starter: `function progressWidth(done, total) {
  // 1. With no tasks, return an empty bar.
  // 2. Work out the percentage and round it.
  // 3. Keep it between 0 and 100, then add "%".
  return \`\${(done / total) * 100}%\`;
}
`,
  visibleTests: [
    { args: [2, 5], expected: "40%" },
    { args: [5, 5], expected: "100%" },
    { args: [0, 8], expected: "0%" },
  ],
  hiddenTests: [
    { args: [1, 3], expected: "33%", label: "rounds down" },
    { args: [2, 3], expected: "67%", label: "rounds up" },
    { args: [1, 200], expected: "1%", label: "exactly half a percent rounds up" },
    { args: [0, 0], expected: "0%", label: "no tasks at all" },
    { args: [7, 5], expected: "100%", label: "more done than the total" },
    { args: [-1, 5], expected: "0%", label: "a negative count" },
  ],
  solution: `function progressWidth(done, total) {
  if (total === 0) {
    return "0%";
  }
  const percent = Math.round((done / total) * 100);
  const clamped = Math.min(Math.max(percent, 0), 100);
  return \`\${clamped}%\`;
}
`,
  explanation: `Three small guards make the bar safe to draw:

1. \`total === 0\` is checked first. \`0 / 0\` is \`NaN\`, and \`"NaN%"\` is not a width the browser understands, so the bar would keep its old width.
2. \`Math.round\` gives a whole number. \`1 / 3 * 100\` is \`33.333...\`, which makes a messy style value.
3. \`Math.max(..., 0)\` and \`Math.min(..., 100)\` clamp the result, so a counting bug elsewhere can never push the bar outside its track.`,
  alternative: {
    code: `function progressWidth(done, total) {
  const share = total === 0 ? 0 : done / total;
  const percent = Math.round(Math.min(Math.max(share, 0), 1) * 100);
  return percent + "%";
}
`,
    note: "Clamp the share between 0 and 1 before turning it into a percentage. Treating no tasks as a share of 0 removes the early return.",
  },
});
