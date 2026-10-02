import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "dom",
  title: "DOM",
  definition:
    "Short for Document Object Model: the tree of objects the browser builds from a page's [HTML](/reference/html). Every tag becomes an element object, nested elements become its children, and your script reads and changes the page through it, starting from [`document`](/reference/document). Change the DOM and the page on screen changes with it.",
  example: {
    files: {
      "index.html":
        '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8" />\n    <title>Garden</title>\n  </head>\n  <body>\n    <h1>Garden</h1>\n    <p>Three beds are ready.</p>\n    <script src="main.js"></script>\n  </body>\n</html>\n',
      "main.js":
        'const heading = document.body.children[0];\nconsole.log(heading.parentElement.tagName);\nheading.textContent = "Riverside garden";\n',
    },
    mode: "dom",
  },
  mistakes: [
    "Thinking that changing the DOM changes the HTML file. It changes the page in the browser only; run the code again and the page starts from the file.",
  ],
  lessons: ["the-dom/page-as-a-tree"],
});
