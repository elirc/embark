import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "permutations-text",
  track: "functions",
  title: "Every arrangement",
  difficulty: "hard",
  access: "pro",
  concepts: ["functions", "recursion", "base-case", "strings", "loops"],
  statement: `The letters \`a\`, \`b\` and \`c\` can be arranged in six orders: \`abc\`, \`acb\`, \`bac\`, \`bca\`, \`cab\` and \`cba\`. Each order is a **permutation**.

Finish the function \`permutations(text)\` so it returns every arrangement of the characters of \`text\`, separated by commas, in this order:

- first all the arrangements that start with the first character of \`text\`, then those that start with the second character, and so on;
- within each group, the remaining characters follow the same rule.

| Call | Returns |
| --- | --- |
| \`permutations("ab")\` | \`"ab,ba"\` |
| \`permutations("abc")\` | \`"abc,acb,bac,bca,cab,cba"\` |
| \`permutations("x")\` | \`"x"\` |

No character appears twice in \`text\`. Empty text gives an empty string.

A helper with two parameters makes this much easier: the part already arranged, and the characters still left to place. When nothing is left, the arranged part is one finished permutation.`,
  functionName: "permutations",
  starter: `function permutations(text) {
  // 1. Base case: with nothing left to place, the arrangement is finished.
  // 2. Otherwise, choose each remaining character in turn to go next.
  // 3. Arrange the characters left after it: the same problem, one smaller.
  // Separate finished arrangements with commas.
  return text;
}
`,
  visibleTests: [
    { args: ["ab"], expected: "ab,ba" },
    { args: ["abc"], expected: "abc,acb,bac,bca,cab,cba" },
    { args: ["x"], expected: "x" },
  ],
  hiddenTests: [
    { args: [""], expected: "", label: "empty text" },
    { args: ["ba"], expected: "ba,ab", label: "the order follows the text as given" },
    { args: ["123"], expected: "123,132,213,231,312,321", label: "digits are characters too" },
    { args: ["a b"], expected: "a b,ab , ab, ba,ba ,b a", label: "a space is a character too" },
    {
      args: ["abcd"],
      expected:
        "abcd,abdc,acbd,acdb,adbc,adcb,bacd,badc,bcad,bcda,bdac,bdca,cabd,cadb,cbad,cbda,cdab,cdba,dabc,dacb,dbac,dbca,dcab,dcba",
      label: "four characters give 24 arrangements",
    },
  ],
  solution: `function arrange(done, left) {
  if (left === "") {
    return done;
  }
  let all = "";
  for (let i = 0; i < left.length; i++) {
    const rest = left.slice(0, i) + left.slice(i + 1);
    const found = arrange(done + left[i], rest);
    all = all === "" ? found : \`\${all},\${found}\`;
  }
  return all;
}

function permutations(text) {
  return arrange("", text);
}
`,
  explanation: `The helper \`arrange(done, left)\` answers a smaller question: "list every way to finish \`done\` using the characters in \`left\`".

- **Base case:** \`left\` is empty, so \`done\` is one complete arrangement.
- **Recursive case:** try each character of \`left\` as the next one. \`left.slice(0, i) + left.slice(i + 1)\` is \`left\` without position \`i\`, and the recursive call lists every way to finish from there.

Looping over \`left\` from the first character to the last is what produces the required order. The results are joined with commas, adding a comma only between two non-empty pieces. For empty text, \`arrange("", "")\` returns \`""\` straight away.

The work grows fast: 4 characters give 24 arrangements, and 10 characters give over three million.`,
  alternative: {
    code: `function permutations(text, done = "") {
  if (text === "") {
    return done;
  }
  let all = "";
  for (let i = 0; i < text.length; i++) {
    const found = permutations(text.slice(0, i) + text.slice(i + 1), done + text[i]);
    all = all === "" ? found : all + "," + found;
  }
  return all;
}
`,
    note: "No helper: a default parameter carries the arranged part. Outside callers pass only the text, so done starts empty, while the recursive calls pass both. The first parameter now means \"characters still to place\".",
  },
});
