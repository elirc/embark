import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "diff-lines",
  track: "debugging-and-testing",
  title: "A line-by-line diff",
  difficulty: "hard",
  access: "pro",
  concepts: ["nested-loops", "testing-tools", "longest-common-subsequence", "string-parsing"],
  statement: `When a test that compares long text fails, a **diff** shows exactly which lines changed. Write \`diffLines(a, b)\` that compares two texts line by line and returns an array of lines, each starting with two characters:

- \`"  "\` (two spaces): the line is in both texts;
- \`"- "\`: the line is only in \`a\` (removed);
- \`"+ "\`: the line is only in \`b\` (added).

\`\`\`js
diffLines("milk\\neggs\\nbread", "milk\\nbutter\\neggs\\nbread");
// ["  milk", "+ butter", "  eggs", "  bread"]
diffLines("a\\nb\\nc", "a\\nc");
// ["  a", "- b", "  c"]
\`\`\`

Lines are separated by \`"\\n"\`. The empty text \`""\` has **no** lines.

A good diff keeps **as many lines unchanged as possible**. That number is the length of the longest common subsequence: the longest list of lines that appears in both texts in the same order, not necessarily next to each other. To build the diff, walk both texts from the top, with a position in each:

1. If the current lines are equal, output \`"  " + line\` and move on in both texts.
2. Otherwise, if removing the current line of \`a\` still lets you keep the most lines in common, output \`"- " + line of a\` and move on in \`a\`.
3. Otherwise output \`"+ " + line of b\` and move on in \`b\`.

When one text runs out, the rest of the other is all removed or all added. Rule 2 means that when both choices are equally good, the removal comes first.

To know "how many lines can still be kept" from any pair of positions, fill in a table first: \`keep[i][j]\` is the longest common subsequence of the lines of \`a\` from \`i\` on and the lines of \`b\` from \`j\` on. Fill it from the bottom right: past the end of either text it is \`0\`; if the lines at \`i\` and \`j\` are equal it is \`1 + keep[i + 1][j + 1]\`; otherwise the larger of \`keep[i + 1][j]\` and \`keep[i][j + 1]\`.

The starter compares line 1 with line 1, line 2 with line 2, and so on. It falls apart as soon as one line is added.`,
  functionName: "diffLines",
  starter: `function diffLines(a, b) {
  const left = a.split("\\n");
  const right = b.split("\\n");
  const out = [];
  const longest = Math.max(left.length, right.length);
  for (let i = 0; i < longest; i += 1) {
    if (left[i] === right[i]) {
      out.push("  " + left[i]);
    } else {
      if (i < left.length) out.push("- " + left[i]);
      if (i < right.length) out.push("+ " + right[i]);
    }
  }
  return out;
}
`,
  visibleTests: [
    {
      args: ["milk\neggs\nbread", "milk\nbutter\neggs\nbread"],
      expected: ["  milk", "+ butter", "  eggs", "  bread"],
    },
    { args: ["a\nb\nc", "a\nc"], expected: ["  a", "- b", "  c"] },
  ],
  hiddenTests: [
    { args: ["same\ntext", "same\ntext"], expected: ["  same", "  text"], label: "no changes" },
    { args: ["", "x\ny"], expected: ["+ x", "+ y"], label: "from empty text" },
    { args: ["x", ""], expected: ["- x"], label: "to empty text" },
    {
      args: ["a\nb", "b\na"],
      expected: ["- a", "  b", "+ a"],
      label: "two lines swapped: removal first",
    },
    {
      args: ["one\ntwo\nthree", "uno\ndos\ntres"],
      expected: ["- one", "- two", "- three", "+ uno", "+ dos", "+ tres"],
      label: "nothing in common",
    },
    {
      args: ["title\nstep 1\nstep 2\nstep 3\nend", "title\nstep 2\nstep 3\nstep 4\nend"],
      expected: ["  title", "- step 1", "  step 2", "  step 3", "+ step 4", "  end"],
      label: "a line removed near the top and one added near the end",
    },
  ],
  solution: `function diffLines(a, b) {
  const left = a === "" ? [] : a.split("\\n");
  const right = b === "" ? [] : b.split("\\n");

  // keep[i][j]: how many lines left[i...] and right[j...] can keep in common
  const keep = [];
  for (let i = left.length; i >= 0; i -= 1) {
    keep[i] = [];
    for (let j = right.length; j >= 0; j -= 1) {
      if (i === left.length || j === right.length) {
        keep[i][j] = 0;
      } else if (left[i] === right[j]) {
        keep[i][j] = keep[i + 1][j + 1] + 1;
      } else {
        keep[i][j] = Math.max(keep[i + 1][j], keep[i][j + 1]);
      }
    }
  }

  const out = [];
  let i = 0;
  let j = 0;
  while (i < left.length && j < right.length) {
    if (left[i] === right[j]) {
      out.push("  " + left[i]);
      i += 1;
      j += 1;
    } else if (keep[i + 1][j] >= keep[i][j + 1]) {
      out.push("- " + left[i]);
      i += 1;
    } else {
      out.push("+ " + right[j]);
      j += 1;
    }
  }
  for (; i < left.length; i += 1) {
    out.push("- " + left[i]);
  }
  for (; j < right.length; j += 1) {
    out.push("+ " + right[j]);
  }
  return out;
}
`,
  explanation: `Comparing lines at the same index only works when nothing was added or removed. One extra line shifts everything below it by one place, so every following line looks changed.

The solution finds the best match in two passes:

1. **Fill the table.** \`keep[i][j]\` answers "from these two positions on, how many lines can stay unchanged?". Each cell only needs cells below it or to its right, so filling from the bottom right means those are always ready. This technique, saving the answers to small questions in a table and building bigger answers from them, is called **dynamic programming**.
2. **Walk the table.** Starting at \`[0][0]\`, equal lines are kept. Otherwise the table says which step keeps more lines: skipping the line of \`a\` (\`keep[i + 1][j]\`) or the line of \`b\` (\`keep[i][j + 1]\`). On a tie, \`>=\` picks the removal, which is the rule in the statement.

For texts with \`n\` and \`m\` lines the table has about \`n × m\` cells, so the work grows with the product of the two lengths: fine for test output, slow for files with hundreds of thousands of lines. Real diff tools use cleverer methods built on the same idea.

\`"".split("\\n")\` is \`[""]\`, one empty line, which is why the solution turns the empty text into \`[]\` first.`,
  alternative: {
    code: `function diffLines(a, b) {
  const left = a === "" ? [] : a.split("\\n");
  const right = b === "" ? [] : b.split("\\n");
  const memo = new Map();

  function keep(i, j) {
    if (i === left.length || j === right.length) return 0;
    const key = \`\${i},\${j}\`;
    if (!memo.has(key)) {
      const best =
        left[i] === right[j] ? 1 + keep(i + 1, j + 1) : Math.max(keep(i + 1, j), keep(i, j + 1));
      memo.set(key, best);
    }
    return memo.get(key);
  }

  const out = [];
  let i = 0;
  let j = 0;
  while (i < left.length || j < right.length) {
    if (i < left.length && j < right.length && left[i] === right[j]) {
      out.push(\`  \${left[i]}\`);
      i += 1;
      j += 1;
    } else if (j === right.length || (i < left.length && keep(i + 1, j) >= keep(i, j + 1))) {
      out.push(\`- \${left[i]}\`);
      i += 1;
    } else {
      out.push(\`+ \${right[j]}\`);
      j += 1;
    }
  }
  return out;
}
`,
    note: "The same rule, but the table is filled on demand: keep(i, j) is a recursive function that remembers each answer in a Map, so no pair of positions is worked out twice. That is memoisation, the top-down form of dynamic programming.",
  },
});
