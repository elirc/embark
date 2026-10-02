import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "html-element",
  title: "HTML element",
  definition:
    "One part of a web page: an opening tag, everything inside it and its closing tag, such as `<li>Tea</li>`. In the [DOM](/reference/dom) each element is an object whose properties, such as `tagName`, `children` and `textContent`, describe it.",
  example: {
    files: {
      "index.html":
        '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8" />\n    <title>Menu</title>\n  </head>\n  <body>\n    <ul>\n      <li>Tea</li>\n      <li>Toast</li>\n    </ul>\n    <script src="main.js"></script>\n  </body>\n</html>\n',
      "main.js":
        "const list = document.body.children[0];\nconsole.log(list.tagName);\nconsole.log(list.children.length);\nconsole.log(list.firstElementChild.textContent);\n",
    },
    mode: "dom",
  },
  mistakes: [
    "Expecting `tagName` in small letters. For HTML pages it is in capitals: `LI`, not `li`.",
    "Reading an element before the browser has built it. Keep the script tag at the end of the body.",
  ],
  lessons: ["the-dom/page-as-a-tree"],
});
