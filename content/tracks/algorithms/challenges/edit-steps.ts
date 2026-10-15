import { defineChallenge } from "@/lib/content/define";

/** The driver's big words: \`size\` letters from a to d, from two different seeds. */
function bigWord(size: number, seed: number): string {
  let x = seed;
  let s = "";
  for (let i = 0; i < size; i += 1) {
    x = (x * 75 + 74) % 65_537;
    s += "abcd"[x % 4];
  }
  return s;
}

function distance(a: string, b: string): number {
  const d: number[][] = [];
  for (let i = 0; i <= a.length; i += 1) {
    d.push(new Array<number>(b.length + 1).fill(0));
    d[i]![0] = i;
  }
  for (let j = 0; j <= b.length; j += 1) d[0]![j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const same = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + same);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, d[i - 2]![j - 2]! + 1);
      }
      d[i]![j] = best;
    }
  }
  return d[a.length]![b.length]!;
}

const DRIVER = `// The tests call typoReport. Leave it as it is.
// a and b are words, or a is { size } (and b is null): two big words of that many
// letters from a to d, built here from two different seeds.
function typoReport(a, b) {
  if (typeof a === "string") {
    return typoDistance(a, b);
  }
  const make = (seed) => {
    let x = seed;
    let word = "";
    for (let i = 0; i < a.size; i++) {
      x = (x * 75 + 74) % 65537;
      word += "abcd"[x % 4];
    }
    return word;
  };
  return typoDistance(make(1), make(2));
}
`;

export default defineChallenge({
  id: "edit-steps",
  track: "algorithms",
  title: "How many typos apart?",
  difficulty: "hard",
  access: "pro",
  concepts: ["dynamic-programming", "recursion", "nested-loop", "time-complexity", "string"],
  statement: `A spell checker suggests words that are only a few typos away from what was typed. Write \`typoDistance(a, b)\` that returns the fewest **steps** that turn word \`a\` into word \`b\`, where a step is one of:

- **insert** one character;
- **delete** one character;
- **replace** one character with another;
- **swap** two characters that are next to each other (\`"teh"\` to \`"the"\` is one step).

One rule keeps this well defined: once two characters have been swapped, neither of them is edited again, and nothing is inserted between them.

| Call | Returns |
| --- | --- |
| \`typoDistance("teh", "the")\` | \`1\` |
| \`typoDistance("kitten", "sitting")\` | \`3\` |
| \`typoDistance("", "abc")\` | \`3\` |

Constraints: words have up to 1,500 characters. Trying every sequence of steps (for example, recursion that tries all four steps at every position) is exponential. Use a table instead, which takes O(n × m) time: \`d[i][j]\` is the distance between the first \`i\` characters of \`a\` and the first \`j\` characters of \`b\`.

- \`d[i][0] = i\` and \`d[0][j] = j\` (delete or insert everything).
- Otherwise \`d[i][j]\` is the smallest of: \`d[i - 1][j] + 1\` (delete), \`d[i][j - 1] + 1\` (insert), \`d[i - 1][j - 1]\` plus \`0\` if the two last characters are equal or \`1\` if not (replace).
- And if \`i\` and \`j\` are both at least 2, and the last two characters of each are the same pair in swapped order, also \`d[i - 2][j - 2] + 1\` (swap).

The starter includes \`typoReport(a, b)\`, which passes two words to your function, or builds two big ones. The tests call \`typoReport\`.`,
  functionName: "typoReport",
  starter: `function typoDistance(a, b) {
  // 1. Make a table with a.length + 1 rows and b.length + 1 columns.
  // 2. Fill row 0 and column 0.
  // 3. Fill the rest row by row with the rules above; the answer is in the
  //    bottom right corner.
  // This counts positions where the letters differ, plus the difference in
  // length, which ignores inserts in the middle and swaps.
  let steps = Math.abs(a.length - b.length);
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    if (a[i] !== b[i]) {
      steps++;
    }
  }
  return steps;
}

${DRIVER}`,
  visibleTests: [
    { args: ["teh", "the"], expected: 1 },
    { args: ["kitten", "sitting"], expected: 3 },
    { args: ["", "abc"], expected: 3 },
  ],
  hiddenTests: [
    { args: ["same", "same"], expected: 0, label: "identical words" },
    { args: ["abc", ""], expected: 3, label: "delete everything" },
    { args: ["ab", "ba"], expected: 1, label: "one swap" },
    { args: ["abcdef", "badcfe"], expected: 3, label: "three swaps in a row" },
    { args: ["ca", "abc"], expected: 3, label: "a swapped pair cannot be edited again" },
    { args: ["flaw", "lawn"], expected: 2, label: "a delete at the front and an insert at the end" },
    { args: ["Hello", "hello"], expected: 1, label: "capitals are different characters" },
    { args: [{ size: 1_500 }, null], expected: distance(bigWord(1_500, 1), bigWord(1_500, 2)), label: "two words of 1,500 letters" },
  ],
  solution: `function typoDistance(a, b) {
  const d = [];
  for (let i = 0; i <= a.length; i++) {
    d.push(new Array(b.length + 1).fill(0));
    d[i][0] = i;
  }
  for (let j = 0; j <= b.length; j++) {
    d[0][j] = j;
  }
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const replaceCost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + replaceCost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, d[i - 2][j - 2] + 1);
      }
      d[i][j] = best;
    }
  }
  return d[a.length][b.length];
}

${DRIVER}`,
  explanation: `The table works because every answer is built from answers to **smaller** questions. Think about the last character of each word. The cheapest way to finish must end with one of: deleting \`a\`'s last character, inserting \`b\`'s last character, replacing one with the other (free if they are already equal), or swapping the last two. Each choice leaves a smaller pair of prefixes, whose best distance is already in the table. Taking the smallest option gives \`d[i][j]\`.

Filling the table row by row means every cell it needs is ready when it is reached. That is \`(n + 1) × (m + 1)\` cells, each a constant amount of work: **O(n × m)**, about 2.25 million cells for two words of 1,500 letters. The plain recursive version asks the same smaller questions over and over, an exponential number of times. Storing each answer once is called **dynamic programming**.

The swap rule explains the \`"ca"\` to \`"abc"\` test. Swapping to \`"ac"\` and then inserting \`b\` between the swapped letters would take 2 steps, but the rule forbids editing a swapped pair again, so the answer is 3. This version is called the **optimal string alignment** distance; spell checkers use it because a single typing slip often swaps two neighbouring keys.

The starter compares letters by position, so one inserted character makes every later letter look wrong.`,
  alternative: {
    code: `function typoDistance(a, b) {
  // Keep only three rows of the table: two rows back (for swaps), the previous row and the current one.
  let twoBack = null;
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      const replaceCost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + replaceCost);
      if (twoBack !== null && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, twoBack[j - 2] + 1);
      }
      current.push(best);
    }
    twoBack = previous;
    previous = current;
  }
  return previous[b.length];
}

${DRIVER}`,
    note: "Each row of the table only needs the two rows above it, so keep three rows instead of the whole table. Same O(n × m) time, but O(m) memory instead of O(n × m).",
  },
});
