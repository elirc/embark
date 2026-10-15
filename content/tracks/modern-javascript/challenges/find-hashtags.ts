import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "find-hashtags",
  track: "modern-javascript",
  title: "Find the hashtags",
  difficulty: "easy",
  access: "pro",
  concepts: ["regular-expression", "capture-group", "regex-flag", "set-collection"],
  statement: `A post editor turns hashtags into links. Write \`hashtags(text)\` that returns the tags in \`text\`, without the \`#\`, in lowercase, each **once**, in the order they first appear.

A hashtag is:

- a \`#\` at the start of the text, or right after a character that is **not** a letter, digit or underscore (so \`C#\` and \`a#b\` are not tags);
- followed by one or more letters, digits or underscores, which make up the tag;
- containing at least one **letter**: \`#2024\` is a number, not a tag, but \`#top10\` is a tag.

Letters here mean \`a\` to \`z\` in either case.

| Call | Returns |
| --- | --- |
| \`hashtags("Sunny day at the #beach with #Friends!")\` | \`["beach", "friends"]\` |
| \`hashtags("#JS and #js and #JavaScript")\` | \`["js", "javascript"]\` |
| \`hashtags("I code in C# since #2024 #top10")\` | \`["top10"]\` |

In a regular expression, \`\\w\` matches one letter, digit or underscore, and \`\\W\` matches one character that is not one of those. With the \`g\` flag, \`text.matchAll(regex)\` gives every match, and each match's capture groups are in \`match[1]\`, \`match[2]\` and so on.`,
  functionName: "hashtags",
  starter: `function hashtags(text) {
  // 1. Match a # that is at the start or follows a \\W character, then capture the \\w+ after it.
  // 2. Keep only tags with at least one letter.
  // 3. Lowercase them and keep each one once, in order (a Set keeps insertion order).
  // This finds every # followed by word characters, even inside C# or a#b.
  return [...text.matchAll(/#(\\w+)/g)].map((match) => match[1]);
}
`,
  visibleTests: [
    { args: ["Sunny day at the #beach with #Friends!"], expected: ["beach", "friends"] },
    { args: ["#JS and #js and #JavaScript"], expected: ["js", "javascript"] },
    { args: ["I code in C# since #2024 #top10"], expected: ["top10"] },
  ],
  hiddenTests: [
    { args: [""], expected: [], label: "empty text" },
    { args: ["no tags here"], expected: [], label: "text without any #" },
    { args: ["a#b and #c"], expected: ["c"], label: "a # inside a word is not a tag" },
    { args: ["##double (#paren) #under_score"], expected: ["double", "paren", "under_score"], label: "after another #, a bracket, or with an underscore" },
    { args: ["#ok.#next,#last"], expected: ["ok", "next", "last"], label: "tags joined by punctuation" },
    { args: ["#1 #2 #3a #_"], expected: ["3a"], label: "tags need at least one letter" },
    { args: ["# alone #"], expected: [], label: "a # with nothing after it" },
  ],
  solution: `function hashtags(text) {
  const found = new Set();
  for (const match of text.matchAll(/(^|\\W)#(\\w+)/g)) {
    const tag = match[2];
    if (/[a-z]/i.test(tag)) {
      found.add(tag.toLowerCase());
    }
  }
  return [...found];
}
`,
  explanation: `The regular expression \`/(^|\\W)#(\\w+)/g\` has two capture groups:

1. \`(^|\\W)\` is "the start of the text, or one character that is not a word character". It makes the \`#\` in \`C#\` or \`a#b\` fail, because a word character comes right before it.
2. \`(\\w+)\` captures the tag itself, as many word characters as follow.

The \`g\` flag lets \`matchAll\` find every match. Each match is an array: \`match[0]\` is the whole match (including the character before the \`#\`), and \`match[2]\` is the tag.

A second, tiny expression checks for a letter: \`/[a-z]/i\` with the \`i\` flag ignores case. Then a \`Set\` keeps each lowercased tag once, in the order it was first added, and spread turns it back into an array.

Notice \`"##double"\`: the first \`#\` is followed by \`#\`, not a word character, so it does not start a tag; the second \`#\` follows a \`#\` (not a word character), so it does.`,
  alternative: {
    code: `function hashtags(text) {
  const isWordChar = (ch) => /\\w/.test(ch);
  const tags = [];
  for (let i = 0; i < text.length; i++) {
    if (text[i] !== "#" || (i > 0 && isWordChar(text[i - 1]))) {
      continue;
    }
    let end = i + 1;
    while (end < text.length && isWordChar(text[end])) {
      end++;
    }
    const tag = text.slice(i + 1, end).toLowerCase();
    if (/[a-z]/.test(tag) && !tags.includes(tag)) {
      tags.push(tag);
    }
  }
  return tags;
}
`,
    note: "Scan the text by hand: at each # that is not glued to a word character, walk forward over word characters to find the end of the tag. The regular expressions shrink to single-character tests, and the rules are spelled out as plain conditions.",
  },
});
