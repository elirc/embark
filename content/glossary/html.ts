import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "html",
  title: "HTML",
  definition:
    "The language that describes what is on a web page. It is made of tags in angle brackets, such as `<h1>` and `</h1>`, that wrap text and other tags. The browser reads it and builds the [DOM](/reference/dom) from it.",
  example: {
    files: {
      "index.html":
        '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8" />\n    <title>Tide times</title>\n  </head>\n  <body>\n    <h1>Tide times</h1>\n    <p>High tide at <strong>14:20</strong>.</p>\n    <script src="main.js"></script>\n  </body>\n</html>\n',
      "main.js": "console.log(document.body.children[1].textContent);\n",
    },
    mode: "dom",
  },
  mistakes: [
    "Forgetting the closing tag, as in `<p>Hello` without `</p>`. The browser guesses where the element ends, and it may guess differently from what you meant.",
    "Closing tags in the wrong order, as in `<p><strong>Hi</p></strong>`. Close the inner tag first.",
  ],
  lessons: ["the-dom/page-as-a-tree"],
});
