import { defineChallenge } from "@/lib/content/define";

const DRIVER = `
// The tests call checkFirstPosition. Leave it as it is.
function checkFirstPosition(values, target) {
  let reads = 0;
  const list = {
    length: values.length,
    at(index) {
      reads += 1;
      return values[index];
    },
  };
  const index = firstPosition(list, target);
  const allowed = 2 * Math.ceil(Math.log2(values.length + 1)) + 4;
  return { index, fewReads: reads <= allowed };
}
`;

/** 1,000 sorted numbers, each value three times: 0, 0, 0, 1, 1, 1, ... 333. */
const TRIPLES = Array.from({ length: 1000 }, (_, i) => Math.floor(i / 3));
/** 1,000 sorted even numbers: 0, 2, 4, ... 1998. */
const EVENS = Array.from({ length: 1000 }, (_, i) => i * 2);

export default defineChallenge({
  id: "first-position",
  track: "algorithms",
  title: "Find the first match fast",
  difficulty: "medium",
  access: "pro",
  concepts: ["binary-search", "sorted-arrays", "big-o", "off-by-one"],
  statement: `A sorted list of numbers can hold the same value several times. Write \`firstPosition(list, target)\` that returns the index of the **first** item equal to \`target\`, or \`-1\` when \`target\` is not in the list.

The list is sorted from smallest to largest, and it is not a plain array: read its items with \`list.at(index)\` and its size with \`list.length\`. Every call to \`list.at\` is counted, because this list is meant to be **huge**: you may read only about two items per halving of the list (for 1,000 items, at most 24 reads). Walking through the items one by one is too many reads; use **binary search**.

| Items in the list | \`target\` | Returns |
| --- | --- | --- |
| \`2, 4, 4, 4, 7, 9\` | \`4\` | \`1\` |
| \`1, 3, 5, 7\` | \`6\` | \`-1\` |
| \`5, 5, 5, 5, 5, 5, 5, 5\` | \`5\` | \`0\` |

The starter includes \`checkFirstPosition(values, target)\`, which wraps an array of values in the counting list, calls your \`firstPosition\`, and returns \`{ index, fewReads }\`: your answer, and whether you stayed within the allowed number of reads. The tests call \`checkFirstPosition\`. Leave it as it is.

\`\`\`js
checkFirstPosition([2, 4, 4, 4, 7, 9], 4); // { index: 1, fewReads: true }
\`\`\`

Constraints: up to 1,000,000 items, whole numbers. An empty list has \`list.length\` equal to \`0\`.`,
  functionName: "checkFirstPosition",
  starter: `function firstPosition(list, target) {
  let low = 0;
  let high = list.length - 1;
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    const value = list.at(middle);
    if (value === target) {
      return middle;
    }
    if (value < target) {
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }
  return -1;
}
${DRIVER}`,
  visibleTests: [
    { args: [[2, 4, 4, 4, 7, 9], 4], expected: { index: 1, fewReads: true } },
    { args: [[1, 3, 5, 7], 6], expected: { index: -1, fewReads: true } },
    { args: [[5, 5, 5, 5, 5, 5, 5, 5], 5], expected: { index: 0, fewReads: true } },
  ],
  hiddenTests: [
    { args: [[], 3], expected: { index: -1, fewReads: true }, label: "an empty list" },
    { args: [[7], 7], expected: { index: 0, fewReads: true }, label: "a single item" },
    {
      args: [[1, 2, 3], 0],
      expected: { index: -1, fewReads: true },
      label: "smaller than every item",
    },
    {
      args: [[1, 2, 3], 4],
      expected: { index: -1, fewReads: true },
      label: "larger than every item",
    },
    {
      args: [TRIPLES, 301],
      expected: { index: TRIPLES.indexOf(301), fewReads: true },
      label: "1,000 items, every value three times",
    },
    {
      args: [EVENS, 1001],
      expected: { index: -1, fewReads: true },
      label: "1,000 items, target missing",
    },
  ],
  solution: `function firstPosition(list, target) {
  let low = 0;
  let high = list.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (list.at(middle) < target) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }
  if (low < list.length && list.at(low) === target) {
    return low;
  }
  return -1;
}
${DRIVER}`,
  explanation: `[Binary search](/reference/binary-search) halves the part of the list that can still hold the answer at every step, so a million items need only about 20 steps. The starter's search was correct for "**some** position of \`target\`", but it stopped at the first match it hit, which can be anywhere in a run of equal values: the middle of \`5, 5, 5, 5, 5, 5, 5, 5\` is index 3.

The solution searches for a **boundary** instead of a value: the first index whose item is **not smaller** than \`target\`.

- \`low\` and \`high\` mark a half-open range \`[low, high)\`: the boundary is at \`low\`, at \`high\`, or between them. \`high\` starts at \`list.length\`, one past the end, because the boundary may be past every item.
- If the middle item is smaller than \`target\`, the boundary is to its right: \`low = middle + 1\`.
- Otherwise the middle item might be the first match, so keep it in range: \`high = middle\` (not \`middle - 1\`).
- When \`low === high\` the range is empty and \`low\` is the boundary. It is the answer only if it is inside the list and holds \`target\`.

Mixing up these choices is the classic [off-by-one error](/reference/off-by-one-error) of binary search: \`high = middle - 1\` can skip the answer, and \`low = middle\` can loop forever on a two-item range.

**Complexity:** O(log n) time, about one read per halving plus one final check, and O(1) memory. A loop over every item would be O(n): 1,000 reads for the 1,000-item tests.`,
  alternative: {
    code: `function firstPosition(list, target) {
  let low = 0;
  let high = list.length - 1;
  let found = -1;
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    const value = list.at(middle);
    if (value === target) {
      found = middle;
      high = middle - 1;
    } else if (value < target) {
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }
  return found;
}
${DRIVER}`,
    note: "Keep the starter's closed range [low, high], but do not stop at a match: remember it in found and keep searching the left half for an earlier one. Same O(log n) time; some people find this version easier to reason about, at the cost of one extra variable.",
  },
});
