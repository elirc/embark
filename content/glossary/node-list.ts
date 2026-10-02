import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "node-list",
  title: "NodeList",
  definition:
    "The list `querySelectorAll` gives back: the matching elements in page order. It has `length` and indexes, works with a [for...of loop](/reference/for-of-loop) and has a `forEach` method, but it is not an array, so it has no `map` or `filter`. Copy it into an array with `[...list]` when you need those.",
  example: {
    files: {
      "index.html":
        '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8" />\n    <title>Tags</title>\n  </head>\n  <body>\n    <span class="tag">red</span>\n    <span class="tag">blue</span>\n    <span class="tag">green</span>\n    <script src="main.js"></script>\n  </body>\n</html>\n',
      "main.js":
        'const tags = document.querySelectorAll(".tag");\nconsole.log(tags.length);\nfor (const tag of tags) {\n  tag.textContent = tag.textContent.toUpperCase();\n}\nconst words = [...tags].map((tag) => tag.textContent);\nconsole.log(words.join(", "));\n',
    },
    mode: "dom",
  },
  mistakes: [
    "Calling `map` or `filter` on a NodeList. They are array methods; spread it into an array first.",
    'Setting a property on the whole list, as in `tags.textContent = "x"`. That changes nothing on the page; loop over the list and set it on each element.',
  ],
  lessons: ["the-dom/selecting-elements"],
});
