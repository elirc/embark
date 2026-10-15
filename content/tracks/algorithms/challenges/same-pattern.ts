import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "same-pattern",
  track: "algorithms",
  title: "Same letter pattern",
  difficulty: "easy",
  access: "pro",
  concepts: ["hash-map", "map-collection", "string", "edge-case"],
  statement: `A word puzzle asks whether two words follow the same **letter pattern**: "egg" and "add" do (one letter, then another letter twice), but "egg" and "ads" do not. Write \`samePattern(a, b)\` that returns \`true\` when you can turn \`a\` into \`b\` by replacing letters, where:

- every copy of a letter is replaced by the **same** letter, and
- two **different** letters are never replaced by the same letter.

A letter may also be "replaced" by itself.

| Call | Returns | Why |
| --- | --- | --- |
| \`samePattern("egg", "add")\` | \`true\` | e→a, g→d |
| \`samePattern("foo", "bar")\` | \`false\` | o would need to become both a and r |
| \`samePattern("ab", "aa")\` | \`false\` | a and b would both become a |

Words of different lengths never match. Capitals count as different letters, and any character (a space, a digit) counts as a letter here. Words have up to 1,000 characters. One pass with two \`Map\`s is enough.`,
  functionName: "samePattern",
  starter: `function samePattern(a, b) {
  // 1. Different lengths: false.
  // 2. Walk both words together. Remember, in one Map, which letter of b each
  //    letter of a became, and in a second Map, which letter of a each letter of b came from.
  // 3. Any disagreement with what you remembered: false.
  // This only checks one direction, so two letters can share a replacement.
  if (a.length !== b.length) {
    return false;
  }
  const becomes = new Map();
  for (let i = 0; i < a.length; i++) {
    if (becomes.has(a[i]) && becomes.get(a[i]) !== b[i]) {
      return false;
    }
    becomes.set(a[i], b[i]);
  }
  return true;
}
`,
  visibleTests: [
    { args: ["egg", "add"], expected: true },
    { args: ["foo", "bar"], expected: false },
    { args: ["ab", "aa"], expected: false },
  ],
  hiddenTests: [
    { args: ["", ""], expected: true, label: "two empty words" },
    { args: ["abc", "ab"], expected: false, label: "different lengths" },
    { args: ["paper", "title"], expected: true, label: "a longer match" },
    { args: ["abba", "dogd"], expected: false, label: "the pattern breaks at the end" },
    { args: ["abc", "abc"], expected: true, label: "every letter replaced by itself" },
    { args: ["Aa", "bb"], expected: false, label: "capitals are different letters" },
    { args: ["a b", "x y"], expected: true, label: "a space counts as a letter" },
    { args: ["badc", "baba"], expected: false, label: "two letters would share one replacement" },
  ],
  solution: `function samePattern(a, b) {
  if (a.length !== b.length) {
    return false;
  }
  const forward = new Map(); // letter of a -> letter of b
  const backward = new Map(); // letter of b -> letter of a
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    const y = b[i];
    if (forward.has(x) && forward.get(x) !== y) {
      return false;
    }
    if (backward.has(y) && backward.get(y) !== x) {
      return false;
    }
    forward.set(x, y);
    backward.set(y, x);
  }
  return true;
}
`,
  explanation: `The rules ask for a **one-to-one** match between letters, and checking it needs two directions:

- \`forward\` makes sure each letter of \`a\` always becomes the same letter of \`b\` ("foo" and "bar" fail: \`o\` would become \`a\` and then \`r\`).
- \`backward\` makes sure no letter of \`b\` is used for two different letters of \`a\` ("ab" and "aa" fail: \`a\` and \`b\` would both become \`a\`).

The starter only has the first Map, which is the classic half-solution: it passes "foo"/"bar" but wrongly accepts "ab"/"aa" and "badc"/"baba".

Each character is looked at once, and Map lookups take one step: **O(n)** time, with memory for at most one entry per different character.

This property has a name in maths, **isomorphism** (same shape), and the same two-map check works for any pair of sequences, not only words.`,
  alternative: {
    code: `function samePattern(a, b) {
  if (a.length !== b.length) {
    return false;
  }
  const firstSeenA = new Map();
  const firstSeenB = new Map();
  for (let i = 0; i < a.length; i++) {
    if (!firstSeenA.has(a[i])) {
      firstSeenA.set(a[i], i);
    }
    if (!firstSeenB.has(b[i])) {
      firstSeenB.set(b[i], i);
    }
    if (firstSeenA.get(a[i]) !== firstSeenB.get(b[i])) {
      return false;
    }
  }
  return true;
}
`,
    note: "Describe each word by where each of its letters first appeared: \"egg\" and \"add\" both read as 0, 1, 1. Two words have the same pattern exactly when those descriptions agree at every position.",
  },
});
