import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "dom-node",
  title: "DOM node",
  definition:
    "Any single piece of the [DOM](/reference/dom) tree. Elements are nodes, and so is the text inside them, even the line breaks between tags. `children` lists only the element nodes inside an element; `childNodes` lists every node, text included.",
  example: {
    files: {
      "index.html":
        '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8" />\n    <title>Nodes</title>\n  </head>\n  <body>\n    <ul>\n      <li>Oats</li>\n      <li>Milk</li>\n    </ul>\n    <script src="main.js"></script>\n  </body>\n</html>\n',
      "main.js":
        "const list = document.body.children[0];\nconsole.log(list.children.length); // the two li elements\nconsole.log(list.childNodes.length); // the li elements and the line breaks around them\n",
    },
    mode: "dom",
  },
  mistakes: [
    "Using `childNodes` or `firstChild` when you want elements. They include text nodes, so the first one is often just a line break. Use `children` and `firstElementChild`.",
  ],
  lessons: ["the-dom/page-as-a-tree"],
});
