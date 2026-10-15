import { defineChallenge } from "@/lib/content/define";

/** The driver's big text: 99,999 letters from a to y, then a single z. */
function bigText(size: number): string {
  let x = 7;
  let s = "";
  for (let i = 0; i < size - 1; i += 1) {
    x = (x * 75 + 74) % 65_537;
    s += String.fromCharCode(97 + (x % 25));
  }
  return `${s}z`;
}

function cover(text: string, need: string): string {
  const want = new Map<string, number>();
  for (const ch of need) want.set(ch, (want.get(ch) ?? 0) + 1);
  const have = new Map<string, number>();
  let missing = need.length;
  let best: [number, number] | null = null;
  let left = 0;
  for (let right = 0; right < text.length; right += 1) {
    const ch = text[right]!;
    if (want.has(ch)) {
      have.set(ch, (have.get(ch) ?? 0) + 1);
      if (have.get(ch)! <= want.get(ch)!) missing -= 1;
    }
    while (missing === 0) {
      if (best === null || right - left + 1 < best[1] - best[0]) best = [left, right + 1];
      const out = text[left]!;
      if (want.has(out)) {
        have.set(out, have.get(out)! - 1);
        if (have.get(out)! < want.get(out)!) missing += 1;
      }
      left += 1;
    }
  }
  return best === null ? "" : text.slice(best[0], best[1]);
}

const BIG = bigText(100_000);

const DRIVER = `// The tests call coverReport. Leave it as it is.
// text is a string, or { size }: a big text built here from the letters a to y,
// with a single z as its very last letter.
function coverReport(text, need) {
  let full = text;
  if (typeof text !== "string") {
    let x = 7;
    const letters = [];
    for (let i = 0; i < text.size - 1; i++) {
      x = (x * 75 + 74) % 65537;
      letters.push(String.fromCharCode(97 + (x % 25)));
    }
    full = letters.join("") + "z";
  }
  return shortestCover(full, need);
}
`;

export default defineChallenge({
  id: "shortest-cover-window",
  track: "algorithms",
  title: "The shortest stretch with every letter",
  difficulty: "hard",
  access: "pro",
  concepts: ["sliding-window", "two-pointers", "hash-map", "frequency-count", "time-complexity"],
  statement: `Write \`shortestCover(text, need)\` that returns the **shortest** stretch of consecutive characters in \`text\` that contains every character of \`need\`, at least as many times as \`need\` has it. If several stretches are equally short, return the one that starts first. If there is none (or \`need\` is empty), return \`""\`.

| Call | Returns |
| --- | --- |
| \`shortestCover("adobecodebanc", "abc")\` | \`"banc"\` |
| \`shortestCover("aabbcc", "abbc")\` | \`"abbc"\` |
| \`shortestCover("hello", "hz")\` | \`""\` |

Capitals matter, and repeated characters in \`need\` must all be covered: \`"aa"\` needs two \`a\`s.

Constraints: \`text\` has up to 100,000 characters and \`need\` up to 1,000. Growing a stretch from every possible start is O(n²): one hidden test has 100,000 letters where the only \`z\` is the very last one, so every start would scan to the end. Aim for **O(n + m)** with a sliding window:

1. Count what \`need\` asks for in a \`Map\`, and keep a number \`missing\`: how many characters the window still lacks.
2. Move the right edge one character at a time, updating the counts.
3. Whenever nothing is missing, record the window if it is the shortest so far, then move the left edge forward until something is missing again.

The starter includes \`coverReport(text, need)\`, which passes the text to your function, or builds the big one. The tests call \`coverReport\`.`,
  functionName: "coverReport",
  starter: `function shortestCover(text, need) {
  // 1. Count need into a Map; missing starts at need.length.
  // 2. Grow the window on the right; a character only reduces missing while
  //    the window has fewer of it than need asks for.
  // 3. While missing is 0: record the window if shorter (strictly), then shrink
  //    from the left; removing a needed character may make missing go up.
  // This only checks that each character appears once, and only tries windows
  // that start where the first needed character is.
  const start = [...text].findIndex((ch) => need.includes(ch));
  if (start === -1) {
    return "";
  }
  for (let end = start + 1; end <= text.length; end++) {
    const window = text.slice(start, end);
    if ([...need].every((ch) => window.includes(ch))) {
      return window;
    }
  }
  return "";
}

${DRIVER}`,
  visibleTests: [
    { args: ["adobecodebanc", "abc"], expected: "banc" },
    { args: ["aabbcc", "abbc"], expected: "abbc" },
    { args: ["hello", "hz"], expected: "" },
  ],
  hiddenTests: [
    { args: ["anything", ""], expected: "", label: "nothing needed" },
    { args: ["", "a"], expected: "", label: "an empty text" },
    { args: ["a", "aa"], expected: "", label: "not enough copies" },
    { args: ["xaxbxax", "ab"], expected: "axb", label: "the first of two equally short stretches" },
    { args: ["Aaa", "A"], expected: "A", label: "capitals are different characters" },
    { args: ["cabwefgewcwaefgcf", "cae"], expected: "cwae", label: "the shortest stretch is near the end" },
    { args: [{ size: 100_000 }, "zya"], expected: cover(BIG, "zya"), label: "100,000 letters, the only z at the end (too slow at O(n²))" },
  ],
  solution: `function shortestCover(text, need) {
  if (need === "") {
    return "";
  }
  const want = new Map();
  for (const ch of need) {
    want.set(ch, (want.get(ch) ?? 0) + 1);
  }
  const have = new Map();
  let missing = need.length;
  let bestStart = 0;
  let bestLength = Infinity;
  let left = 0;
  for (let right = 0; right < text.length; right++) {
    const ch = text[right];
    if (want.has(ch)) {
      have.set(ch, (have.get(ch) ?? 0) + 1);
      if (have.get(ch) <= want.get(ch)) {
        missing--;
      }
    }
    while (missing === 0) {
      if (right - left + 1 < bestLength) {
        bestStart = left;
        bestLength = right - left + 1;
      }
      const out = text[left];
      if (want.has(out)) {
        have.set(out, have.get(out) - 1);
        if (have.get(out) < want.get(out)) {
          missing++;
        }
      }
      left++;
    }
  }
  return bestLength === Infinity ? "" : text.slice(bestStart, bestStart + bestLength);
}

${DRIVER}`,
  explanation: `A **sliding window** keeps two edges, \`left\` and \`right\`, that only ever move forward. The window grows on the right until it covers everything, then shrinks on the left for as long as it still does. Each character enters the window once and leaves it once, so the whole scan is **O(n)** steps, plus O(m) to count \`need\`.

The \`missing\` counter is the clever part. Checking "does the window cover \`need\`?" by comparing every count would cost O(m) per step. Instead:

- adding a character reduces \`missing\` only while the window has **no more** of it than \`need\` asks for (a third \`a\` when you need two does not help);
- removing a character increases \`missing\` only when its count drops **below** what is needed.

So \`missing === 0\` means "the window covers everything", in one comparison.

Each time the window covers \`need\`, it is the shortest covering window that **ends** at \`right\` by the time the shrinking stops; recording it with a strict \`<\` keeps the earliest of equally short windows.

The starter tries only one start and treats \`need\` as a set of characters, so \`"abbc"\` (two \`b\`s) and \`"banc"\` (a later start) both go wrong. Growing a window from every start would fix the answers but not the speed: with the only \`z\` at the very end, each of 100,000 starts scans all the way there.`,
  alternative: {
    code: `function shortestCover(text, need) {
  if (need === "") {
    return "";
  }
  const debt = new Map(); // how many more of each character the window needs (can go below 0)
  for (const ch of need) {
    debt.set(ch, (debt.get(ch) ?? 0) + 1);
  }
  let owing = need.length;
  let best = "";
  let left = 0;
  for (let right = 0; right < text.length; right++) {
    const ch = text[right];
    if (debt.has(ch)) {
      if (debt.get(ch) > 0) {
        owing--;
      }
      debt.set(ch, debt.get(ch) - 1);
    }
    if (owing > 0) {
      continue;
    }
    // Drop characters from the left that the window has more of than it needs.
    while (!debt.has(text[left]) || debt.get(text[left]) < 0) {
      if (debt.has(text[left])) {
        debt.set(text[left], debt.get(text[left]) + 1);
      }
      left++;
    }
    if (best === "" || right - left + 1 < best.length) {
      best = text.slice(left, right + 1);
    }
  }
  return best;
}

${DRIVER}`,
    note: "One Map of what the window still owes, allowed to go negative for spare copies. Once nothing is owed, the window stays covering for good; each step just trims spare characters from the left and compares lengths, so the left edge never has to step past a needed character.",
  },
});
