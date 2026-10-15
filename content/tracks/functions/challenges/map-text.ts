import { defineChallenge } from "@/lib/content/define";

const HELPERS = `// Ready-made changes. Leave them as they are.
const toUpper = (char) => char.toUpperCase();
const hideVowels = (char) => ("aeiouAEIOU".includes(char) ? "*" : char);
const doubleUp = (char) => char + char;
const dropSpaces = (char) => (char === " " ? "" : char);
const numbered = (char, position) => char + position;

// The tests call applyRule. Leave it as it is.
function applyRule(text, rule) {
  if (rule === "upper") {
    return mapText(text, toUpper);
  }
  if (rule === "hide-vowels") {
    return mapText(text, hideVowels);
  }
  if (rule === "double") {
    return mapText(text, doubleUp);
  }
  if (rule === "drop-spaces") {
    return mapText(text, dropSpaces);
  }
  return mapText(text, numbered);
}
`;

export default defineChallenge({
  id: "map-text",
  track: "functions",
  title: "Change every character",
  difficulty: "medium",
  access: "pro",
  concepts: ["functions", "callbacks", "higher-order-functions", "loops", "strings"],
  statement: `Write \`mapText(text, change)\`, a function that takes another function as its second argument. It calls \`change\` once for every character of \`text\`, from first to last, and returns all the results joined together.

\`change\` receives **two** arguments: the character, and its position in \`text\` (starting at 0). Whatever it returns goes into the result in that character's place. It may return more than one character, or an empty string.

The starter has five ready-made changes and a function \`applyRule(text, rule)\` that picks one and calls your \`mapText\`. The tests call \`applyRule\`.

| Call | Returns |
| --- | --- |
| \`applyRule("hello", "upper")\` | \`"HELLO"\` |
| \`applyRule("banana", "hide-vowels")\` | \`"b*n*n*"\` |
| \`applyRule("ab", "double")\` | \`"aabb"\` |
| \`applyRule("abc", "numbered")\` | \`"a0b1c2"\` |`,
  functionName: "applyRule",
  starter: `function mapText(text, change) {
  // 1. Start with an empty result.
  // 2. For each character, call change with the character and its position.
  // 3. Add whatever change returns to the result.
  return text;
}

${HELPERS}`,
  visibleTests: [
    { args: ["hello", "upper"], expected: "HELLO" },
    { args: ["banana", "hide-vowels"], expected: "b*n*n*" },
    { args: ["ab", "double"], expected: "aabb" },
  ],
  hiddenTests: [
    { args: ["abc", "numbered"], expected: "a0b1c2", label: "change also receives the position" },
    { args: ["", "double"], expected: "", label: "empty text" },
    { args: ["a b c", "drop-spaces"], expected: "abc", label: "a change can remove a character" },
    { args: ["Hoist", "hide-vowels"], expected: "H**st", label: "capital and small vowels" },
    { args: ["x", "double"], expected: "xx", label: "one character" },
    { args: ["Mixed Case", "upper"], expected: "MIXED CASE", label: "a space stays a space" },
  ],
  solution: `function mapText(text, change) {
  let result = "";
  for (let i = 0; i < text.length; i++) {
    result = result + change(text[i], i);
  }
  return result;
}

${HELPERS}`,
  explanation: `Inside \`mapText\`, \`change\` is an ordinary parameter that happens to hold a function, so \`change(text[i], i)\` calls whichever function the caller passed in. A function passed in like this is a **callback**, and \`mapText\` is a **higher-order function**.

\`mapText\` does not need to know what the change does. It only promises when to call it (once per character, in order) and with what (the character and its position). That is why one loop serves all five rules.

Passing only the character, \`change(text[i])\`, works for four of the rules. The \`numbered\` rule then receives \`undefined\` as its position and writes \`"aundefinedbundefined..."\`.`,
  alternative: {
    code: `function mapText(text, change, position = 0) {
  if (position >= text.length) {
    return "";
  }
  return change(text[position], position) + mapText(text, change, position + 1);
}

${HELPERS}`,
    note: "A recursive version: change the character at position, then let the same function handle the rest of the text. The default parameter starts the position at 0, so callers still pass only two arguments.",
  },
});
