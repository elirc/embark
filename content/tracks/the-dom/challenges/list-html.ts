import { defineChallenge } from "@/lib/content/define";

const EMPTY = '<p class="empty">Nothing here yet.</p>';

export default defineChallenge({
  id: "list-html",
  track: "the-dom",
  title: "Build a list as HTML",
  difficulty: "medium",
  access: "pro",
  concepts: ["html-strings", "rendering", "security", "arrays", "strings"],
  statement: `A shopping list app keeps its items in an array and shows them by setting \`list.innerHTML\`. Write \`listToHtml(items, ordered)\` so it returns the HTML for those items.

- Each item becomes \`<li>item</li>\`, inside \`<ul>...</ul>\`, or inside \`<ol>...</ol>\` when \`ordered\` is \`true\`. \`ordered\` is \`false\` when it is left out.
- Trim each item, and skip items that are blank.
- Escape the text of each item, because users type the items: \`&\` becomes \`&amp;\`, \`<\` becomes \`&lt;\`, \`>\` becomes \`&gt;\` and \`"\` becomes \`&quot;\`.
- If no items are left, return \`<p class="empty">Nothing here yet.</p>\` instead of an empty list.
- No spaces or line breaks between tags.

| Call | Returns |
| --- | --- |
| \`listToHtml(["Milk", "Eggs"])\` | \`"<ul><li>Milk</li><li>Eggs</li></ul>"\` |
| \`listToHtml(["Fish & chips"], true)\` | \`"<ol><li>Fish &amp; chips</li></ol>"\` |
| \`listToHtml([])\` | \`'<p class="empty">Nothing here yet.</p>'\` |`,
  functionName: "listToHtml",
  starter: `function listToHtml(items, ordered = false) {
  let html = "<ul>";
  for (const item of items) {
    html += "<li>" + item + "</li>";
  }
  return html + "</ul>";
}
`,
  visibleTests: [
    { args: [["Milk", "Eggs"]], expected: "<ul><li>Milk</li><li>Eggs</li></ul>" },
    { args: [["Fish & chips"], true], expected: "<ol><li>Fish &amp; chips</li></ol>" },
    { args: [[]], expected: EMPTY },
  ],
  hiddenTests: [
    {
      args: [["<script>"]],
      expected: "<ul><li>&lt;script&gt;</li></ul>",
      label: "a tag typed as an item",
    },
    {
      args: [['5" screen']],
      expected: "<ul><li>5&quot; screen</li></ul>",
      label: "a double quote",
    },
    {
      args: [["  Tea  ", "", "   ", "Jam"]],
      expected: "<ul><li>Tea</li><li>Jam</li></ul>",
      label: "blank items are skipped",
    },
    { args: [["", " "], true], expected: EMPTY, label: "only blank items" },
    {
      args: [["a < b", "b > c"], false],
      expected: "<ul><li>a &lt; b</li><li>b &gt; c</li></ul>",
      label: "ordered set to false",
    },
    {
      args: [["&amp;"]],
      expected: "<ul><li>&amp;amp;</li></ul>",
      label: "text that already looks like an entity",
    },
  ],
  solution: `function escapeHtml(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function listToHtml(items, ordered = false) {
  const rows = items
    .map((item) => item.trim())
    .filter((item) => item !== "")
    .map((item) => "<li>" + escapeHtml(item) + "</li>");
  if (rows.length === 0) {
    return '<p class="empty">Nothing here yet.</p>';
  }
  const tag = ordered ? "ol" : "ul";
  return "<" + tag + ">" + rows.join("") + "</" + tag + ">";
}
`,
  explanation: `The solution is a small pipeline: \`map\` trims every item, \`filter\` drops the blank ones, and a second \`map\` wraps each one in \`<li>\` tags. Trimming before filtering matters: \`"   "\` is not empty until it is trimmed.

Escaping happens on each item's **text**, never on the finished HTML. Escaping the whole string at the end would also escape your own \`<li>\` tags, and the page would show them as text.

Checking \`rows.length\` after filtering, not \`items.length\` before, is what catches a list of only blank items.

Building HTML strings is quick for lists that are rebuilt from an array every time. When an item comes from a user and you only need its text, \`li.textContent = item\` with \`document.createElement("li")\` is the safer choice, because \`textContent\` never reads HTML at all.`,
  alternative: {
    code: `const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };

function listToHtml(items, ordered = false) {
  const tag = ordered ? "ol" : "ul";
  let rows = "";
  for (const item of items) {
    const text = item.trim();
    if (text === "") {
      continue;
    }
    let safe = "";
    for (const char of text) {
      safe += char in ENTITIES ? ENTITIES[char] : char;
    }
    rows += "<li>" + safe + "</li>";
  }
  return rows === "" ? '<p class="empty">Nothing here yet.</p>' : "<" + tag + ">" + rows + "</" + tag + ">";
}
`,
    note: "One loop over the items with continue for blanks, and an inner loop that escapes character by character with a lookup object. Everything happens in one place, but the pipeline version keeps escaping in its own function, which you can reuse and test separately.",
  },
});
