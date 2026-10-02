import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "append",
  title: "append",
  definition:
    "An element method that puts elements or text inside it, after its last child: `list.append(item)`. `prepend` puts them before the first child, and `before` and `after` put them next to the element instead of inside it. Appending an element that is already on the page moves it.",
  example: {
    files: {
      "index.html":
        '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8" />\n    <title>Queue</title>\n  </head>\n  <body>\n    <ol id="queue">\n      <li>Ben</li>\n    </ol>\n    <script src="main.js"></script>\n  </body>\n</html>\n',
      "main.js":
        'const queue = document.querySelector("#queue");\nconst ana = document.createElement("li");\nana.textContent = "Ana";\nqueue.prepend(ana);\nconst cara = document.createElement("li");\ncara.textContent = "Cara";\nqueue.append(cara);\nqueue.after("Three people waiting.");\n',
    },
    mode: "dom",
  },
  mistakes: [
    'Passing a string when you mean an element: `list.append("item")` adds the word item as text, not the element in your `item` variable.',
    "Expecting `append` to copy an element. It moves it from wherever it was.",
  ],
  lessons: ["the-dom/creating-and-removing"],
});
