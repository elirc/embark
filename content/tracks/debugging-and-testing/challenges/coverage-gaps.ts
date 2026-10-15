import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "coverage-gaps",
  track: "debugging-and-testing",
  title: "Which lines did the tests miss?",
  difficulty: "medium",
  access: "pro",
  concepts: ["unit-test", "set-collection", "loops", "edge-case"],
  statement: `A **coverage** tool watches your tests run and reports which lines of code never ran. Those lines are untested: a bug there would go unnoticed. Write the report.

\`coverage(totalLines, executed, ignored)\` gets:

- \`totalLines\`: the file has lines \`1\` to \`totalLines\`;
- \`executed\`: line numbers that ran, in any order, possibly repeated. Numbers outside the file are ignored;
- \`ignored\`: blank and comment lines. They do not count at all, even if they appear in \`executed\`.

Return \`{ percent, gaps }\`:

- \`percent\`: covered lines out of counted lines, times 100, rounded with \`Math.round\`. With no counted lines at all, it is \`100\`.
- \`gaps\`: the uncovered counted lines as ranges, in order, such as \`"3-5"\` or \`"9"\`. Two uncovered lines belong to the same range when every line between them is ignored. A range always starts and ends on an uncovered line.

| Call | Returns |
| --- | --- |
| \`coverage(10, [1, 2, 6, 7, 10, 2], [4])\` | \`{ percent: 56, gaps: ["3-5", "8-9"] }\` |
| \`coverage(4, [1, 2, 3, 4], [])\` | \`{ percent: 100, gaps: [] }\` |
| \`coverage(5, [], [2])\` | \`{ percent: 0, gaps: ["1-5"] }\` |

In the first call, lines 3 and 5 are both uncovered and the only line between them, 4, is ignored, so they form one gap.`,
  functionName: "coverage",
  starter: `function coverage(totalLines, executed, ignored) {
  // 1. Turn executed and ignored into Sets for quick lookups.
  // 2. Walk the lines 1 to totalLines, skipping ignored lines; count covered ones.
  // 3. Grow a gap while uncovered lines follow each other (ignored lines in
  //    between do not break it); a covered line ends the current gap.
  // 4. Write each gap as "start-end", or just "start" when it is one line.
  const percent = Math.round((executed.length / totalLines) * 100);
  return { percent, gaps: [] };
}
`,
  visibleTests: [
    { args: [10, [1, 2, 6, 7, 10, 2], [4]], expected: { percent: 56, gaps: ["3-5", "8-9"] } },
    { args: [4, [1, 2, 3, 4], []], expected: { percent: 100, gaps: [] } },
    { args: [5, [], [2]], expected: { percent: 0, gaps: ["1-5"] } },
  ],
  hiddenTests: [
    { args: [0, [], []], expected: { percent: 100, gaps: [] }, label: "an empty file" },
    { args: [3, [], [1, 2, 3]], expected: { percent: 100, gaps: [] }, label: "only comment lines" },
    {
      args: [10, [1, 2, 3, 4, 5, 6, 7], [9, 10]],
      expected: { percent: 88, gaps: ["8"] },
      label: "ignored lines at the end do not stretch a gap",
    },
    {
      args: [6, [1, 3, 5, 99, -1, 0], []],
      expected: { percent: 50, gaps: ["2", "4", "6"] },
      label: "single-line gaps, and numbers outside the file",
    },
    {
      args: [5, [2, 2, 2, 3], [3]],
      expected: { percent: 25, gaps: ["1", "4-5"] },
      label: "repeats count once, and an executed ignored line still does not count",
    },
    {
      args: [7, [4], [2, 3, 5, 6]],
      expected: { percent: 33, gaps: ["1", "7"] },
      label: "a covered line between ignored ones splits the gap",
    },
    {
      args: [3, [3, 1, 2], []],
      expected: { percent: 100, gaps: [] },
      label: "lines executed out of order",
    },
  ],
  solution: `function coverage(totalLines, executed, ignored) {
  const ran = new Set(executed);
  const skip = new Set(ignored);
  let counted = 0;
  let covered = 0;
  const gaps = [];
  let gapStart = null;
  let gapEnd = null;

  const closeGap = () => {
    if (gapStart !== null) {
      gaps.push(gapStart === gapEnd ? \`\${gapStart}\` : \`\${gapStart}-\${gapEnd}\`);
      gapStart = null;
    }
  };

  for (let line = 1; line <= totalLines; line++) {
    if (skip.has(line)) {
      continue;
    }
    counted++;
    if (ran.has(line)) {
      covered++;
      closeGap();
    } else {
      if (gapStart === null) {
        gapStart = line;
      }
      gapEnd = line;
    }
  }
  closeGap();

  const percent = counted === 0 ? 100 : Math.round((covered / counted) * 100);
  return { percent, gaps };
}
`,
  explanation: `The report is one walk over the lines with a small amount of state:

- \`Set\`s turn "did this line run?" and "is this line ignored?" into quick lookups, and a Set of executed lines counts a line once however often it ran.
- Ignored lines are skipped with \`continue\`, so they change neither the counts nor the current gap. That is exactly what lets \`3\` and \`5\` join across line \`4\`.
- An open gap remembers where it started and the **last uncovered** line seen. Remembering the last line, instead of using the current line number when the gap closes, keeps trailing ignored lines (\`9\`, \`10\`) out of the range.
- A covered line closes the gap; so does the end of the file, which is the classic thing to forget: without the final \`closeGap()\`, a gap that reaches the end of the file is lost.

Counting from the lines themselves, not from \`executed.length\` (as the starter does), avoids counting repeats, out-of-range numbers and ignored lines. And \`counted === 0\` is handled before dividing, since \`0 / 0\` is \`NaN\`.

Real tools such as Istanbul, which many JavaScript test runners use, show exactly this: a percentage and the line ranges that never ran.`,
  alternative: {
    code: `function coverage(totalLines, executed, ignored) {
  const counted = [];
  for (let line = 1; line <= totalLines; line++) {
    if (!ignored.includes(line)) {
      counted.push(line);
    }
  }
  const missed = counted.filter((line) => !executed.includes(line));
  const percent = counted.length === 0 ? 100 : Math.round(((counted.length - missed.length) / counted.length) * 100);

  const gaps = [];
  let start = null;
  for (let i = 0; i < counted.length; i++) {
    const isMissed = missed.includes(counted[i]);
    const nextMissed = i + 1 < counted.length && missed.includes(counted[i + 1]);
    if (isMissed && start === null) {
      start = counted[i];
    }
    if (isMissed && !nextMissed) {
      gaps.push(start === counted[i] ? \`\${start}\` : \`\${start}-\${counted[i]}\`);
      start = null;
    }
  }
  return { percent, gaps };
}
`,
    note: "First list the counted lines, so ignored lines vanish from the picture; then a gap is simply a run of neighbours in that list that were all missed. includes is slower than a Set, which only matters for very large files.",
  },
});
