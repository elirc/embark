import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "reverse-words",
  track: "algorithms",
  title: "Reverse the words",
  difficulty: "easy",
  access: "pro",
  concepts: ["strings", "arrays", "split-and-join", "string-scanning"],
  statement: `A voice assistant reads notes back to you, and one of its games is saying a sentence backwards, word by word. Write \`reverseWords(sentence)\` that returns the words of \`sentence\` in reverse order.

- A **word** is a run of characters that are not spaces. Punctuation belongs to the word it touches: \`"wait,"\` is one word.
- In the result, words are separated by exactly **one** space.
- Spaces at the start or end, and extra spaces between words, are dropped.
- The sentence only ever contains the space character, never tabs or line breaks.

| Call | Returns |
| --- | --- |
| \`reverseWords("pack the tent first")\` | \`"first tent the pack"\` |
| \`reverseWords("  rain   or shine ")\` | \`"shine or rain"\` |
| \`reverseWords("")\` | \`""\` |

Constraints: \`sentence\` has at most 10,000 characters. The letters inside each word keep their order.`,
  functionName: "reverseWords",
  starter: `function reverseWords(sentence) {
  return sentence.split(" ").reverse().join(" ");
}
`,
  visibleTests: [
    { args: ["pack the tent first"], expected: "first tent the pack" },
    { args: ["  rain   or shine "], expected: "shine or rain" },
  ],
  hiddenTests: [
    { args: [""], expected: "", label: "an empty sentence" },
    { args: ["solo"], expected: "solo", label: "a single word" },
    { args: ["     "], expected: "", label: "only spaces" },
    { args: ["wait, what?"], expected: "what? wait,", label: "punctuation stays with its word" },
    { args: ["a b c d e"], expected: "e d c b a", label: "one-letter words" },
  ],
  solution: `function reverseWords(sentence) {
  const words = sentence.split(" ").filter((word) => word !== "");
  return words.reverse().join(" ");
}
`,
  explanation: `Split, clean, reverse, join: four steps, each one a method call.

\`split(" ")\` cuts the text at **every** single space. Two spaces in a row have nothing between them, so they give an empty string \`""\`, and a space at the start or end gives one too. That is why the starter kept the extra spaces: \`"  rain   or shine "\` splits into \`["", "", "rain", "", "", "or", "shine", ""]\`, and joining that back gives the gaps back.

\`filter((word) => word !== "")\` keeps only the real words. \`reverse()\` turns the array round (it changes the array it is called on, which is fine here because \`words\` is a new array that nobody else uses), and \`join(" ")\` puts exactly one space between neighbours.

**Complexity:** every step walks the text or the word list once, so the time is O(n) for a sentence of n characters, and the extra memory is O(n) for the array of words.`,
  alternative: {
    code: `function reverseWords(sentence) {
  const words = [];
  let end = sentence.length;
  for (let i = sentence.length - 1; i >= -1; i -= 1) {
    if (i === -1 || sentence[i] === " ") {
      if (end > i + 1) {
        words.push(sentence.slice(i + 1, end));
      }
      end = i;
    }
  }
  return words.join(" ");
}
`,
    note: "Scan from the right end. end marks where the current word stops; each space (or the position before the start) closes a word, and slice copies it out. Words are found last-first, so they are already in reverse order. Still O(n), with no split, filter or reverse.",
  },
});
