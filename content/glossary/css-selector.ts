import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "css-selector",
  title: "CSS selector",
  definition:
    'A short pattern that describes which elements you mean: `p` (every paragraph), `#total` (the element with `id="total"`), `.price` (every element with the class `price`), `[data-stock="0"]` (an attribute value) or `ul li` (every `li` inside a `ul`). Style sheets use selectors to style elements, and [`querySelector`](/reference/query-selector) uses them to find elements.',
  example: {
    files: {
      "index.html":
        '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8" />\n    <title>Selectors</title>\n  </head>\n  <body>\n    <h1 id="title">Fruit</h1>\n    <ul>\n      <li class="ripe">Pear</li>\n      <li>Plum</li>\n      <li class="ripe">Fig</li>\n    </ul>\n    <script src="main.js"></script>\n  </body>\n</html>\n',
      "main.js":
        'console.log(document.querySelector("#title").textContent);\nconsole.log(document.querySelectorAll("li").length);\nconsole.log(document.querySelectorAll(".ripe").length);\nconsole.log(document.querySelector("ul li.ripe").textContent);\n',
    },
    mode: "dom",
  },
  mistakes: [
    'Leaving out the `#` or the `.`: `"total"` looks for a `<total>` tag, not the element with that id or class.',
    "Putting a space in `li.ripe`. `li .ripe` means an element with class `ripe` inside an `li`, which is something else.",
  ],
  lessons: ["the-dom/selecting-elements"],
});
