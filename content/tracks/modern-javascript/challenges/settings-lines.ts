import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "settings-lines",
  track: "modern-javascript",
  title: "Read key: value lines",
  difficulty: "medium",
  access: "pro",
  concepts: ["regular-expressions", "named-groups", "string-methods", "objects"],
  statement: `A small app keeps its settings in a text file, one setting per line:

\`\`\`text
# saved settings
name: Hoist
start: 09:30
\`\`\`

Write \`parseSettings(text)\` that returns an object with one property per setting line. Every value stays a string.

\`\`\`js
parseSettings("name: Hoist\\nport: 3000");
// { name: "Hoist", port: "3000" }

parseSettings("# saved settings\\n\\ntheme : dark \\nstart: 09:30");
// { theme: "dark", start: "09:30" }
\`\`\`

The rules for each line:

1. A **key** is one or more letters, digits, underscores \`_\` or hyphens \`-\`, then a colon \`:\`. Spaces before the key and around the colon do not count.
2. The **value** is everything after the **first** colon, with spaces at both ends removed. It may contain more colons (\`09:30\`) and may be empty.
3. Any other line is skipped: blank lines, comment lines that start with \`#\`, and lines with no colon.
4. When a key appears twice, the later line wins.

Lines are separated by \`"\\n"\`, but the file may have Windows line endings (\`"\\r\\n"\`), so a line can end with a stray \`"\\r"\`.

A regular expression can check and split a line in one go. **Named groups** give the parts names: \`/(?<key>[a-z]+)=(?<value>\\d+)/\` matched against \`"x=5"\` gives \`match.groups.key\` (\`"x"\`) and \`match.groups.value\` (\`"5"\`).`,
  functionName: "parseSettings",
  starter: `function parseSettings(text) {
  const settings = {};
  for (const line of text.split("\\n")) {
    const [key, value] = line.split(":");
    settings[key] = value;
  }
  return settings;
}
`,
  visibleTests: [
    { args: ["name: Hoist\nport: 3000"], expected: { name: "Hoist", port: "3000" } },
    {
      args: ["# saved settings\n\ntheme : dark \nstart: 09:30"],
      expected: { theme: "dark", start: "09:30" },
    },
  ],
  hiddenTests: [
    { args: [""], expected: {}, label: "an empty file" },
    {
      args: ["url: https://hoist.test:8080/home"],
      expected: { url: "https://hoist.test:8080/home" },
      label: "a value with several colons",
    },
    { args: ["a: 1\r\nb: 2\r\n"], expected: { a: "1", b: "2" }, label: "Windows line endings" },
    {
      args: ["just some text\nsize: L\n# note: ignore me"],
      expected: { size: "L" },
      label: "lines that are not settings are skipped",
    },
    {
      args: ["mode: fast\nmode: safe\nnote:"],
      expected: { mode: "safe", note: "" },
      label: "a later line wins, an empty value is kept",
    },
    {
      args: ["max-items: 20\n  user_name :  Ada Lovelace  "],
      expected: { "max-items": "20", user_name: "Ada Lovelace" },
      label: "hyphens, underscores and extra spaces",
    },
  ],
  solution: String.raw`const SETTING = /^\s*(?<key>[\w-]+)\s*:\s*(?<value>.*?)\s*$/;

function parseSettings(text) {
  const settings = {};
  for (const line of text.split("\n")) {
    const match = line.match(SETTING);
    if (match) {
      settings[match.groups.key] = match.groups.value;
    }
  }
  return settings;
}
`,
  explanation: `The pattern describes a whole setting line, from \`^\` (start of the line) to \`$\` (end):

| Part | Matches |
| --- | --- |
| \`^\\s*\` | any spaces at the start |
| \`(?<key>[\\w-]+)\` | the key: letters, digits, \`_\` (all in \`\\w\`) or \`-\`, at least one |
| \`\\s*:\\s*\` | the first colon, with any spaces around it |
| \`(?<value>.*?)\` | the value: any characters, as **few** as possible |
| \`\\s*$\` | any spaces at the end, then the end of the line |

\`.*?\` is **lazy**: it stops as early as it can, so the trailing spaces (and a Windows \`\\r\`, which counts as space for \`\\s\`) go to \`\\s*$\` and are left out of the value. Colons inside the value are fine, because the key cannot contain a colon, so the **first** colon always ends the key.

Lines that do not fit the pattern (blank, \`#\` comments, no colon) give \`null\` from \`match\` and are skipped. Writing each match into \`settings\` in order makes a later duplicate replace the earlier one.

The starter's \`split(":")\` cut \`"09:30"\` in two, kept the spaces, and turned every blank or comment line into a junk key.`,
  alternative: {
    code: String.raw`function parseSettings(text) {
  const settings = {};
  for (const [, key, value] of text.matchAll(/^[ \t]*([\w-]+)[ \t]*:[ \t]*(.*?)[ \t]*$/gm)) {
    settings[key] = value;
  }
  return settings;
}
`,
    note: "One regular expression over the whole text with the g (global) and m (multiline) flags: in multiline mode ^ and $ match at the start and end of every line, so matchAll finds each setting line in turn. Plain numbered groups are destructured, skipping the full match. The spaces are written as [ \\t] so a match never runs across a line break.",
  },
});
