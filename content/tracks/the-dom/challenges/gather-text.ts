import { defineChallenge } from "@/lib/content/define";

const card = {
  tag: "div",
  children: [
    { tag: "h2", children: ["Tea"] },
    { tag: "p", children: ["Steep for ", { tag: "b", children: ["3"] }, " minutes."] },
  ],
};

export default defineChallenge({
  id: "gather-text",
  track: "the-dom",
  title: "All the text in an element",
  difficulty: "medium",
  access: "pro",
  concepts: ["dom-tree", "text-content", "recursion", "arrays", "objects"],
  statement: `\`element.textContent\` gives all the text inside an element, from every level, joined together. Here is a page fragment as plain data: a **text node** is a string, and an element is an object with a \`tag\` and an array of \`children\`.

\`\`\`js
const card = {
  tag: "div",
  children: [
    { tag: "h2", children: ["Tea"] },
    { tag: "p", children: ["Steep for ", { tag: "b", children: ["3"] }, " minutes."] },
  ],
};
\`\`\`

Write \`visibleText(node)\` so it returns the text a reader would see, in page order, with two extra rules:

- an element with \`hidden: true\` is not shown, so none of its text counts;
- a \`br\` element (a line break) adds \`"\\n"\`.

| Call | Returns |
| --- | --- |
| \`visibleText(card)\` | \`"TeaSteep for 3 minutes."\` |
| \`visibleText("plain")\` | \`"plain"\` |
| \`visibleText({ tag: "p", children: ["a", { tag: "br", children: [] }, "b"] })\` | \`"a\\nb"\` |

Text is joined exactly as it is, with no spaces added.`,
  functionName: "visibleText",
  starter: `function visibleText(node) {
  // 1. A text node is its own text.
  // 2. A hidden element shows nothing; a br shows a line break.
  // 3. Any other element shows the text of each child, in order.
  if (typeof node === "string") {
    return node;
  }
  return "";
}
`,
  visibleTests: [
    { args: [card], expected: "TeaSteep for 3 minutes." },
    { args: ["plain"], expected: "plain" },
    { args: [{ tag: "p", children: ["a", { tag: "br", children: [] }, "b"] }], expected: "a\nb" },
  ],
  hiddenTests: [
    { args: [{ tag: "div", children: [] }], expected: "", label: "an empty element" },
    { args: [""], expected: "", label: "an empty text node" },
    {
      args: [{ tag: "p", children: ["shown", { tag: "span", hidden: true, children: ["secret"] }] }],
      expected: "shown",
      label: "a hidden child",
    },
    {
      args: [{ tag: "div", hidden: true, children: ["all", { tag: "b", children: ["gone"] }] }],
      expected: "",
      label: "the element itself is hidden",
    },
    {
      args: [
        {
          tag: "ul",
          children: [
            { tag: "li", children: [{ tag: "a", children: [{ tag: "span", children: ["deep"] }] }] },
            { tag: "li", hidden: false, children: [" end"] },
          ],
        },
      ],
      expected: "deep end",
      label: "four levels deep, and hidden: false is shown",
    },
    {
      args: [{ tag: "address", children: ["1 Hill Rd", { tag: "br", children: [] }, { tag: "br", children: [] }, "Leeds"] }],
      expected: "1 Hill Rd\n\nLeeds",
      label: "two line breaks in a row",
    },
  ],
  solution: `function visibleText(node) {
  if (typeof node === "string") {
    return node;
  }
  if (node.hidden === true) {
    return "";
  }
  if (node.tag === "br") {
    return "\\n";
  }
  let text = "";
  for (const child of node.children) {
    text += visibleText(child);
  }
  return text;
}
`,
  explanation: `The page is a **tree**: each element's children are smaller trees of the same shape, so the function calls itself on every child and joins the results in order. Strings are the **base case**: a text node has no children and is simply its own text.

The order of the checks matters. \`hidden\` is checked before looking at any children, so a hidden element cuts off its whole branch in one step, however deep it goes.

The real \`textContent\` ignores both of these rules: it includes hidden text and gives nothing for \`<br>\`. The browser's \`innerText\` is closer to this function, because it looks at what is actually displayed.`,
  alternative: {
    code: `function visibleText(node) {
  if (typeof node === "string") {
    return node;
  }
  if (node.hidden) {
    return "";
  }
  return node.tag === "br" ? "\\n" : node.children.map(visibleText).join("");
}
`,
    note: "map(visibleText) passes the function itself as the callback, turning every child into its text, and join(\"\") glues the pieces together with nothing between them.",
  },
});
