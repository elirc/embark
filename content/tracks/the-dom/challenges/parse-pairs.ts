import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "parse-pairs",
  track: "the-dom",
  title: "Read key=value settings",
  difficulty: "medium",
  access: "pro",
  concepts: ["local-storage", "strings", "string-methods", "objects"],
  statement: `Browsers often pack small settings into one line of text, like \`"theme=dark; size=12"\`. Cookies look like this, and you may store your own settings the same way.

Write \`parsePairs(text)\` so it turns such a line into an object.

- Pairs are separated by \`;\`. Spaces around a pair, a key or a value do not count.
- The key is everything before the **first** \`=\`; the value is everything after it, so a value may contain \`=\` itself.
- A pair with no \`=\` at all is a key with the value \`""\`.
- Skip empty pairs and pairs whose key is empty.
- If a key appears twice, the last value wins.
- Values stay as strings: \`"12"\`, not \`12\`.

| Call | Returns |
| --- | --- |
| \`parsePairs("theme=dark; size=12")\` | \`{ theme: "dark", size: "12" }\` |
| \`parsePairs(" lang = en ;; ")\` | \`{ lang: "en" }\` |
| \`parsePairs("")\` | \`{}\` |

\`text.indexOf("=")\` gives the position of the first \`=\`, or \`-1\` if there is none.`,
  functionName: "parsePairs",
  starter: `function parsePairs(text) {
  const result = {};
  for (const part of text.split("; ")) {
    const [key, value] = part.split("=");
    result[key] = value;
  }
  return result;
}
`,
  visibleTests: [
    { args: ["theme=dark; size=12"], expected: { theme: "dark", size: "12" } },
    { args: [" lang = en ;; "], expected: { lang: "en" } },
    { args: [""], expected: {} },
  ],
  hiddenTests: [
    { args: ["token=a=b=c"], expected: { token: "a=b=c" }, label: "a value that contains =" },
    { args: ["mode=day; mode=night"], expected: { mode: "night" }, label: "the last one wins" },
    {
      args: ["muted; volume=3"],
      expected: { muted: "", volume: "3" },
      label: "a key with no =",
    },
    { args: ["=oops; ok=yes"], expected: { ok: "yes" }, label: "an empty key is skipped" },
    {
      args: ["name=Ada Lovelace;city=London"],
      expected: { name: "Ada Lovelace", city: "London" },
      label: "spaces inside a value stay, and no space after ;",
    },
    { args: ["empty="], expected: { empty: "" }, label: "an = with nothing after it" },
  ],
  solution: `function parsePairs(text) {
  const result = {};
  for (const part of text.split(";")) {
    const pair = part.trim();
    if (pair === "") {
      continue;
    }
    const at = pair.indexOf("=");
    const key = at === -1 ? pair : pair.slice(0, at).trim();
    const value = at === -1 ? "" : pair.slice(at + 1).trim();
    if (key !== "") {
      result[key] = value;
    }
  }
  return result;
}
`,
  explanation: `Splitting on \`";"\` rather than \`"; "\` copes with any spacing; \`trim\` then removes whatever spaces are left around each pair.

The key step is cutting each pair at the **first** \`=\` only. \`indexOf\` finds it, \`slice(0, at)\` takes what comes before and \`slice(at + 1)\` everything after. \`split("=")\` would cut \`"token=a=b=c"\` into four pieces and lose most of the value.

Writing \`result[key] = value\` for every pair makes the last value win, because a later assignment to the same key replaces the earlier one.

Values stay strings on purpose. Everything you read from the page, from a cookie or from \`localStorage\` is text; turn it into a number with \`Number(...)\` only where you need one.`,
  alternative: {
    code: `function parsePairs(text) {
  const result = {};
  for (const part of text.split(";")) {
    const [key, ...rest] = part.split("=");
    const name = key.trim();
    if (name !== "") {
      result[name] = rest.join("=").trim();
    }
  }
  return result;
}
`,
    note: "Split each pair at every = and use a rest element to gather the pieces after the key, then join them back with =. With no = at all, rest is empty and join gives an empty string. It is shorter, but cutting once with indexOf states the rule more directly.",
  },
});
