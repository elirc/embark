import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "render",
  title: "Render",
  definition:
    "To draw the page from the data. A `render()` function reads the page's [state](/reference/state) and sets every text, class and list item that depends on it, rebuilding lists from scratch. Event handlers change the state and then call `render()`, so the page always matches the data.",
  example: {
    files: {
      "index.html":
        '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8" />\n    <title>Scores</title>\n  </head>\n  <body>\n    <ul id="scores"></ul>\n    <p id="best"></p>\n    <script src="main.js"></script>\n  </body>\n</html>\n',
      "main.js":
        'const state = { scores: [12, 30, 21] };\nconst list = document.querySelector("#scores");\nfunction render() {\n  list.textContent = "";\n  for (const score of state.scores) {\n    const li = document.createElement("li");\n    li.textContent = score;\n    list.append(li);\n  }\n  document.querySelector("#best").textContent = `Best: ${Math.max(...state.scores)}`;\n}\nrender();\nstate.scores.push(45);\nrender();\n',
    },
    mode: "dom",
  },
  mistakes: [
    "Changing the state and forgetting to call `render()`, so the page still shows the old data.",
    "Not emptying the list first, so every render adds another copy of every item.",
    "Editing the page directly in a handler. The next `render()` overwrites the change, or the page drifts away from the state.",
  ],
  lessons: ["the-dom/rendering-from-state"],
});
