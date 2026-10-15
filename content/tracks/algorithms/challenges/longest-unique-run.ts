import { defineChallenge } from "@/lib/content/define";

/**
 * 100,000 characters drawn from 20,000 different ones (CJK ideographs, one UTF-16 unit each).
 * Each block of 20,000 in a row is a reordering of the same characters, so runs without a
 * repeat are long, and a solution that restarts at every position does billions of steps.
 * Three planted repeats break the pattern so the answer is not simply the block size.
 */
function longText(): string {
  const codes: number[] = [];
  for (let i = 0; i < 100_000; i += 1) {
    codes.push(0x4e00 + ((i * 7919) % 20_000));
  }
  for (const at of [12_345, 47_000, 81_234]) {
    codes[at] = codes[at - 3]!;
  }
  return (
    String.fromCharCode(...codes.slice(0, 50_000)) + String.fromCharCode(...codes.slice(50_000))
  );
}

/** The expected answer for the generated test, worked out with the sliding window. */
function longestRun(text: string): number {
  const lastSeen = new Map<string, number>();
  let start = 0;
  let best = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!;
    const seen = lastSeen.get(ch);
    if (seen !== undefined && seen >= start) start = seen + 1;
    lastSeen.set(ch, i);
    best = Math.max(best, i - start + 1);
  }
  return best;
}

const LONG_TEXT = longText();

export default defineChallenge({
  id: "longest-unique-run",
  track: "algorithms",
  title: "Longest run without a repeat",
  difficulty: "medium",
  access: "pro",
  concepts: ["sliding-window", "two-pointers", "hash-maps", "map-collection", "big-o"],
  statement: `Write \`longestUniqueRun(text)\` that returns the length of the longest stretch of **consecutive** characters in \`text\` in which no character appears twice.

| Call | Returns | One longest stretch |
| --- | --- | --- |
| \`longestUniqueRun("mississippi")\` | \`3\` | \`"mis"\` |
| \`longestUniqueRun("keyboard")\` | \`8\` | the whole word |
| \`longestUniqueRun("banana bread")\` | \`6\` | \`"na bre"\` |

- Capitals matter, and spaces and punctuation are characters too.
- An empty text gives \`0\`.

Constraints: \`text\` has **up to 100,000 characters**, and they can come from any alphabet, so a stretch without repeats can be thousands of characters long. One hidden test has 100,000 characters drawn from 20,000 different ones. Starting again from every position and walking forward until a repeat takes billions of steps on that test, and Hoist stops any loop that runs for more than 3 seconds. Aim for one pass, O(n).`,
  functionName: "longestUniqueRun",
  starter: `function longestUniqueRun(text) {
  const lastSeen = new Map();
  let start = 0;
  let best = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (lastSeen.has(ch)) {
      start = lastSeen.get(ch) + 1;
    }
    lastSeen.set(ch, i);
    best = Math.max(best, i - start + 1);
  }
  return best;
}
`,
  visibleTests: [
    { args: ["mississippi"], expected: 3 },
    { args: ["keyboard"], expected: 8 },
    { args: ["banana bread"], expected: 6 },
  ],
  hiddenTests: [
    { args: [""], expected: 0, label: "empty text" },
    { args: ["aaaa"], expected: 1, label: "one character repeated" },
    { args: ["abba"], expected: 2, label: "a repeat from before the current stretch" },
    { args: ["road to nowhere"], expected: 7, label: "spaces are characters too" },
    { args: ["abcdeafgh"], expected: 8, label: "the longest stretch starts after a repeat" },
    {
      args: [LONG_TEXT],
      expected: longestRun(LONG_TEXT),
      label:
        "100,000 characters, 20,000 different ones (too slow if you restart at every position)",
    },
  ],
  solution: `function longestUniqueRun(text) {
  const lastSeen = new Map();
  let start = 0;
  let best = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (lastSeen.has(ch) && lastSeen.get(ch) >= start) {
      start = lastSeen.get(ch) + 1;
    }
    lastSeen.set(ch, i);
    best = Math.max(best, i - start + 1);
  }
  return best;
}
`,
  explanation: `The answer is a **window** \`text[start..i]\` that grows to the right one character at a time and only ever moves its left edge forward. That is the [sliding window](/reference/sliding-window) pattern with [two pointers](/reference/two-pointers), \`start\` and \`i\`.

A Map remembers where each character was **last** seen. When \`text[i]\` was seen before **inside** the window, the window must start just after that earlier copy. The starter forgot the "inside the window" part. In \`"abba"\`, at the last \`a\` the window is already \`"b"\` (starting at index 2), but the earlier \`a\` at index 0 sent \`start\` **back** to 1, making \`"bba"\` look repeat-free. The check \`lastSeen.get(ch) >= start\` ignores copies that are already outside the window, so \`start\` never moves backwards.

**Complexity:** each character is visited once, and Map lookups take constant time, so the time is O(n). The Map holds one entry per different character, O(k) memory for k different characters.

Restarting at every position instead costs one walk per start, each up to the length of the longest stretch. On the 100,000-character test with stretches of about 20,000 that is around two billion steps, which is why the window version is needed.`,
  alternative: {
    code: `function longestUniqueRun(text) {
  const inWindow = new Set();
  let start = 0;
  let best = 0;
  for (let i = 0; i < text.length; i += 1) {
    while (inWindow.has(text[i])) {
      inWindow.delete(text[start]);
      start += 1;
    }
    inWindow.add(text[i]);
    best = Math.max(best, inWindow.size);
  }
  return best;
}
`,
    note: "A Set holds the characters in the window. When the next character is already inside, the left edge steps forward, removing characters, until the copy is gone. The inner while loop looks nested, but start only moves forward, so across the whole run it takes at most n steps: still O(n) in total.",
  },
});
