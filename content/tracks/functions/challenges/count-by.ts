import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "count-by",
  track: "functions",
  title: "Count in steps",
  difficulty: "easy",
  access: "pro",
  concepts: ["functions", "default-parameters", "loops", "strings"],
  statement: `Finish the function \`countBy(start, end, step)\` so it returns the numbers from \`start\` up to \`end\`, going up by \`step\` each time, separated by a comma and a space. Stop before going past \`end\`. When the caller leaves \`step\` out, count in ones.

| Call | Returns |
| --- | --- |
| \`countBy(1, 5)\` | \`"1, 2, 3, 4, 5"\` |
| \`countBy(0, 10, 5)\` | \`"0, 5, 10"\` |
| \`countBy(2, 9, 3)\` | \`"2, 5, 8"\` |

\`step\` is always more than 0. When \`end\` is smaller than \`start\` there is nothing to count, so return an empty string.`,
  functionName: "countBy",
  starter: `// 1. Give step a default value.
// 2. Loop from start while the number is not past end.
// 3. Put ", " between the numbers, but not after the last one.
function countBy(start, end, step) {
  return "";
}
`,
  visibleTests: [
    { args: [1, 5], expected: "1, 2, 3, 4, 5" },
    { args: [0, 10, 5], expected: "0, 5, 10" },
    { args: [2, 9, 3], expected: "2, 5, 8" },
  ],
  hiddenTests: [
    { args: [3, 3], expected: "3", label: "start and end are the same" },
    { args: [5, 1], expected: "", label: "end comes before start" },
    { args: [1, 10, 20], expected: "1", label: "a step bigger than the whole range" },
    { args: [-2, 2, 2], expected: "-2, 0, 2", label: "starting below zero" },
    { args: [0, 1, 0.5], expected: "0, 0.5, 1", label: "a decimal step" },
  ],
  solution: `function countBy(start, end, step = 1) {
  let text = "";
  for (let n = start; n <= end; n += step) {
    if (text !== "") {
      text += ", ";
    }
    text += n;
  }
  return text;
}
`,
  explanation: `The default parameter \`step = 1\` covers the calls that leave the step out. The loop then counts from \`start\` while \`n <= end\`: using \`<\` would drop \`end\` itself whenever the steps land on it exactly, as in \`countBy(1, 5)\`.

The separator goes **before** every number except the first. Checking whether \`text\` is still empty tells you whether this is the first number, so the result never ends with a stray \`", "\`.`,
  alternative: {
    code: `function countBy(start, end, step = 1) {
  if (start > end) {
    return "";
  }
  const rest = countBy(start + step, end, step);
  return rest === "" ? \`\${start}\` : \`\${start}, \${rest}\`;
}
`,
    note: "A recursive version: the answer is start, followed by the count from the next number on. Past end there is nothing left, which is the base case. It reads neatly, but a long count makes a deep call stack.",
  },
});
