import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "text-content",
  title: "textContent",
  definition:
    "An element property that holds all the text inside it, from its children too, as one string. Setting it replaces everything inside the element with plain text, so any tags in that text are shown as characters, never turned into elements. That makes it the safe way to show text a visitor typed.",
  example: {
    files: {
      "index.html":
        '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8" />\n    <title>Greeting</title>\n  </head>\n  <body>\n    <p id="greeting">Hello, <b>guest</b>!</p>\n    <script src="main.js"></script>\n  </body>\n</html>\n',
      "main.js":
        'const greeting = document.querySelector("#greeting");\nconsole.log(greeting.textContent);\ngreeting.textContent = "Hello, <b>Mira</b>!";\n',
    },
    mode: "dom",
  },
  mistakes: [
    "Using `innerHTML` to show text someone typed. Their text could contain tags; `textContent` shows them as plain characters.",
    "Expecting setting `textContent` to keep the child elements. It replaces everything inside with one piece of text.",
  ],
  lessons: ["the-dom/page-as-a-tree", "the-dom/text-attributes-classes"],
});
