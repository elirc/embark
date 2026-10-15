import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// The tests call durations. Leave it as it is.
function durations(texts) {
  return texts.map((text) => {
    try {
      return parseDuration(text);
    } catch (error) {
      return \`\${error.name}: \${error.message}\`;
    }
  });
}
`;

export default defineChallenge({
  id: "parse-duration",
  track: "modern-javascript",
  title: "Read a duration like 1h 30m",
  difficulty: "medium",
  access: "pro",
  concepts: ["regular-expression", "capture-group", "regex-anchor", "syntax-error"],
  statement: `A timer app lets people type durations such as \`"1h 30m"\`, \`"45s"\` or \`"2h5m10s"\`. Write \`parseDuration(text)\` that returns the duration in seconds.

The format:

- Up to three parts, **in this order**: hours (\`h\`), minutes (\`m\`), seconds (\`s\`). Each part is one or more digits followed by its letter. Any part may be left out, but at least one must be there.
- Spaces are allowed before, between and after the parts, but not inside a part (\`"1 h"\` is not allowed).
- Letters are lowercase. Numbers are whole numbers with no upper limit, so \`"90m"\` is fine.

Anything else (an empty text, parts out of order, a part twice, a decimal, an unknown letter) throws a \`SyntaxError\` with the message \`Not a duration: "<text>"\`.

The starter includes \`durations(texts)\`, which parses each text and returns the numbers, or \`"<name>: <message>"\` for errors. The tests call \`durations\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`durations(["1h 30m", "45s", "2h5m10s"])\` | \`[5400, 45, 7510]\` |
| \`durations(["30m 1h"])\` | \`['SyntaxError: Not a duration: "30m 1h"']\` |

One regular expression can check the whole text: anchor it with \`^\` and \`$\`, make each part an optional group with \`(...)?\`, and capture the digits.`,
  functionName: "durations",
  starter: `function parseDuration(text) {
  // 1. Write one regular expression for the whole text, anchored with ^ and $:
  //    optional spaces, an optional (\\d+)h, optional spaces, an optional (\\d+)m, and so on.
  // 2. No match, or a match with no parts at all: throw a SyntaxError.
  // 3. Add up hours * 3600 + minutes * 60 + seconds (a missing part counts as 0).
  // This finds parts anywhere and in any order, and never complains.
  let total = 0;
  for (const [, digits, unit] of text.matchAll(/(\\d+)([hms])/g)) {
    total += Number(digits) * { h: 3600, m: 60, s: 1 }[unit];
  }
  return total;
}

${DRIVER}`,
  visibleTests: [
    { args: [["1h 30m", "45s", "2h5m10s"]], expected: [5400, 45, 7510] },
    { args: [["30m 1h"]], expected: ['SyntaxError: Not a duration: "30m 1h"'] },
  ],
  hiddenTests: [
    { args: [[""]], expected: ['SyntaxError: Not a duration: ""'], label: "an empty text" },
    { args: [["   "]], expected: ['SyntaxError: Not a duration: "   "'], label: "only spaces" },
    { args: [["  90m  ", "0s", "100h"]], expected: [5400, 0, 360000], label: "spaces around, zero, and big numbers" },
    { args: [["1h 1h"]], expected: ['SyntaxError: Not a duration: "1h 1h"'], label: "a part twice" },
    { args: [["1.5h"]], expected: ['SyntaxError: Not a duration: "1.5h"'], label: "decimals are not allowed" },
    { args: [["10 m", "5d"]], expected: ['SyntaxError: Not a duration: "10 m"', 'SyntaxError: Not a duration: "5d"'], label: "a space inside a part, and an unknown letter" },
    { args: [["2h 15s", "7m3s"]], expected: [7215, 423], label: "a part left out in the middle" },
    { args: [["1h30mx", "1H"]], expected: ['SyntaxError: Not a duration: "1h30mx"', 'SyntaxError: Not a duration: "1H"'], label: "extra text after the parts, and a capital letter" },
  ],
  solution: `function parseDuration(text) {
  const match = text.match(/^\\s*(?:(\\d+)h)?\\s*(?:(\\d+)m)?\\s*(?:(\\d+)s)?\\s*$/);
  if (match === null || match[0].trim() === "") {
    throw new SyntaxError(\`Not a duration: "\${text}"\`);
  }
  const [, hours = "0", minutes = "0", seconds = "0"] = match;
  return Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds);
}

${DRIVER}`,
  explanation: `The anchors do the checking. \`^\` and \`$\` force the expression to match the **whole** text, so leftovers such as \`"x"\`, a second \`1h\` or parts in the wrong order make the match fail. Without them, a regular expression happily finds a valid-looking piece inside nonsense.

Each part is \`(?:(\\d+)h)?\`: a group that is optional as a whole (\`?\`), containing a capture of the digits. \`(?: ... )\` groups without capturing, so the three captures are exactly hours, minutes and seconds. \`\\s*\` between them allows any number of spaces, including none.

Because every part is optional, the expression also matches \`""\` and \`"   "\`. That is why there is a second check: if the matched text is empty once trimmed, there were no parts.

A missing part's capture is \`undefined\`. Destructuring with defaults (\`hours = "0"\`) fills those in, and \`Number\` turns the digits into numbers.

\`SyntaxError\` fits: the text breaks the rules of a small language. It is the same error \`JSON.parse\` throws for bad JSON.`,
  alternative: {
    code: `function parseDuration(text) {
  const parts = text.trim().split(/\\s*(?<=[hms])\\s*/).filter((part) => part !== "");
  const order = ["h", "m", "s"];
  const size = { h: 3600, m: 60, s: 1 };
  let next = 0;
  let total = 0;
  for (const part of parts) {
    const match = part.match(/^(\\d+)([hms])$/);
    const at = match === null ? -1 : order.indexOf(match[2]);
    if (at < next) {
      throw new SyntaxError(\`Not a duration: "\${text}"\`);
    }
    total += Number(match[1]) * size[match[2]];
    next = at + 1;
  }
  if (parts.length === 0) {
    throw new SyntaxError(\`Not a duration: "\${text}"\`);
  }
  return total;
}

${DRIVER}`,
    note: "Split the text after every unit letter, check each piece on its own, and track which units may still come: next only moves forward, so a unit out of order or repeated is caught. The (?<=...) lookbehind splits after a letter without removing it.",
  },
});
