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
      [node("h1", "title", []), node("nav", "menu", ["site", "links"])],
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

const plain = node(
  "div",
  "",
  ["wrap"],
  [node("section", "", [], [node("p", "", []), node("span", "deep", ["note", "small"])])],
);

const twice = node(
  "div",
  "",
  [],
  [
    node("ul", "", ["first"], [node("li", "x", [])]),
    node("ul", "", ["second"], [node("li", "x", [])]),
  ],
);

export default defineChallenge({
  id: "selector-path",
  track: "the-dom",
  title: "Path to an element",
  difficulty: "hard",
  access: "pro",
  concepts: ["dom-tree", "selectors", "recursion", "arrays", "strings"],
  statement: `Developer tools show where an element sits in the page as a path from the root, such as \`body#page > main#content > ul#list.links > li#two.item.done\`. Each step is a **label**: the tag, then \`#\` and the id if the node has one, then \`.\` and each class in order.

Write \`selectorPath(tree, id)\`. It finds the node whose \`id\` is \`id\` and returns the labels of every node from the root down to that node, joined with \`" > "\`. Each node is a plain object \`{ tag, id, classes, children }\`: \`id\` is \`""\` when the node has none, \`classes\` is an array of names and \`children\` is an array of nodes of the same shape. The tests use this page:

\`\`\`js
// body#page
//   header#top.site
//     h1#title
//     nav#menu.site.links
//   main#content
//     p#intro.lead
//     ul#list.links
//       li#one.item
//       li#two.item.done
//       li#three.item
//   footer#bottom.site
\`\`\`

| Call | Returns |
| --- | --- |
| \`selectorPath(page, "two")\` | \`"body#page > main#content > ul#list.links > li#two.item.done"\` |
| \`selectorPath(page, "page")\` | \`"body#page"\` |
| \`selectorPath(page, "missing")\` | \`null\` |

If no node has that id, return \`null\`. An empty \`id\` never matches. If two nodes share the id, use the first one in document order (a node before its children, children from first to last).

The hard part: you only know a node is on the path **after** you have found the target somewhere below it.`,
  functionName: "selectorPath",
  starter: `function label(node) {
  // Add the classes too: "." before each one.
  let text = node.tag;
  if (node.id !== "") {
    text += "#" + node.id;
  }
  return text;
}

function selectorPath(tree, id) {
  // This finds the node, but returns only its own label, not the path to it.
  if (tree.id === id) {
    return label(tree);
  }
  for (const child of tree.children) {
    const found = selectorPath(child, id);
    if (found !== null) {
      return found;
    }
  }
  return null;
}
`,
  visibleTests: [
    {
      args: [page, "two"],
      expected: "body#page > main#content > ul#list.links > li#two.item.done",
    },
    { args: [page, "page"], expected: "body#page" },
    { args: [page, "missing"], expected: null },
  ],
  hiddenTests: [
    {
      args: [page, "menu"],
      expected: "body#page > header#top.site > nav#menu.site.links",
      label: "a node in the first branch",
    },
    { args: [page, "bottom"], expected: "body#page > footer#bottom.site", label: "the last child" },
    {
      args: [page, "title"],
      expected: "body#page > header#top.site > h1#title",
      label: "no classes",
    },
    {
      args: [plain, "deep"],
      expected: "div.wrap > section > span#deep.note.small",
      label: "nodes on the way with no id or class",
    },
    { args: [plain, ""], expected: null, label: "an empty id never matches" },
    {
      args: [twice, "x"],
      expected: "div > ul.first > li#x",
      label: "the same id twice: the first one wins",
    },
  ],
  solution: `function label(node) {
  let text = node.tag;
  if (node.id !== "") {
    text += "#" + node.id;
  }
  for (const name of node.classes) {
    text += "." + name;
  }
  return text;
}

function findPath(node, id) {
  if (node.id === id) {
    return [label(node)];
  }
  for (const child of node.children) {
    const below = findPath(child, id);
    if (below !== null) {
      return [label(node), ...below];
    }
  }
  return null;
}

function selectorPath(tree, id) {
  if (id === "") {
    return null;
  }
  const path = findPath(tree, id);
  if (path === null) {
    return null;
  }
  return path.join(" > ");
}
`,
  explanation: `\`findPath\` returns an array of labels from the node it was given down to the target, or \`null\` if the target is not anywhere below it.

- **Base case:** the node is the target. The path is just its own label.
- **Recursive case:** ask each child in turn. The first child that returns a path has the target somewhere below it, so put this node's label in front of that path with \`[label(node), ...below]\` and return at once. If no child finds it, return \`null\`, and the caller tries its next child.

That "try a branch, and if it fails, go back and try the next" pattern is called **backtracking**. The labels are added while the calls return, from the target back up to the root, so each node is only added after you know the target is below it.

Returning as soon as a path is found is what makes the first match in document order win. The empty \`id\` is handled before the search starts, because many nodes have \`id: ""\`, and the root would match it straight away.

In the browser you would walk the other way: start from the element and follow \`element.parentElement\` up to the root, because every element knows its parent.`,
  alternative: {
    code: `function label(node) {
  return node.tag + (node.id ? "#" + node.id : "") + node.classes.map((c) => "." + c).join("");
}

function selectorPath(tree, id, trail = []) {
  if (id === "") {
    return null;
  }
  const here = [...trail, label(tree)];
  if (tree.id === id) {
    return here.join(" > ");
  }
  for (const child of tree.children) {
    const found = selectorPath(child, id, here);
    if (found !== null) {
      return found;
    }
  }
  return null;
}
`,
    note: "Carry the path so far downwards instead: each call adds its own label to a copy of the trail and passes it on. When the target is found, the whole path is already there. It builds a new array at every node, even on branches that lead nowhere, while the first version only builds the one path that matters.",
  },
});
