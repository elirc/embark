import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "create-element",
  title: "createElement",
  definition:
    '`document.createElement(tag)` makes a brand-new, empty element, such as `document.createElement("li")`. It exists only in your variable until you attach it to the page with [`append`](/reference/append), `prepend`, `before` or `after`.',
  example: {
    files: {
      "index.html":
        '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8" />\n    <title>Shopping</title>\n  </head>\n  <body>\n    <ul id="shopping"></ul>\n    <script src="main.js"></script>\n  </body>\n</html>\n',
      "main.js":
        'const list = document.querySelector("#shopping");\nfor (const food of ["Rice", "Beans", "Limes"]) {\n  const item = document.createElement("li");\n  item.textContent = food;\n  list.append(item);\n}\nconsole.log(list.children.length);\n',
    },
    mode: "dom",
  },
  mistakes: [
    "Creating an element and never attaching it. Nothing shows until it is appended to something on the page.",
    "Creating one element before a loop and appending it on every round. An element can only be in one place, so it just moves; create a new one inside the loop.",
  ],
  lessons: ["the-dom/creating-and-removing"],
});
