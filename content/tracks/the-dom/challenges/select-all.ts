import { defineChallenge } from "@/lib/content/define";

const node = (tag: string, id: string, classes: string[], children: unknown[] = []) => ({
  tag,
  id,
  classes,
  children,
});

const page = node(
  "body",
  "page",
  [],
  [
    node(
      "header",
      "top",
      ["site"],
      [node("h1", "title", ["heading"]), node("nav", "menu", ["site", "links"])],
    ),
    node(
      "main",
      "content",
      [],
      [
        node("p", "intro", ["lead"]),
        node(
          "ul",
          "list",
          ["links"],
          [
            node("li", "one", ["item"]),
            node("li", "two", ["item", "done"]),
            node("li", "three", ["item"]),
          ],
        ),
      ],
    ),
    node("footer", "bottom", ["site"]),
  ],
);

const boxes = node(
  "div",
  "a",
  ["box"],
  [
    node("div", "b", ["box"], [node("div", "c", [], [node("span", "d", ["box"])])]),
    node("div", "e", []),
  ],
);

export default defineChallenge({
  id: "select-all",
  track: "the-dom",
  title: "A tiny querySelectorAll",
  difficulty: "medium",
  access: "pro",
  concepts: ["dom-tree", "selectors", "recursion", "arrays", "objects"],
  statement: `The page is a tree of elements. Here it is as plain objects: every node has a \`tag\`, an \`id\` (\`""\` when it has none), an array of \`classes\` and an array of \`children\`.

\`\`\`js
const page = {
  tag: "body", id: "page", classes: [],
  children: [
    { tag: "header", id: "top", classes: ["site"], children: [
      { tag: "h1", id: "title", classes: ["heading"], children: [] },
      { tag: "nav", id: "menu", classes: ["site", "links"], children: [] },
    ] },
    { tag: "main", id: "content", classes: [], children: [
      { tag: "p", id: "intro", classes: ["lead"], children: [] },
      { tag: "ul", id: "list", classes: ["links"], children: [
        { tag: "li", id: "one", classes: ["item"], children: [] },
        { tag: "li", id: "two", classes: ["item", "done"], children: [] },
        { tag: "li", id: "three", classes: ["item"], children: [] },
      ] },
    ] },
    { tag: "footer", id: "bottom", classes: ["site"], children: [] },
  ],
};
\`\`\`

Write \`selectAll(tree, selector)\`, a small version of \`document.querySelectorAll\`. It returns the \`id\`s of every node that matches, in **document order**: a node comes before its children, and children are visited from first to last, each with all of its own children before the next one. The root itself can match.

A selector is one of three kinds:

| Selector | Matches nodes |
| --- | --- |
| \`"#intro"\` | whose \`id\` is \`intro\` |
| \`".site"\` | whose \`classes\` include \`site\` |
| \`"li"\` | whose \`tag\` is \`li\` |

| Call | Returns |
| --- | --- |
| \`selectAll(page, "#intro")\` | \`["intro"]\` |
| \`selectAll(page, ".site")\` | \`["top", "menu", "bottom"]\` |
| \`selectAll(page, "li")\` | \`["one", "two", "three"]\` |

Each node's \`children\` is a smaller tree of the same shape, so a function that handles one node can call itself on each child.`,
  functionName: "selectAll",
  starter: `function matches(node, selector) {
  if (selector.startsWith("#")) {
    return node.id === selector.slice(1);
  }
  // Still to do: ".class" and tag selectors.
  return false;
}

function selectAll(tree, selector) {
  const found = [];
  // This only looks at the root's children. Look at every node in the tree.
  for (const child of tree.children) {
    if (matches(child, selector)) {
      found.push(child.id);
    }
  }
  return found;
}
`,
  visibleTests: [
    { args: [page, "#intro"], expected: ["intro"] },
    { args: [page, ".site"], expected: ["top", "menu", "bottom"] },
    { args: [page, "li"], expected: ["one", "two", "three"] },
  ],
  hiddenTests: [
    { args: [page, ".done"], expected: ["two"], label: "a second class" },
    { args: [page, "#nope"], expected: [], label: "no match" },
    { args: [page, "body"], expected: ["page"], label: "the root itself matches" },
    {
      args: [page, ".links"],
      expected: ["menu", "list"],
      label: "matches in different branches, in document order",
    },
    { args: [page, "section"], expected: [], label: "a tag that is not on the page" },
    {
      args: [boxes, ".box"],
      expected: ["a", "b", "d"],
      label: "matches inside matches",
    },
  ],
  solution: `function matches(node, selector) {
  if (selector.startsWith("#")) {
    return node.id === selector.slice(1);
  }
  if (selector.startsWith(".")) {
    return node.classes.includes(selector.slice(1));
  }
  return node.tag === selector;
}

function selectAll(tree, selector) {
  const found = [];
  if (matches(tree, selector)) {
    found.push(tree.id);
  }
  for (const child of tree.children) {
    found.push(...selectAll(child, selector));
  }
  return found;
}
`,
  explanation: `The work splits into two jobs, each in its own function.

**Does one node match?** \`matches\` looks at the first character of the selector. \`#\` compares the id, \`.\` asks \`classes.includes\`, and anything else is a tag name. \`slice(1)\` drops the \`#\` or \`.\`.

**Visit every node.** \`selectAll\` checks the node it was given, then calls itself on each child and adds whatever that call found. Each child is a whole smaller tree, so the same few lines handle any depth. The **base case** is a node with no children: the loop does not run, and the call returns what it found at that node.

Checking the node **before** its children is what gives document order: \`a\` comes before \`b\`, and all of \`b\`'s branch (including \`d\`) comes before its sibling \`e\`. The browser's \`querySelectorAll\` returns elements in the same order.`,
  alternative: {
    code: `function selectAll(tree, selector) {
  const found = [];
  const toVisit = [tree];
  while (toVisit.length > 0) {
    const node = toVisit.pop();
    const hit =
      selector[0] === "#"
        ? node.id === selector.slice(1)
        : selector[0] === "."
          ? node.classes.includes(selector.slice(1))
          : node.tag === selector;
    if (hit) {
      found.push(node.id);
    }
    for (let i = node.children.length - 1; i >= 0; i--) {
      toVisit.push(node.children[i]);
    }
  }
  return found;
}
`,
    note: "No recursion: keep a list of nodes still to visit and take them from the end (a stack). Children go on in reverse so that the first child comes off first, which keeps document order. This version cannot run out of call stack on a very deep tree, but the recursive one is shorter and easier to read.",
  },
});
