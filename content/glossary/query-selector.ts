import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "query-selector",
  title: "querySelector",
  definition:
    "A method that takes a [CSS selector](/reference/css-selector) as a string and gives back the first matching element, or `null` when nothing matches. `querySelectorAll` gives back every match as a [NodeList](/reference/node-list). Call them on `document` to search the whole page, or on an element to search only inside it.",
  example: {
    files: {
      "index.html":
        '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8" />\n    <title>Scores</title>\n  </head>\n  <body>\n    <p id="score">Score: 0</p>\n    <ul id="players">\n      <li>Ana</li>\n      <li>Ben</li>\n    </ul>\n    <script src="main.js"></script>\n  </body>\n</html>\n',
      "main.js":
        'const score = document.querySelector("#score");\nscore.textContent = "Score: 12";\nconst players = document.querySelector("#players");\nconsole.log(players.querySelectorAll("li").length);\nconsole.log(document.querySelector("#missing"));\n',
    },
    mode: "dom",
  },
  mistakes: [
    "Using the result without checking the selector. When nothing matches you get `null`, and the next line stops with `TypeError: Cannot set properties of null`.",
    "Using `querySelector` when you mean every match. It only ever gives back the first one.",
  ],
  lessons: ["the-dom/selecting-elements"],
});
