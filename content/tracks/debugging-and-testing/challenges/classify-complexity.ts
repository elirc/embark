import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "classify-complexity",
  track: "debugging-and-testing",
  title: "Guess the big-O from measurements",
  difficulty: "hard",
  access: "pro",
  concepts: ["big-o", "performance", "logarithms", "array-sort"],
  statement: `You added a counter to a function and ran it on inputs of several sizes. Each measurement is a pair \`[n, ops]\`: the input size and how many operations the function did. Write \`classifyComplexity(samples)\` that says how the work grows, as one of \`"O(1)"\`, \`"O(log n)"\`, \`"O(n)"\` or \`"O(n^2)"\`.

\`\`\`js
classifyComplexity([[10, 35], [100, 305], [1000, 3005]]); // "O(n)"
classifyComplexity([[8, 4], [64, 7], [512, 10]]);         // "O(log n)"
classifyComplexity([[10, 5], [100, 5], [1000, 5]]);       // "O(1)"
\`\`\`

Real counts include some fixed setup work, so they never fit a formula exactly: \`3n + 5\` is still \`O(n)\`. Small inputs are the most affected by that setup, so judge by the **two largest** sizes:

1. Sort the samples by \`n\` (they can arrive in any order; do not change the array you were given). Take the last two: \`[n1, ops1]\` and \`[n2, ops2]\`.
2. The **measured growth** is \`ops2 / ops1\`.
3. Each class predicts a growth of \`f(n2) / f(n1)\`, where \`f(n)\` is \`1\` for \`O(1)\`, \`Math.log2(n)\` for \`O(log n)\`, \`n\` for \`O(n)\` and \`n * n\` for \`O(n^2)\`.
4. Growths are compared on a log scale, where doubling and halving are the same distance: the distance between measured growth \`g\` and predicted growth \`p\` is \`Math.abs(Math.log(g) - Math.log(p))\`.
5. Return the class with the smallest distance. If two are exactly as close, the one earlier in the list above wins.

There are always at least two samples, every \`n\` is at least 2 and different from the others, and every \`ops\` is at least 1.

The starter only says \`"O(n)"\` when the counts grow by **exactly** the same factor as \`n\`, so it gets the first example wrong.`,
  functionName: "classifyComplexity",
  starter: `function classifyComplexity(samples) {
  const [n1, ops1] = samples[0];
  const [n2, ops2] = samples[samples.length - 1];
  const growth = ops2 / ops1;
  const sizeGrowth = n2 / n1;
  if (growth === 1) {
    return "O(1)";
  }
  if (growth === sizeGrowth) {
    return "O(n)";
  }
  if (growth === sizeGrowth * sizeGrowth) {
    return "O(n^2)";
  }
  return "O(log n)";
}
`,
  visibleTests: [
    {
      args: [
        [
          [10, 35],
          [100, 305],
          [1000, 3005],
        ],
      ],
      expected: "O(n)",
    },
    {
      args: [
        [
          [8, 4],
          [64, 7],
          [512, 10],
        ],
      ],
      expected: "O(log n)",
    },
    {
      args: [
        [
          [10, 5],
          [100, 5],
          [1000, 5],
        ],
      ],
      expected: "O(1)",
    },
  ],
  hiddenTests: [
    {
      args: [
        [
          [10, 55],
          [20, 210],
          [40, 820],
        ],
      ],
      expected: "O(n^2)",
      label: "every pair compared: n(n + 1) / 2",
    },
    {
      args: [
        [
          [1000, 3005],
          [10, 35],
          [100, 305],
        ],
      ],
      expected: "O(n)",
      label: "samples out of order",
    },
    {
      args: [
        [
          [100, 12],
          [1000, 13],
        ],
      ],
      expected: "O(1)",
      label: "almost constant",
    },
    {
      args: [
        [
          [1000, 10],
          [1000000, 20],
        ],
      ],
      expected: "O(log n)",
      label: "binary search on huge inputs",
    },
    {
      args: [
        [
          [10, 110],
          [100, 200],
          [1000, 1100],
        ],
      ],
      expected: "O(n)",
      label: "big setup cost hides the growth at small n",
    },
    {
      args: [
        [
          [16, 300],
          [32, 1100],
          [64, 4200],
          [128, 16500],
        ],
      ],
      expected: "O(n^2)",
      label: "doubling sizes, four samples",
    },
  ],
  solution: `const CLASSES = [
  ["O(1)", () => 1],
  ["O(log n)", (n) => Math.log2(n)],
  ["O(n)", (n) => n],
  ["O(n^2)", (n) => n * n],
];

function classifyComplexity(samples) {
  const sorted = [...samples].sort((a, b) => a[0] - b[0]);
  const [n1, ops1] = sorted[sorted.length - 2];
  const [n2, ops2] = sorted[sorted.length - 1];
  const measured = Math.log(ops2 / ops1);

  let best = null;
  let bestDistance = Infinity;
  for (const [label, f] of CLASSES) {
    const predicted = Math.log(f(n2) / f(n1));
    const distance = Math.abs(measured - predicted);
    if (distance < bestDistance) {
      best = label;
      bestDistance = distance;
    }
  }
  return best;
}
`,
  explanation: `**Big-O** describes how the work a function does grows as its input grows, ignoring constant factors and setup costs. Measuring is a good way to check your reasoning about it, but measurements are messy, and that is why the starter fails:

- It compared growth factors with \`===\`. Real counts like \`3n + 5\` never grow by exactly the same factor as \`n\` (\`3005 / 305\` is about \`9.85\`, not \`10\`), so almost everything fell through to the last \`return\`.
- It used the first and last samples. The smallest input is where setup costs weigh the most: in the "big setup cost" test, going from 10 to 100 only doubles the count, which looks logarithmic, while from 100 to 1000 the count grows about 5.5 times.

The solution compares the measured growth with each class's prediction and keeps the **closest**, instead of asking for an exact match. Comparing logarithms makes "twice too big" and "half too small" equally far off, so no class is favoured just because its numbers are larger.

| Class | When n doubles, the work... | Example |
| --- | --- | --- |
| \`O(1)\` | stays the same | reading \`list[0]\`, a Map lookup |
| \`O(log n)\` | grows by one step | binary search in a sorted list |
| \`O(n)\` | doubles | one loop over the list |
| \`O(n^2)\` | grows four times | a loop inside a loop over the same list |

The solution sorts a **copy** (\`[...samples]\`), because \`sort\` changes the array it is called on, and a function that measures things should not change them.`,
  alternative: {
    code: `function classifyComplexity(samples) {
  const [[n1, ops1], [n2, ops2]] = samples.toSorted((a, b) => a[0] - b[0]).slice(-2);
  const predictions = {
    "O(1)": 1,
    "O(log n)": Math.log2(n2) / Math.log2(n1),
    "O(n)": n2 / n1,
    "O(n^2)": (n2 / n1) ** 2,
  };
  const distanceTo = (label) => Math.abs(Math.log(ops2 / ops1) - Math.log(predictions[label]));
  return Object.keys(predictions).reduce((best, label) =>
    distanceTo(label) < distanceTo(best) ? label : best,
  );
}
`,
    note: "toSorted returns a sorted copy and slice(-2) keeps the last two samples. reduce without a starting value begins with the first key, and only a strictly smaller distance replaces it, so ties keep the earlier class.",
  },
});
