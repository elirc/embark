import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// The tests call shrinkReport. Leave everything below as it is.
// Each named check stands for "the bug still happens with this input".
const CHECKS = {
  has3and7: (list) => list.includes(3) && list.includes(7),
  sumOver10: (list) => list.reduce((sum, n) => sum + n, 0) > 10,
  hasRepeat: (list) => new Set(list).size < list.length,
  unsorted: (list) => list.some((n, i) => i + 1 < list.length && n > list[i + 1]),
  always: () => true,
  never: () => false,
  long: (list) => list.length >= 3,
};

function shrinkReport(list, checkName) {
  let checks = 0;
  const fails = (candidate) => {
    checks++;
    return CHECKS[checkName]([...candidate]);
  };
  const result = shrink(list, fails);
  return { result, checks };
}
`;

export default defineChallenge({
  id: "shrink-failing-input",
  track: "debugging-and-testing",
  title: "Shrink the input that breaks it",
  difficulty: "hard",
  access: "pro",
  concepts: ["minimal-reproduction", "debugging", "bisection", "loops", "array"],
  statement: `A bug report says "it crashes with this list of 2,000 orders". Before you can debug, you want a **minimal reproduction**: the smallest input that still shows the bug. Removing pieces by hand is slow; a program can do it, as long as it can ask "does the bug still happen with this input?".

Write \`shrink(list, fails)\`. \`fails(candidate)\` returns \`true\` when the bug still happens with \`candidate\`. Follow this method exactly, because the tests count how many times you call \`fails\`:

1. If \`fails(list)\` is \`false\`, return \`null\`: there is nothing to shrink.
2. Start with a chunk size of half the list's length, rounded down, but at least \`1\`.
3. Make a **pass** through the current list: start at index \`0\`. Try the list without the chunk of \`size\` items starting at that index. If that candidate is not empty and \`fails(candidate)\` is \`true\`, keep it as the current list and stay at the same index (new items have moved into place). Otherwise move the index forward by \`size\`. The pass ends when the index reaches the end of the list.
4. After a pass: if \`size\` is more than \`1\`, halve it (rounding down, at least \`1\`) and make another pass. If \`size\` is \`1\`, make another pass if this one removed anything; otherwise return the current list.

Never call \`fails\` with an empty list, and never change \`list\` itself.

The starter includes \`shrinkReport(list, checkName)\`, which uses a named check as \`fails\` and returns your result and the number of \`checks\` made. The tests call \`shrinkReport\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`shrinkReport([1, 2, 3, 4, 5, 6, 7, 8], "has3and7")\` | \`{ result: [3, 7], checks: 13 }\` |
| \`shrinkReport([5, 1, 4, 2, 8], "unsorted")\` | \`{ result: [4, 2], checks: 6 }\` |
| \`shrinkReport([1, 2, 3], "never")\` | \`{ result: null, checks: 1 }\` |

Big chunks first is the idea behind **delta debugging**: when most of the input is irrelevant, removing half of it at a time is much faster than removing one item at a time.`,
  functionName: "shrinkReport",
  starter: `function shrink(list, fails) {
  // 1. Check the whole list first; return null if it does not fail.
  // 2. size starts at Math.max(1, Math.floor(list.length / 2)).
  // 3. A pass: i = 0; while i < current.length, build the candidate without
  //    items i to i + size - 1. Keep it if it is not empty and still fails
  //    (stay at i); otherwise i += size.
  // 4. Halve size after each pass; at size 1, stop after a pass that removed nothing.
  // This removes one item at a time, once, and never checks the original.
  let current = list;
  for (let i = 0; i < current.length; i++) {
    const candidate = current.filter((item, k) => k !== i);
    if (fails(candidate)) {
      current = candidate;
    }
  }
  return current;
}

${DRIVER}`,
  visibleTests: [
    { args: [[1, 2, 3, 4, 5, 6, 7, 8], "has3and7"], expected: { result: [3, 7], checks: 13 } },
    { args: [[5, 1, 4, 2, 8], "unsorted"], expected: { result: [4, 2], checks: 6 } },
    { args: [[1, 2, 3], "never"], expected: { result: null, checks: 1 } },
  ],
  hiddenTests: [
    { args: [[3], "has3and7"], expected: { result: null, checks: 1 }, label: "a one-item list that does not fail" },
    { args: [[4, 4], "hasRepeat"], expected: { result: [4, 4], checks: 3 }, label: "already as small as it gets" },
    { args: [[1, 2, 3, 4], "always"], expected: { result: [4], checks: 3 }, label: "never tries the empty list" },
    { args: [[1, 2, 3, 4, 5, 6], "sumOver10"], expected: { result: [5, 6], checks: 7 }, label: "big chunks first, then single items" },
    { args: [[9, 8, 7, 6, 5], "long"], expected: { result: [7, 6, 5], checks: 7 }, label: "an odd length" },
    { args: [[7, 1, 9, 3, 7, 2, 6, 3], "has3and7"], expected: { result: [7, 3], checks: 10 }, label: "repeated values" },
    { args: [[1, 2, 1, 3, 4, 5, 2, 6, 7, 8], "hasRepeat"], expected: { result: [1, 1], checks: 12 }, label: "ten items" },
    { args: [[2, 9, 1, 1, 9], "sumOver10"], expected: { result: [1, 1, 9], checks: 7 }, label: "the result cannot lose any single item" },
  ],
  solution: `function shrink(list, fails) {
  if (!fails(list)) {
    return null;
  }
  let current = list;
  let size = Math.max(1, Math.floor(current.length / 2));
  while (true) {
    let removed = false;
    let i = 0;
    while (i < current.length) {
      const candidate = [...current.slice(0, i), ...current.slice(i + size)];
      if (candidate.length > 0 && fails(candidate)) {
        current = candidate;
        removed = true;
      } else {
        i += size;
      }
    }
    if (size > 1) {
      size = Math.max(1, Math.floor(size / 2));
    } else if (!removed) {
      return current;
    }
  }
}

${DRIVER}`,
  explanation: `The method searches for a small failing input the way bisection searches for a bad change: test a big piece first, and only go smaller when that does not work.

Three details make it correct:

- **Stay at the same index after a removal.** Removing the chunk at \`i\` slides the next items into position \`i\`, and they have not been tried yet. Moving on would skip them. That is why the loop is a \`while\` with \`i\` changed by hand, not a \`for\` loop.
- **Never test the empty list.** It cannot reproduce anything useful, and a check that says "always fails" would otherwise shrink every input to \`[]\`. Testing \`candidate.length > 0\` before \`fails(candidate)\` also keeps the call count right, thanks to \`&&\` stopping early.
- **Repeat single-item passes until nothing changes.** After removing one item, another item may become removable. The result is **1-minimal**: removing any single item makes the bug go away, as the last hidden test checks.

\`slice\` and spread build each candidate as a new array, so \`list\` is never changed, and a \`fails\` that keeps a candidate cannot be surprised by it changing later.

Property-based testing tools do exactly this after they find a failing random input, so the report you read shows \`[3, 7]\` instead of a page of numbers.`,
  alternative: {
    code: `function shrink(list, fails) {
  if (!fails(list)) {
    return null;
  }
  let current = [...list];
  let size = Math.max(1, Math.floor(current.length / 2));
  let changed = true;
  while (size > 1 || changed) {
    changed = false;
    for (let i = 0; i < current.length; ) {
      const rest = current.filter((item, k) => k < i || k >= i + size);
      if (rest.length > 0 && fails(rest)) {
        current = rest;
        changed = true;
      } else {
        i += size;
      }
    }
    if (size > 1) {
      size = Math.floor(size / 2);
      changed = true; // always make at least one pass at the next size
    }
  }
  return current;
}

${DRIVER}`,
    note: "The same method with the stopping rule in the while condition: keep going while chunks are bigger than one item, or while the last pass changed something. filter with an index range builds the candidate without the chunk.",
  },
});
