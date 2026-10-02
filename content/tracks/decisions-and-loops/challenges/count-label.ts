import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "count-label",
  track: "decisions-and-loops",
  title: "One lamp, two lamps",
  difficulty: "easy",
  access: "pro",
  concepts: ["conditional-operator", "comparison-operators", "template-literals"],
  statement: `Finish the function \`countLabel(count, noun)\` so it returns the count, a space, and the noun. The noun gets an \`s\` on the end unless the count is exactly 1.

| Call | Returns |
| --- | --- |
| \`countLabel(1, "lamp")\` | \`"1 lamp"\` |
| \`countLabel(3, "lamp")\` | \`"3 lamps"\` |
| \`countLabel(0, "chair")\` | \`"0 chairs"\` |

\`noun\` is always a word whose plural just adds \`s\`. \`count\` is 0 or more and may have decimals.

Try the conditional operator: \`condition ? valueIfTrue : valueIfFalse\`.`,
  functionName: "countLabel",
  starter: `function countLabel(count, noun) {
  // Add "s" to the noun unless count is exactly 1.
  return count + " " + noun;
}
`,
  visibleTests: [
    { args: [1, "lamp"], expected: "1 lamp" },
    { args: [3, "lamp"], expected: "3 lamps" },
    { args: [0, "chair"], expected: "0 chairs" },
  ],
  hiddenTests: [
    { args: [2, "cup"], expected: "2 cups", label: "two of something" },
    { args: [1, "book"], expected: "1 book", label: "one of a different noun" },
    { args: [100, "step"], expected: "100 steps", label: "a large count" },
    { args: [1.5, "litre"], expected: "1.5 litres", label: "a decimal count" },
  ],
  solution: `function countLabel(count, noun) {
  const word = count === 1 ? noun : noun + "s";
  return \`\${count} \${word}\`;
}
`,
  explanation: `The only decision is whether the noun gets an \`s\`. The conditional operator makes that choice inside an expression:

\`count === 1 ? noun : noun + "s"\`

If \`count === 1\` is \`true\`, the whole expression is the value after \`?\`. Otherwise it is the value after \`:\`. The result goes into \`word\`, and a template literal puts the count and the word together with a space.

Notice that 0 and 1.5 both take the plural. The test is "exactly 1", so \`===\` is the right comparison.`,
  alternative: {
    code: `function countLabel(count, noun) {
  if (count === 1) {
    return count + " " + noun;
  }
  return count + " " + noun + "s";
}
`,
    note: "An if with an early return does the same job. When the count is 1 the function returns straight away, so the last line only runs for every other count. It repeats the joining code, which the conditional operator avoids.",
  },
});
