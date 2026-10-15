import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "render-tree",
  track: "the-dom",
  title: "Render elements to HTML",
  difficulty: "hard",
  access: "pro",
  concepts: ["html-strings", "rendering", "security", "recursion", "objects"],
  statement: `Small rendering libraries describe a page as plain data and turn it into HTML in one place, where the escaping is always done right. Write \`toHtml(node)\`, that one place.

A **node** is either a string (text) or an element: \`{ tag, attrs, children }\`, where \`attrs\` (an object of attribute names and values) and \`children\` (an array of nodes) may be missing.

- **Text** is escaped: \`&\` becomes \`&amp;\`, \`<\` becomes \`&lt;\`, \`>\` becomes \`&gt;\` and \`"\` becomes \`&quot;\`.
- **An element** is \`<tag\`, then its attributes, then \`>\`, its children's HTML, and \`</tag>\`.
- **Attributes** come in the order of \`attrs\`, each with one space before it, written \`name="value"\` with the value escaped like text. A value of \`true\` writes just the name (\`disabled\`); \`false\` and \`null\` leave the attribute out. Numbers are written as text.
- **Void elements** \`br\`, \`hr\`, \`img\` and \`input\` have no closing tag and never any children.

| Call | Returns |
| --- | --- |
| \`toHtml({ tag: "p", children: ["Hi"] })\` | \`"<p>Hi</p>"\` |
| \`toHtml({ tag: "a", attrs: { href: "#top", class: "link" }, children: ["Up"] })\` | \`'<a href="#top" class="link">Up</a>'\` |
| \`toHtml({ tag: "input", attrs: { type: "checkbox", checked: true, disabled: false } })\` | \`'<input type="checkbox" checked>'\` |
| \`toHtml("Fish & chips")\` | \`"Fish &amp; chips"\` |`,
  functionName: "toHtml",
  starter: `function toHtml(node) {
  // 1. Text: escape it.
  // 2. Element: open the tag and write each attribute.
  // 3. Void elements stop there; others add their children and a closing tag.
  if (typeof node === "string") {
    return node;
  }
  return \`<\${node.tag}></\${node.tag}>\`;
}
`,
  visibleTests: [
    { args: [{ tag: "p", children: ["Hi"] }], expected: "<p>Hi</p>" },
    {
      args: [{ tag: "a", attrs: { href: "#top", class: "link" }, children: ["Up"] }],
      expected: '<a href="#top" class="link">Up</a>',
    },
    {
      args: [{ tag: "input", attrs: { type: "checkbox", checked: true, disabled: false } }],
      expected: '<input type="checkbox" checked>',
    },
    { args: ["Fish & chips"], expected: "Fish &amp; chips" },
  ],
  hiddenTests: [
    { args: ["a < b > c"], expected: "a &lt; b &gt; c", label: "angle brackets in text" },
    {
      args: ["<b>not bold</b> & more"],
      expected: "&lt;b&gt;not bold&lt;/b&gt; &amp; more",
      label: "text that looks like HTML",
    },
    {
      args: [{ tag: "span", attrs: { title: 'say "hi" & go' }, children: [] }],
      expected: '<span title="say &quot;hi&quot; &amp; go"></span>',
      label: "quotes and & in an attribute value",
    },
    {
      args: [
        {
          tag: "ul",
          children: [
            { tag: "li", children: ["one"] },
            { tag: "li", children: ["two ", { tag: "em", children: ["2"] }] },
          ],
        },
      ],
      expected: "<ul><li>one</li><li>two <em>2</em></li></ul>",
      label: "elements inside elements",
    },
    {
      args: [{ tag: "p", children: ["line one", { tag: "br" }, "line two"] }],
      expected: "<p>line one<br>line two</p>",
      label: "a void element among text",
    },
    {
      args: [{ tag: "img", attrs: { src: "cat.png", width: 120, alt: null } }],
      expected: '<img src="cat.png" width="120">',
      label: "a number value and a null value",
    },
    { args: [{ tag: "div" }], expected: "<div></div>", label: "no attrs and no children" },
    { args: [""], expected: "", label: "empty text" },
  ],
  solution: `const VOID_TAGS = ["br", "hr", "img", "input"];

function escapeText(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function toHtml(node) {
  if (typeof node === "string") {
    return escapeText(node);
  }
  let html = "<" + node.tag;
  for (const [name, value] of Object.entries(node.attrs || {})) {
    if (value === true) {
      html += " " + name;
    } else if (value !== false && value !== null) {
      html += \` \${name}="\${escapeText(String(value))}"\`;
    }
  }
  html += ">";
  if (VOID_TAGS.includes(node.tag)) {
    return html;
  }
  for (const child of node.children || []) {
    html += toHtml(child);
  }
  return html + "</" + node.tag + ">";
}
`,
  explanation: `Each node is either text or an element whose children are nodes, so \`toHtml\` calls itself on every child: the tree of data becomes a tree of HTML.

**Escape \`&\` first.** Every other replacement adds an \`&\` (\`<\` becomes \`&lt;\`). If \`&\` were replaced last, it would turn that into \`&amp;lt;\`, and the page would show the code instead of the character.

**Escape everything that came from data**, attribute values included. A title such as \`x" onclick="...\` would otherwise end the attribute early and add one of its own. Doing the escaping in one function that every caller goes through is what makes rendering from data safe, where hand-built \`innerHTML\` strings often miss one.

\`node.attrs || {}\` and \`node.children || []\` stand in for the parts that may be missing, and void elements return before any children or closing tag are added.`,
  alternative: {
    code: `const VOID_TAGS = new Set(["br", "hr", "img", "input"]);
const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };

function escapeText(text) {
  return [...text].map((char) => ESCAPES[char] || char).join("");
}

function toHtml(node) {
  if (typeof node === "string") {
    return escapeText(node);
  }
  const attrs = Object.entries(node.attrs || {})
    .filter(([, value]) => value !== false && value !== null)
    .map(([name, value]) => (value === true ? \` \${name}\` : \` \${name}="\${escapeText(String(value))}"\`))
    .join("");
  const open = \`<\${node.tag}\${attrs}>\`;
  if (VOID_TAGS.has(node.tag)) {
    return open;
  }
  return open + (node.children || []).map(toHtml).join("") + \`</\${node.tag}>\`;
}
`,
    note: "Escape one character at a time with a lookup object: each character is looked at once, so the order of replacements can no longer go wrong. The attributes become a filter and map chain, and the children a map of toHtml itself.",
  },
});
