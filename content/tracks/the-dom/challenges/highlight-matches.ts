import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "highlight-matches",
  track: "the-dom",
  title: "Highlight what was searched for",
  difficulty: "hard",
  access: "pro",
  concepts: ["html-strings", "security", "inner-html", "string-methods", "loops"],
  statement: `A search page shows each result with the searched words marked, using \`innerHTML\` so the \`<mark>\` tags take effect. That makes it easy to get wrong: the result text comes from users, so it must be escaped, but the \`<mark>\` tags must not be.

Write \`highlight(text, query)\` so it returns HTML for \`text\` with every match of \`query\` wrapped in \`<mark>\` and \`</mark>\`.

- Matching ignores capitals, but the marked text keeps the capitals it had in \`text\`.
- Spaces at the ends of \`query\` are ignored. An empty query marks nothing.
- Matches do not overlap: after a match, the search carries on after its end.
- All text, marked or not, is escaped: \`&\` becomes \`&amp;\`, \`<\` becomes \`&lt;\`, \`>\` becomes \`&gt;\` and \`"\` becomes \`&quot;\`.

| Call | Returns |
| --- | --- |
| \`highlight("Green tea", "tea")\` | \`"Green <mark>tea</mark>"\` |
| \`highlight("Tea for two, tea for me", "TEA")\` | \`"<mark>Tea</mark> for two, <mark>tea</mark> for me"\` |
| \`highlight("Salt & pepper", "")\` | \`"Salt &amp; pepper"\` |

Find the matches in the **original** text, then escape each piece as you build the result.`,
  functionName: "highlight",
  starter: `function highlight(text, query) {
  // 1. Tidy the query and lower-case the text and the query for searching.
  // 2. Walk through the text, finding each match with indexOf.
  // 3. Add the escaped text before each match, then the escaped match inside
  //    <mark> tags; finally add the escaped rest of the text.
  return text.replaceAll(query, "<mark>" + query + "</mark>");
}
`,
  visibleTests: [
    { args: ["Green tea", "tea"], expected: "Green <mark>tea</mark>" },
    {
      args: ["Tea for two, tea for me", "TEA"],
      expected: "<mark>Tea</mark> for two, <mark>tea</mark> for me",
    },
    { args: ["Salt & pepper", ""], expected: "Salt &amp; pepper" },
  ],
  hiddenTests: [
    { args: ["No match here", "xyz"], expected: "No match here", label: "nothing matches" },
    { args: ["", "a"], expected: "", label: "empty text" },
    { args: ["sea and sun", "  sun "], expected: "sea and <mark>sun</mark>", label: "spaces around the query" },
    { args: ["aaa", "aa"], expected: "<mark>aa</mark>a", label: "matches do not overlap" },
    {
      args: ["R&D and amp", "amp"],
      expected: "R&amp;D and <mark>amp</mark>",
      label: "the query appears inside an escape code",
    },
    {
      args: ["use <b> for bold", "<b>"],
      expected: "use <mark>&lt;b&gt;</mark> for bold",
      label: "the query itself needs escaping",
    },
    {
      args: ['say "hi" & <wave>', "hi"],
      expected: "say &quot;<mark>hi</mark>&quot; &amp; &lt;wave&gt;",
      label: "every special character is escaped",
    },
    { args: ["BANANA", "an"], expected: "B<mark>AN</mark><mark>AN</mark>A", label: "matches side by side keep their capitals" },
  ],
  solution: `function escapeHtml(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function highlight(text, query) {
  const wanted = query.trim().toLowerCase();
  if (wanted === "") {
    return escapeHtml(text);
  }
  const lower = text.toLowerCase();
  let html = "";
  let from = 0;
  let found = lower.indexOf(wanted, from);
  while (found !== -1) {
    html += escapeHtml(text.slice(from, found));
    html += "<mark>" + escapeHtml(text.slice(found, found + wanted.length)) + "</mark>";
    from = found + wanted.length;
    found = lower.indexOf(wanted, from);
  }
  return html + escapeHtml(text.slice(from));
}
`,
  explanation: `Two orders of work are tempting, and both break.

- **Mark, then escape**: escaping afterwards also escapes your own \`<mark>\` tags, so the page shows them as text.
- **Escape, then mark**: now you are searching the escaped text, so a search for \`amp\` matches inside \`&amp;\` and cuts the escape code in half, and a search for \`<b>\` never matches \`&lt;b&gt;\`.

So **search the original text, and escape each piece as it goes into the result**: the plain text before a match, the match itself, and whatever is left at the end. Searching a lower-cased copy ignores capitals, while slicing the original keeps them. Both copies have the same length, so the positions line up.

\`indexOf(wanted, from)\` starts each search after the previous match, which is what keeps matches from overlapping. An empty query needs its own line: \`indexOf("")\` matches at every position and the loop would never move forward.`,
  alternative: {
    code: `function highlight(text, query) {
  const escapes = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
  const escape = (piece) => [...piece].map((char) => escapes[char] || char).join("");
  const wanted = query.trim().toLowerCase();
  let html = "";
  let i = 0;
  while (i < text.length) {
    const next = text.slice(i, i + wanted.length);
    if (wanted !== "" && next.toLowerCase() === wanted) {
      html += \`<mark>\${escape(next)}</mark>\`;
      i += wanted.length;
    } else {
      html += escape(text[i]);
      i++;
    }
  }
  return html;
}
`,
    note: "Walk the text one position at a time: if the query starts here, mark it and jump past it; otherwise escape one character and step on. It is slower on long text, but there is no separate search and the empty query needs only the wanted !== \"\" check.",
  },
});
