import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "prevent-default",
  title: "preventDefault",
  definition:
    "A method of the event object, `event.preventDefault()`, that cancels what the browser would normally do in reaction to the event, its default action. In a `submit` handler it stops the browser from sending the [form](/reference/form) and loading a new page, so your JavaScript can handle the data instead.",
  example: {
    files: {
      "index.html":
        '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8" />\n    <title>Notes</title>\n  </head>\n  <body>\n    <form id="note-form">\n      <input id="note" value="Buy bread" />\n      <button>Save</button>\n    </form>\n    <p id="saved"></p>\n    <script src="main.js"></script>\n  </body>\n</html>\n',
      "main.js":
        'const form = document.querySelector("#note-form");\nconst note = document.querySelector("#note");\nform.addEventListener("submit", (event) => {\n  event.preventDefault();\n  document.querySelector("#saved").textContent = `Saved: ${note.value}`;\n});\n',
    },
    mode: "dom",
  },
  mistakes: [
    "Forgetting the call, so the page reloads the moment the form is sent and everything your code did disappears.",
    "Writing `event.preventDefault` without brackets. That only reads the method; it does not call it.",
    "Calling it on a click event when you meant to handle the form's submit event.",
  ],
  lessons: ["the-dom/forms-and-validation"],
});
