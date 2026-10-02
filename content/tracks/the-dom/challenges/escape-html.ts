import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "escape-html",
  track: "the-dom",
  title: "Make text safe for HTML",
  difficulty: "easy",
  access: "pro",
  concepts: ["html-strings", "security", "strings", "string-methods"],
  statement: `When you build a page with \`innerHTML\`, the browser reads your text as HTML. Text typed by a user, such as \`<b>hi</b>\`, turns into a real bold tag, and worse things can turn into running code. The fix is to **escape** the text first: swap each character that has a meaning in HTML for an **entity**, a short code the browser shows as that character.

Write \`escapeHtml(text)\` so it returns a copy of \`text\` with these five swaps:

| Character | Becomes |
| --- | --- |
| \`&\` | \`&amp;\` |
| \`<\` | \`&lt;\` |
| \`>\` | \`&gt;\` |
| \`"\` | \`&quot;\` |
| \`'\` | \`&#39;\` |

| Call | Returns |
| --- | --- |
| \`escapeHtml("Tom & Jerry")\` | \`"Tom &amp; Jerry"\` |
| \`escapeHtml("<b>hi</b>")\` | \`"&lt;b&gt;hi&lt;/b&gt;"\` |

\`text.replaceAll(a, b)\` returns a copy of \`text\` with every \`a\` swapped for \`b\`. Think about the order of your swaps: each entity starts with \`&\`.`,
  functionName: "escapeHtml",
  starter: `function escapeHtml(text) {
  // Swap each special character for its entity.
  return text.replaceAll("<", "&lt;");
}
`,
  visibleTests: [
    { args: ["Tom & Jerry"], expected: "Tom &amp; Jerry" },
    { args: ["<b>hi</b>"], expected: "&lt;b&gt;hi&lt;/b&gt;" },
  ],
  hiddenTests: [
    { args: ["plain text"], expected: "plain text", label: "nothing to escape" },
    { args: [""], expected: "", label: "empty text" },
    { args: ['say "hi"'], expected: "say &quot;hi&quot;", label: "double quotes" },
    { args: ["it's mine"], expected: "it&#39;s mine", label: "an apostrophe" },
    {
      args: ["&lt;"],
      expected: "&amp;lt;",
      label: "text that already looks like an entity",
    },
    {
      args: ['<img src="x" onerror="go()">'],
      expected: "&lt;img src=&quot;x&quot; onerror=&quot;go()&quot;&gt;",
      label: "a tag that tries to run code",
    },
  ],
  solution: `function escapeHtml(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
`,
  explanation: `Each \`replaceAll\` returns a new string, so the calls can be chained: the result of one is the text the next one works on.

The \`&\` swap must come **first**. Every entity contains an \`&\`, so if \`<\` became \`&lt;\` first, the later \`&\` swap would turn it into \`&amp;lt;\`, and the page would show the letters \`&lt;\` instead of \`<\`.

Escaped text shows on the page exactly as the user typed it, and the browser never treats it as a tag. In real pages, the simplest safe choice is to skip \`innerHTML\` for user text altogether and set \`textContent\`, which never reads HTML. Escaping is for the times you really are building an HTML string.`,
  alternative: {
    code: `const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

function escapeHtml(text) {
  let safe = "";
  for (const char of text) {
    safe += char in ENTITIES ? ENTITIES[char] : char;
  }
  return safe;
}
`,
    note: "Walk through the text once and look each character up in an object of entities. Every character is handled exactly once, so the order of the swaps no longer matters, and adding a sixth swap is one more entry in the object.",
  },
});
