import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "inner-html",
  title: "innerHTML",
  definition:
    "An element property that holds the HTML inside it as a string, tags included. Setting it makes the browser read the string as HTML and build new elements from it. Use it only with HTML you wrote yourself: text a visitor typed belongs in [`textContent`](/reference/text-content), because their text could contain tags that run code.",
  example: {
    files: {
      "index.html":
        '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8" />\n    <title>Notice</title>\n  </head>\n  <body>\n    <p id="plain"></p>\n    <p id="built"></p>\n    <script src="main.js"></script>\n  </body>\n</html>\n',
      "main.js":
        'const message = "<b>Closed</b> on Monday";\ndocument.querySelector("#plain").textContent = message;\ndocument.querySelector("#built").innerHTML = message;\nconsole.log(document.querySelector("#built").innerHTML);\n',
    },
    mode: "dom",
  },
  mistakes: [
    "Putting text a visitor typed into `innerHTML`. Use `textContent`, which never turns text into elements.",
    "Adding to a list with `list.innerHTML += ...` in a loop. Each time, the browser rebuilds everything inside the list from text. Create elements and append them instead.",
  ],
  lessons: ["the-dom/text-attributes-classes"],
});
