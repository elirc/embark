import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "inline-style",
  title: "Inline style",
  definition:
    'A style written into one element\'s own `style` attribute. Scripts set one through the `style` property, with CSS names in camel case: `box.style.backgroundColor = "gold"`. Use it for values your code works out; for on and off states, adding or removing a class with [`classList`](/reference/class-list) keeps the look in the CSS.',
  example: {
    files: {
      "index.html":
        '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8" />\n    <title>Progress</title>\n  </head>\n  <body>\n    <div id="bar">Loading</div>\n    <script src="main.js"></script>\n  </body>\n</html>\n',
      "main.js":
        'const bar = document.querySelector("#bar");\nconst percent = 60;\nbar.style.width = `${percent}%`;\nbar.style.backgroundColor = "gold";\nconsole.log(bar.getAttribute("style"));\n',
    },
    mode: "dom",
  },
  mistakes: [
    "Writing the CSS name with a dash, as in `style.background-color`. JavaScript reads that as a subtraction; use `style.backgroundColor`.",
    'Forgetting the unit: `style.width = 60` does nothing, while `style.width = "60%"` works.',
  ],
  lessons: ["the-dom/text-attributes-classes"],
});
