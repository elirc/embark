import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "letter-palindrome",
  track: "functions",
  title: "Palindrome, letters only",
  difficulty: "hard",
  access: "pro",
  concepts: ["functions", "recursion", "base-case", "strings", "conditionals"],
  statement: `A palindrome reads the same forwards and backwards. Write \`isPalindrome(text)\` so it returns \`true\` when the **letters** of \`text\` form a palindrome and \`false\` otherwise. Capitals do not matter, and anything that is not a letter (spaces, punctuation, digits) is skipped.

| Call | Returns |
| --- | --- |
| \`isPalindrome("Top spot!")\` | \`true\` (t-o-p-s-p-o-t) |
| \`isPalindrome("Kayak")\` | \`true\` |
| \`isPalindrome("Hoist")\` | \`false\` |

Solve it with recursion. Look at the two ends of the text:

- If either end is not a letter, drop it and check the rest.
- If both ends are letters and they differ (ignoring capitals), the answer is \`false\`.
- If they match, check what lies between them.

Text with fewer than two characters is always a palindrome. The starter gives you \`isLetter(char)\`, which returns \`true\` for a letter.`,
  functionName: "isPalindrome",
  starter: `const isLetter = (char) => char.toLowerCase() !== char.toUpperCase();

function isPalindrome(text) {
  // Base case: fewer than two characters.
  // Skip a non-letter at either end, then compare the first and last letters.
  return false;
}
`,
  visibleTests: [
    { args: ["Top spot!"], expected: true },
    { args: ["Kayak"], expected: true },
    { args: ["Hoist"], expected: false },
  ],
  hiddenTests: [
    { args: [""], expected: true, label: "empty text" },
    { args: ["!?"], expected: true, label: "no letters at all" },
    { args: ["Pup, pup!"], expected: true, label: "punctuation in the middle and at the end" },
    { args: ["Ab, cd, BA"], expected: false, label: "matching ends, a mismatch inside" },
    { args: ["Level 1 level"], expected: true, label: "digits are skipped too" },
    { args: ["Almost a palindrome"], expected: false, label: "a longer sentence" },
  ],
  solution: `const isLetter = (char) => char.toLowerCase() !== char.toUpperCase();

function isPalindrome(text) {
  if (text.length < 2) {
    return true;
  }
  const first = text[0];
  const last = text[text.length - 1];
  if (!isLetter(first)) {
    return isPalindrome(text.slice(1));
  }
  if (!isLetter(last)) {
    return isPalindrome(text.slice(0, -1));
  }
  if (first.toLowerCase() !== last.toLowerCase()) {
    return false;
  }
  return isPalindrome(text.slice(1, -1));
}
`,
  explanation: `Every call makes the text shorter, by one or two characters, so the calls always reach the base case: text of length 0 or 1, which is a palindrome.

There are three recursive cases and one early answer:

1. The first character is not a letter: check \`text.slice(1)\`, everything but the first.
2. The last character is not a letter: check \`text.slice(0, -1)\`, everything but the last.
3. Both are letters and they differ, ignoring capitals: return \`false\` straight away. Nothing inside can fix a mismatch at the ends.
4. Both are letters and they match: check \`text.slice(1, -1)\`, the part between them.

\`isLetter\` works because only letters have different capital and small forms; for \`"!"\` or \`"1"\`, both forms are the same character. Using the helper keeps \`isPalindrome\` short and readable.`,
  alternative: {
    code: `const isLetter = (char) => char.toLowerCase() !== char.toUpperCase();

function isPalindrome(text) {
  let left = 0;
  let right = text.length - 1;
  while (left < right) {
    if (!isLetter(text[left])) {
      left++;
    } else if (!isLetter(text[right])) {
      right--;
    } else if (text[left].toLowerCase() !== text[right].toLowerCase()) {
      return false;
    } else {
      left++;
      right--;
    }
  }
  return true;
}
`,
    note: "The same idea with a loop and two positions that walk towards each other. It makes no new strings and uses no call stack, so it suits very long texts; the recursive version mirrors the rule more directly.",
  },
});
