import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "caesar-shift",
  track: "decisions-and-loops",
  title: "Shift the letters",
  difficulty: "hard",
  access: "pro",
  concepts: ["for-loops", "if-statements", "remainder", "strings", "indexes"],
  statement: `One of the oldest ways to hide a message is to move every letter a fixed number of places along the alphabet. With a shift of 1, \`a\` becomes \`b\`, \`b\` becomes \`c\`, and \`z\` wraps round to \`a\`. A negative shift moves letters backwards, which turns a hidden message back into the original.

Finish the function \`shiftLetters(text, amount)\` so it returns \`text\` with every letter shifted by \`amount\` places.

| Call | Returns |
| --- | --- |
| \`shiftLetters("abc", 1)\` | \`"bcd"\` |
| \`shiftLetters("xyz", 3)\` | \`"abc"\` |
| \`shiftLetters("Hello, World!", 5)\` | \`"Mjqqt, Btwqi!"\` |

- Capital letters stay capital and small letters stay small.
- Anything that is not one of the 26 letters (spaces, digits, punctuation) stays as it is.
- \`amount\` is a whole number and can be negative or larger than 26.

A string of the alphabet, \`"abcdefghijklmnopqrstuvwxyz"\`, and \`indexOf\` turn a letter into a position and back.`,
  functionName: "shiftLetters",
  starter: `function shiftLetters(text, amount) {
  const lower = "abcdefghijklmnopqrstuvwxyz";
  const upper = lower.toUpperCase();
  let result = "";
  // 1. Turn amount into a shift between 0 and 25.
  // 2. For each character, find it in lower or upper.
  // 3. Add the shifted letter, or the character itself if it is not a letter.
  return text;
}
`,
  visibleTests: [
    { args: ["abc", 1], expected: "bcd" },
    { args: ["xyz", 3], expected: "abc" },
    { args: ["Hello, World!", 5], expected: "Mjqqt, Btwqi!" },
  ],
  hiddenTests: [
    { args: ["", 4], expected: "", label: "an empty message" },
    { args: ["abc", 0], expected: "abc", label: "no shift" },
    { args: ["bcd", -1], expected: "abc", label: "shifting backwards" },
    { args: ["Mjqqt", -5], expected: "Hello", label: "undoing a shift" },
    { args: ["abc", -27], expected: "zab", label: "backwards by more than a whole alphabet" },
    { args: ["Zebra", 26], expected: "Zebra", label: "a full turn changes nothing" },
    { args: ["a1 b2", 53], expected: "b1 c2", label: "two full turns and one more" },
  ],
  solution: `function shiftLetters(text, amount) {
  const lower = "abcdefghijklmnopqrstuvwxyz";
  const upper = lower.toUpperCase();
  const shift = ((amount % 26) + 26) % 26;
  let result = "";
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const small = lower.indexOf(char);
    const big = upper.indexOf(char);
    if (small !== -1) {
      result = result + lower[(small + shift) % 26];
    } else if (big !== -1) {
      result = result + upper[(big + shift) % 26];
    } else {
      result = result + char;
    }
  }
  return result;
}
`,
  explanation: `Three steps make it work.

1. **One shift for every amount.** Shifting by 27 is the same as shifting by 1, and shifting by -1 is the same as shifting by 25. \`((amount % 26) + 26) % 26\` turns any whole number into that matching shift between 0 and 25. A plain \`amount % 26\` stays negative for negative amounts, and \`lower[-1]\` is \`undefined\`.
2. **Letter to position and back.** \`indexOf\` finds the letter's position in the alphabet string (or \`-1\` when it is not there). Adding the shift and taking \`% 26\` wraps past \`z\` back to \`a\`.
3. **Two alphabets.** Searching the capitals separately keeps capitals capital. Everything else is copied unchanged.`,
  alternative: {
    code: `function shiftLetters(text, amount) {
  const lower = "abcdefghijklmnopqrstuvwxyz";
  const twice = lower + lower;
  const shift = ((amount % 26) + 26) % 26;
  let result = "";
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const position = lower.indexOf(char.toLowerCase());
    if (position === -1) {
      result = result + char;
    } else if (char === char.toLowerCase()) {
      result = result + twice[position + shift];
    } else {
      result = result + twice[position + shift].toUpperCase();
    }
  }
  return result;
}
`,
    note: "Writing the alphabet twice means position + shift never runs off the end (it is at most 25 + 25), so no % is needed per letter. One alphabet serves both cases: compare the character with its lower-case form to tell whether it was a capital.",
  },
});
