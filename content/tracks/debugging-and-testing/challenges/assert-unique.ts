import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "assert-unique",
  track: "debugging-and-testing",
  title: "Report every repeat once",
  difficulty: "easy",
  access: "pro",
  concepts: ["set-collection", "loops", "testing-tools"],
  statement: `Before a class list is saved, a check makes sure no student code appears twice. \`assertUnique(list)\` returns:

- \`"No repeats"\` when every value in \`list\` is different;
- otherwise \`"Repeated: "\` followed by each repeated value **once**, joined with \`", "\`, in the order the repeats are found reading from left to right.

\`\`\`js
assertUnique(["ann", "bo", "cy"]);  // "No repeats"
assertUnique([3, 1, 3, 2, 1]);      // "Repeated: 3, 1"
assertUnique(["x", "x", "x"]);      // "Repeated: x"
\`\`\`

The starter works when a value appears twice, but a value that appears three times is listed twice. Fix it so each repeated value is reported once.

Values are compared like \`===\`: the number \`1\` and the text \`"1"\` are different values.`,
  functionName: "assertUnique",
  starter: `function assertUnique(list) {
  const repeated = [];
  for (let i = 0; i < list.length; i += 1) {
    if (list.indexOf(list[i]) !== i) {
      repeated.push(list[i]);
    }
  }
  if (repeated.length === 0) {
    return "No repeats";
  }
  return "Repeated: " + repeated.join(", ");
}
`,
  visibleTests: [
    { args: [["ann", "bo", "cy"]], expected: "No repeats" },
    { args: [[3, 1, 3, 2, 1]], expected: "Repeated: 3, 1" },
    { args: [["x", "x", "x"]], expected: "Repeated: x" },
  ],
  hiddenTests: [
    { args: [[]], expected: "No repeats", label: "an empty list" },
    { args: [[1, "1"]], expected: "No repeats", label: "a number and a text are different" },
    {
      args: [["b", "a", "a", "b", "b"]],
      expected: "Repeated: a, b",
      label: "in the order the repeats are found",
    },
    { args: [[7, 7, 7, 7, 2, 2]], expected: "Repeated: 7, 2", label: "four of the same value" },
  ],
  solution: `function assertUnique(list) {
  const seen = new Set();
  const repeated = new Set();
  for (const value of list) {
    if (seen.has(value)) {
      repeated.add(value);
    }
    seen.add(value);
  }
  if (repeated.size === 0) {
    return "No repeats";
  }
  return "Repeated: " + [...repeated].join(", ");
}
`,
  explanation: `The starter adds a value to \`repeated\` every time it appears **again**. A value that appears three times is found again twice, so it is reported twice.

The solution keeps two Sets:

- \`seen\` holds every value met so far, so "have I met this before?" is one \`has\` call;
- \`repeated\` holds the values met a second time. A Set ignores a value it already holds, so adding \`"x"\` a third time changes nothing.

A Set also remembers the order values were first added, so spreading it, \`[...repeated]\`, lists the repeats in the order they were found.

Checks like this one are small **assertions**: code that states what must be true about your data and reports clearly when it is not. Writing them as functions that return a message makes them easy to test.`,
  alternative: {
    code: `function assertUnique(list) {
  const repeated = [];
  list.forEach((value, i) => {
    if (list.indexOf(value) !== i && !repeated.includes(value)) {
      repeated.push(value);
    }
  });
  return repeated.length === 0 ? "No repeats" : \`Repeated: \${repeated.join(", ")}\`;
}
`,
    note: "The smallest fix to the starter: only push a repeat that is not in the list yet. It works, but indexOf and includes each scan the list, so it gets slow on long lists; the Set version looks each value up in one step.",
  },
});
