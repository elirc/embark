import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// The tests call checkRotated. Leave everything below as it is.
// spec is an array of values, or { size, shift } for a big generated list of
// odd numbers 1, 3, 5, ... rotated by shift, worked out on each read rather than
// stored. Every list.at call is counted.
function checkRotated(spec, target) {
  const generated = !Array.isArray(spec);
  const length = generated ? spec.size : spec.length;
  let reads = 0;
  const list = {
    length,
    at(index) {
      reads++;
      if (!generated) return spec[index];
      if (!Number.isInteger(index) || index < 0 || index >= length) return undefined;
      return ((index + spec.shift) % length) * 2 + 1;
    },
  };
  const index = findRotated(list, target);
  const allowed = 3 * Math.ceil(Math.log2(length + 1)) + 3;
  return { index, fewReads: reads <= allowed };
}
`;

export default defineChallenge({
  id: "search-rotated",
  track: "algorithms",
  title: "Search a turned list",
  difficulty: "medium",
  access: "pro",
  concepts: ["binary-search", "bisection", "time-complexity", "off-by-one-error"],
  statement: `A sorted list of different numbers has been **rotated**: cut at some point, with the back part moved to the front. \`[10, 20, 30, 40, 50]\` might now be \`[40, 50, 10, 20, 30]\`. You do not know where it was cut (it may not have been cut at all).

Write \`findRotated(list, target)\` that returns the index of \`target\`, or \`-1\` if it is not there.

The list is **huge**, so it is not a plain array: read items with \`list.at(index)\` and the size with \`list.length\`. Every read is counted, and you may make only about **three reads per halving** of the list: \`3 × ⌈log₂(n + 1)⌉ + 3\` reads, which is 63 for a million items. So you need a **binary search**, O(log n).

The trick: split the current range at its middle. At least one of the two halves is **sorted** (its first value is smaller than its last). Check whether \`target\` lies within the sorted half's first and last values; if so, search there, otherwise search the other half.

The starter includes \`checkRotated(spec, target)\`, which builds the list (from an array, or a big generated one), calls your function and returns \`{ index, fewReads }\`. The tests call \`checkRotated\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`checkRotated([40, 50, 10, 20, 30], 20)\` | \`{ index: 3, fewReads: true }\` |
| \`checkRotated([40, 50, 10, 20, 30], 35)\` | \`{ index: -1, fewReads: true }\` |
| \`checkRotated([1, 2, 3, 4], 1)\` | \`{ index: 0, fewReads: true }\` |`,
  functionName: "checkRotated",
  starter: `function findRotated(list, target) {
  // 1. Keep low and high, the ends of the range still to search.
  // 2. Read the middle; if it is the target, done.
  // 3. If list.at(low) <= middle value, the left half is sorted: is the target
  //    between them? Otherwise the right half is sorted: same question there.
  // 4. Narrow the range to the half that can hold the target.
  // This reads every item: far too many reads for a big list.
  for (let i = 0; i < list.length; i++) {
    if (list.at(i) === target) {
      return i;
    }
  }
  return -1;
}

${DRIVER}`,
  visibleTests: [
    { args: [[40, 50, 10, 20, 30], 20], expected: { index: 3, fewReads: true } },
    { args: [[40, 50, 10, 20, 30], 35], expected: { index: -1, fewReads: true } },
    { args: [[1, 2, 3, 4], 1], expected: { index: 0, fewReads: true } },
  ],
  hiddenTests: [
    { args: [[], 5], expected: { index: -1, fewReads: true }, label: "an empty list" },
    { args: [[8], 8], expected: { index: 0, fewReads: true }, label: "one item, found" },
    { args: [[8], 3], expected: { index: -1, fewReads: true }, label: "one item, not found" },
    {
      args: [[5, 1, 2, 3, 4], 5],
      expected: { index: 0, fewReads: true },
      label: "the largest value at the front",
    },
    {
      args: [[2, 3, 4, 5, 1], 1],
      expected: { index: 4, fewReads: true },
      label: "the smallest value at the back",
    },
    {
      args: [{ size: 1_000_000, shift: 654_321 }, 1],
      expected: { index: 345_679, fewReads: true },
      label: "a million items: the smallest value, deep inside",
    },
    {
      args: [{ size: 1_000_000, shift: 1 }, 1_999_999],
      expected: { index: 999_998, fewReads: true },
      label: "a million items rotated by one",
    },
    {
      args: [{ size: 1_000_000, shift: 0 }, 1_000_000],
      expected: { index: -1, fewReads: true },
      label: "a million items, not rotated, target missing",
    },
  ],
  solution: `function findRotated(list, target) {
  let low = 0;
  let high = list.length - 1;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const middle = list.at(mid);
    if (middle === target) {
      return mid;
    }
    const first = list.at(low);
    if (first <= middle) {
      // The left half, low to mid, is sorted.
      if (first <= target && target < middle) {
        high = mid - 1;
      } else {
        low = mid + 1;
      }
    } else {
      // The right half, mid to high, is sorted.
      const last = list.at(high);
      if (middle < target && target <= last) {
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }
  }
  return -1;
}

${DRIVER}`,
  explanation: `Plain binary search works because a sorted range tells you, from one value, which half can hold the target. A rotated range does not, but it has a weaker property that is enough: **split it anywhere, and at least one half is sorted**. The cut can only fall in one of the halves.

So each round:

1. Read the middle. If it is the target, stop.
2. Compare the first value with the middle. If \`first <= middle\`, the left half has no cut and is sorted; otherwise the right half is.
3. In the sorted half, a simple range check (\`first <= target < middle\`, or \`middle < target <= last\`) says whether the target can be there. If yes, keep that half; if no, keep the other one.

Each round halves the range and reads at most three items, so the search makes O(log n) reads: about 60 for a million items, where the starter's scan makes up to a million.

The comparisons need care at the edges. \`first <= middle\` (not \`<\`) matters when \`low === mid\`, a range of one or two items; and the target checks exclude \`middle\` itself, which was already tested. The tests with the largest value at the front and the smallest at the back sit right on those edges.`,
  alternative: {
    code: `function findRotated(list, target) {
  const n = list.length;
  if (n === 0) {
    return -1;
  }
  // 1. Find where the smallest value is: the rotation point.
  let low = 0;
  let high = n - 1;
  const last = list.at(n - 1);
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (list.at(mid) > last) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }
  const shift = low;
  // 2. Ordinary binary search, translating sorted positions to real indexes.
  let lo = 0;
  let hi = n - 1;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const real = (mid + shift) % n;
    const value = list.at(real);
    if (value === target) {
      return real;
    }
    if (value < target) {
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return -1;
}

${DRIVER}`,
    note: "Two plain binary searches: the first finds the smallest value by comparing with the last item (everything before the rotation point is bigger than it), the second searches as if the list were sorted, using (position + shift) % n to find each real index.",
  },
});
