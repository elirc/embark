import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "wrap-lines",
  track: "decisions-and-loops",
  title: "Wrap text to a width",
  difficulty: "hard",
  access: "pro",
  concepts: ["for-loops", "if-statements", "strings", "accumulators", "string-length"],
  statement: `A narrow screen can only show \`width\` characters on a line, so long text is **wrapped**: words fill a line until the next one would not fit, and then a new line starts. Words are never split.

Finish the function \`wrapText(text, width)\` so it returns the wrapped text, with a line break \`"\\n"\` between lines.

| Call | Returns |
| --- | --- |
| \`wrapText("the quick brown fox", 10)\` | \`"the quick\\nbrown fox"\` |
| \`wrapText("a b c d", 3)\` | \`"a b\\nc d"\` |
| \`wrapText("hello", 5)\` | \`"hello"\` |

- Words in \`text\` are separated by single spaces, with no spaces at the start or end.
- Within a line, words are separated by one space, and that space counts towards the width. A line may be **exactly** \`width\` long.
- No word is longer than \`width\`. Empty text gives an empty string.

For \`"the quick brown fox"\` in 10: \`"the quick"\` is 9 characters, and adding \`" brown"\` would make 15, so \`brown\` starts a new line.`,
  functionName: "wrapText",
  starter: `function wrapText(text, width) {
  let result = "";
  let line = "";
  let word = "";
  // 1. Collect characters into word until you reach a space or the end.
  // 2. When a word ends, add it to line if it fits; otherwise move line
  //    into result with a "\\n" and start a new line with the word.
  // 3. At the end, add the last line.
  return text;
}
`,
  visibleTests: [
    { args: ["the quick brown fox", 10], expected: "the quick\nbrown fox" },
    { args: ["a b c d", 3], expected: "a b\nc d" },
    { args: ["hello", 5], expected: "hello" },
  ],
  hiddenTests: [
    { args: ["", 4], expected: "", label: "empty text" },
    { args: ["one two three", 100], expected: "one two three", label: "everything fits on one line" },
    { args: ["one two three", 5], expected: "one\ntwo\nthree", label: "every word on its own line" },
    { args: ["ab cd ef", 5], expected: "ab cd\nef", label: "a line exactly full" },
    { args: ["I am", 4], expected: "I am", label: "the whole text is exactly the width" },
    {
      args: ["a bb ccc dddd", 6],
      expected: "a bb\nccc\ndddd",
      label: "words of growing length",
    },
  ],
  solution: `function wrapText(text, width) {
  let result = "";
  let line = "";
  let word = "";
  for (let i = 0; i <= text.length; i++) {
    if (i < text.length && text[i] !== " ") {
      word = word + text[i];
      continue;
    }
    // A word has just ended: at a space, or at the end of the text.
    if (line === "") {
      line = word;
    } else if (line.length + 1 + word.length <= width) {
      line = line + " " + word;
    } else {
      result = result + line + "\\n";
      line = word;
    }
    word = "";
  }
  return result + line;
}
`,
  explanation: `The loop goes one step **past** the end (\`i <= text.length\`), so the end of the text counts as the end of the last word, just like a space. Without that, the last word would never be placed.

When a word ends, there are three cases:

- the line is empty: the word starts it;
- the line plus a space plus the word fits: add them;
- otherwise: the line is finished, so it moves into \`result\` with a \`"\\n"\`, and the word starts the next line.

The comparison is \`<=\`, because a line may be exactly \`width\` long. Using \`<\` breaks \`"ab cd ef"\` into three lines in a width of 5. And \`result + line\` at the end adds the last line, which never gets a line break after it.`,
  alternative: {
    code: `function wrapText(text, width) {
  let result = "";
  let line = "";
  let start = 0;
  while (start < text.length) {
    let end = text.indexOf(" ", start);
    if (end === -1) {
      end = text.length;
    }
    const word = text.slice(start, end);
    if (line === "") {
      line = word;
    } else if ((line + " " + word).length <= width) {
      line = line + " " + word;
    } else {
      result = result + line + "\\n";
      line = word;
    }
    start = end + 1;
  }
  return result + line;
}
`,
    note: "Jump a whole word at a time: indexOf(\" \", start) finds the next space after start (its second argument says where to begin looking), and slice cuts the word out. -1 means the last word runs to the end of the text.",
  },
});
