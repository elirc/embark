import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "vowel-count",
  track: "decisions-and-loops",
  title: "Count the vowels",
  difficulty: "medium",
  access: "pro",
  concepts: ["for-loops", "counters", "strings", "string-methods", "if-statements"],
  statement: `Finish the function \`countVowels(text)\` so it returns how many vowels the text contains. The vowels are \`a\`, \`e\`, \`i\`, \`o\` and \`u\`, in capitals or small letters. \`y\` does not count.

| Call | Returns |
| --- | --- |
| \`countVowels("banana")\` | \`3\` |
| \`countVowels("SKY")\` | \`0\` |
| \`countVowels("Open Door")\` | \`4\` |

Spaces, digits and punctuation are never vowels. Two string methods may help: \`toLowerCase()\`, and \`includes\`, which tells you whether one string contains another: \`"aeiou".includes("e")\` is \`true\`.`,
  functionName: "countVowels",
  starter: `function countVowels(text) {
  let count = 0;
  // Look at each character and count the vowels.
  return count;
}
`,
  visibleTests: [
    { args: ["banana"], expected: 3 },
    { args: ["SKY"], expected: 0 },
    { args: ["Open Door"], expected: 4 },
  ],
  hiddenTests: [
    { args: [""], expected: 0, label: "an empty string" },
    { args: ["AEIOUaeiou"], expected: 10, label: "every vowel in both cases" },
    { args: ["rhythm"], expected: 0, label: "a word with no vowels" },
    { args: ["Aardvark"], expected: 3, label: "a capital vowel and small vowels" },
    { args: ["Queue at 9:15"], expected: 5, label: "letters, digits and punctuation mixed" },
  ],
  solution: `function countVowels(text) {
  const lower = text.toLowerCase();
  let count = 0;
  for (let i = 0; i < lower.length; i++) {
    if ("aeiou".includes(lower[i])) {
      count = count + 1;
    }
  }
  return count;
}
`,
  explanation: `This is the counting pattern: start a counter at 0, visit every character with a \`for\` loop, and add 1 whenever a condition holds.

Turning the text into small letters first means one check covers both \`"A"\` and \`"a"\`. The condition then asks the short string \`"aeiou"\` whether it contains the current character. \`lower[i]\` is always one character, so \`includes\` is \`true\` only for the five vowels.

The original \`text\` is not changed: \`toLowerCase()\` returns a new string, kept in \`lower\`.`,
  alternative: {
    code: `function countVowels(text) {
  let count = 0;
  for (let i = 0; i < text.length; i++) {
    switch (text[i]) {
      case "a":
      case "e":
      case "i":
      case "o":
      case "u":
      case "A":
      case "E":
      case "I":
      case "O":
      case "U":
        count = count + 1;
        break;
    }
  }
  return count;
}
`,
    note: "A switch with ten stacked cases, one for each vowel in each case. Every vowel runs the same line; any other character matches no case and nothing happens. It spells out every vowel, at the cost of length.",
  },
});
