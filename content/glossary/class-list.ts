import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "class-list",
  title: "classList",
  definition:
    "An element property for changing its classes one at a time: `add(name)`, `remove(name)`, `toggle(name)` (add if missing, remove if present) and `contains(name)` (`true` or `false`). The other classes stay as they are, unlike setting `className`, which replaces them all.",
  example: {
    files: {
      "index.html":
        '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8" />\n    <title>Classes</title>\n    <style>\n      .card { border: 2px solid #9aa5b1; padding: 8px; }\n      .chosen { border-color: #2f6fde; }\n    </style>\n  </head>\n  <body>\n    <div id="plan" class="card">Weekly plan</div>\n    <script src="main.js"></script>\n  </body>\n</html>\n',
      "main.js":
        'const plan = document.querySelector("#plan");\nplan.classList.add("chosen");\nconsole.log(plan.className);\nplan.classList.toggle("chosen");\nconsole.log(plan.classList.contains("chosen"));\nplan.classList.toggle("chosen");\n',
    },
    mode: "dom",
  },
  mistakes: [
    'Putting a dot in the name, as in `classList.add(".late")`. The dot belongs to selectors; the class name is just `late`.',
    "Setting `className` to add a class. It replaces every class the element had.",
  ],
  lessons: ["the-dom/text-attributes-classes"],
});
