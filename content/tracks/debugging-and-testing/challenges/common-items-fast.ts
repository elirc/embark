import { defineChallenge } from "@/lib/content/define";

/** Two lists of 200,000 order numbers that share every tenth one, in different orders. */
function bigLists(): [number[], number[]] {
  const a: number[] = [];
  const b: number[] = [];
  for (let i = 0; i < 200_000; i += 1) {
    a.push((i * 7_919) % 200_000);
    b.push(i % 10 === 0 ? (i * 104_729) % 200_000 : 1_000_000 + i);
  }
  return [a, b];
}

function common(a: number[], b: number[]): number[] {
  const inB = new Set(b);
  const added = new Set<number>();
  const out: number[] = [];
  for (const x of a) {
    if (inB.has(x) && !added.has(x)) {
      added.add(x);
      out.push(x);
    }
  }
  return out;
}

const [BIG_A, BIG_B] = bigLists();

/** The same fingerprint the driver computes for a big result. */
function fingerprint(list: number[]) {
  let checksum = 0;
  for (const n of list) checksum = (checksum * 31 + n) % 1_000_003;
  return { length: list.length, first: list[0], last: list[list.length - 1], checksum };
}

const DRIVER = `// The tests call commonReport. Leave everything below as it is.
// a and b are lists, or a is { size } (and b is null): two big lists of order
// numbers built here, sharing every tenth one. For those, the report shows a
// short fingerprint of your result (length, first, last and a checksum).
function fingerprint(list) {
  let checksum = 0;
  for (const n of list) {
    checksum = (checksum * 31 + n) % 1000003;
  }
  return { length: list.length, first: list[0], last: list[list.length - 1], checksum };
}

function commonReport(a, b) {
  if (Array.isArray(a)) {
    return commonItems(a, b);
  }
  const first = [];
  const second = [];
  for (let i = 0; i < a.size; i++) {
    first.push((i * 7919) % a.size);
    second.push(i % 10 === 0 ? (i * 104729) % a.size : 1000000 + i);
  }
  return fingerprint(commonItems(first, second));
}
`;

export default defineChallenge({
  id: "common-items-fast",
  track: "debugging-and-testing",
  title: "Make the overlap check fast",
  difficulty: "medium",
  access: "pro",
  concepts: ["big-o-notation", "time-complexity", "set-collection", "refactoring"],
  statement: `A shop compares today's orders with yesterday's to find repeat orders. \`commonItems(a, b)\` returns the values that appear in **both** arrays, in the order they first appear in \`a\`, each **once**.

\`\`\`js
commonItems([3, 1, 4, 1, 5], [5, 9, 1]); // [1, 5]
\`\`\`

The starter gives the right answers, and the tests on small lists pass. On a busy day each list has 200,000 orders and the page freezes. Make it fast without changing any answer: aim for **O(n + m)**, where \`n\` and \`m\` are the lengths of the two arrays.

\`b.includes(x)\` and \`result.includes(x)\` look like single steps, but each one walks through an array. Inside a loop over another array, that is O(n × m): about 40 billion steps for two lists of 200,000. One hidden test has lists that size, and Hoist stops code that runs for more than a few seconds.

A \`Set\` answers "is this value in here?" in one step, however big it is.

| Call | Returns |
| --- | --- |
| \`commonReport([3, 1, 4, 1, 5], [5, 9, 1])\` | \`[1, 5]\` |
| \`commonReport(["tea", "jam"], ["bread"])\` | \`[]\` |
| \`commonReport([2, 2, 2], [2])\` | \`[2]\` |

The starter includes \`commonReport(a, b)\`, which passes two lists to your function. For the largest test it gets \`{ size: 200000 }\` instead, builds two lists of that size itself, and returns a short **fingerprint** of your result (\`{ length, first, last, checksum }\`) rather than the 20,000 values. The tests call \`commonReport\`. Leave it as it is.`,
  functionName: "commonReport",
  starter: `function commonItems(a, b) {
  // 1. Build a Set from b once, before the loop.
  // 2. Keep a second Set of the values already added, so each comes out once.
  // 3. Walk a in order and keep the values that are in b and not yet added.
  // Correct, but both includes calls walk a whole array, for every item.
  const result = [];
  for (let i = 0; i < a.length; i++) {
    if (b.includes(a[i]) && !result.includes(a[i])) {
      result.push(a[i]);
    }
  }
  return result;
}

${DRIVER}`,
  visibleTests: [
    { args: [[3, 1, 4, 1, 5], [5, 9, 1]], expected: [1, 5] },
    { args: [["tea", "jam"], ["bread"]], expected: [] },
    { args: [[2, 2, 2], [2]], expected: [2] },
  ],
  hiddenTests: [
    { args: [[], [1, 2]], expected: [], label: "an empty first list" },
    { args: [[1, 2], []], expected: [], label: "an empty second list" },
    { args: [[1, "1", 2], ["1", 3]], expected: ["1"], label: "values must match exactly, type included" },
    { args: [[5, 4, 3, 2, 1], [1, 2, 3, 4, 5]], expected: [5, 4, 3, 2, 1], label: "the order follows the first list" },
    { args: [[0, -0, 7], [0]], expected: [0], label: "zero and minus zero are the same value" },
    { args: [{ size: 200_000 }, null], expected: fingerprint(common(BIG_A, BIG_B)), label: "200,000 orders in each list (too slow at O(n × m))" },
  ],
  solution: `function commonItems(a, b) {
  const inB = new Set(b);
  const added = new Set();
  const result = [];
  for (const x of a) {
    if (inB.has(x) && !added.has(x)) {
      added.add(x);
      result.push(x);
    }
  }
  return result;
}

${DRIVER}`,
  explanation: `The starter is correct and readable, which is why this bug survived: it only shows up with big inputs. The loop visits each of the \`n\` items of \`a\`, and for each one \`b.includes(a[i])\` may scan all \`m\` items of \`b\`, and \`result.includes(a[i])\` scans the answer so far. That is **O(n × m)** time: double both lists and the work goes up four times.

The fix is a classic refactoring for performance: build the lookup **once**, outside the loop.

- \`new Set(b)\` takes O(m) steps, once.
- \`inB.has(x)\` then takes one step, so the loop over \`a\` is O(n).
- A second Set, \`added\`, replaces \`result.includes(a[i])\` for "have I seen this already?", also in one step.

Together that is **O(n + m)**: 400,000 steps instead of tens of billions. A Set uses the same rule as \`includes\` for equality (\`0\` and \`-0\` match, \`1\` and \`"1\"\` do not), so every answer stays the same; the small hidden tests check exactly that, because a speed-up that changes results is a regression.

Look for this pattern whenever a loop contains \`includes\`, \`indexOf\`, \`find\` or another loop over a second collection: it is the most common cause of pages that are fast in testing and slow with real data.`,
  alternative: {
    code: `function commonItems(a, b) {
  const inB = new Set(b);
  return [...new Set(a)].filter((x) => inB.has(x));
}

${DRIVER}`,
    note: "A Set keeps the order in which values were first added, so new Set(a) removes repeats while keeping a's order; filtering it against a Set of b is O(n + m) as well, in two lines.",
  },
});
