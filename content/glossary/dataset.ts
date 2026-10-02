import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "dataset",
  title: "dataset",
  definition:
    'An element property that gives access to its `data-` [attributes](/reference/attribute), the ones you invent to store extra facts on an element. `data-price="4"` is read as `element.dataset.price`; a name with dashes becomes camel case, so `data-unit-price` is `dataset.unitPrice`. The values are always strings.',
  example: {
    files: {
      "index.html":
        '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8" />\n    <title>Shop</title>\n  </head>\n  <body>\n    <button id="buy" data-unit-price="4" data-item="Pear">Buy a pear</button>\n    <script src="main.js"></script>\n  </body>\n</html>\n',
      "main.js":
        'const button = document.querySelector("#buy");\nconsole.log(button.dataset.item);\nconsole.log(button.dataset.unitPrice * 3);\nbutton.dataset.item = "Plum";\nconsole.log(button.getAttribute("data-item"));\n',
    },
    mode: "dom",
  },
  mistakes: [
    "Writing the dashed name after `dataset`, as in `dataset.unit-price`. Use camel case: `dataset.unitPrice`.",
    'Adding a dataset value to a number with `+`. The value is a string, so `"4" + 1` is `"41"`. Convert it with `Number(...)` first.',
  ],
  lessons: ["the-dom/text-attributes-classes"],
});
