import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "document",
  title: "document",
  definition:
    "A variable the browser creates for every page script. It holds the root of the [DOM](/reference/dom) tree, so every search and change starts there: `document.body` is the `<body>` element, `document.title` is the text in the browser tab, and `document.querySelector(...)` finds elements.",
  example: {
    files: {
      "index.html":
        '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8" />\n    <title>Library</title>\n  </head>\n  <body>\n    <h1>Library</h1>\n    <script src="main.js"></script>\n  </body>\n</html>\n',
      "main.js":
        'console.log(document.title);\nconsole.log(document.body.tagName);\ndocument.title = "Library (open)";\nconsole.log(document.title);\n',
    },
    mode: "dom",
  },
  mistakes: [
    "Using `document` in a program that runs outside a web page. It only exists in page (dom) mode.",
    "Writing `Document` with a capital letter. The page's variable is `document`.",
  ],
  lessons: ["the-dom/page-as-a-tree"],
});
