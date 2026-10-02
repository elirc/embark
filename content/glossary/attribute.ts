import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "attribute",
  title: "Attribute",
  definition:
    'An extra detail written inside an opening tag as `name="value"`, such as `id="menu"`, `class="sold-out"` or `href="map.html"`. Read one with `getAttribute(name)` and change it with `setAttribute(name, value)`. The values are always strings.',
  example: {
    files: {
      "index.html":
        '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8" />\n    <title>Links</title>\n  </head>\n  <body>\n    <a id="help" href="/help" title="Ask a question">Help</a>\n    <script src="main.js"></script>\n  </body>\n</html>\n',
      "main.js":
        'const link = document.querySelector("#help");\nconsole.log(link.getAttribute("href"));\nlink.setAttribute("title", "Read the guide");\nconsole.log(link.getAttribute("title"));\nconsole.log(link.getAttribute("target"));\n',
    },
    mode: "dom",
  },
  mistakes: [
    "Leaving out the quotes around an attribute value that contains a space, as in `title=Read me`. Always quote values.",
    "Expecting `getAttribute` to give a number. It gives a string, or `null` when the attribute is missing.",
  ],
  lessons: ["the-dom/page-as-a-tree", "the-dom/text-attributes-classes"],
});
