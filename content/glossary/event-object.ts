import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "event-object",
  title: "Event object",
  definition:
    'The object the browser passes to an [event listener](/reference/event-listener), describing what happened. `event.type` is the kind of event, `event.target` is the element it happened on (for a text box, `event.target.value` is its text), and for keyboard events `event.key` names the key, such as `"Enter"` or `"a"`.',
  example: {
    files: {
      "index.html":
        '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8" />\n    <title>Keys</title>\n  </head>\n  <body>\n    <input id="box" value="hello" />\n    <p id="last">No key yet.</p>\n    <script src="main.js"></script>\n  </body>\n</html>\n',
      "main.js":
        'const box = document.querySelector("#box");\nconst last = document.querySelector("#last");\nbox.addEventListener("keydown", (event) => {\n  last.textContent = `${event.type}: ${event.key} in a box holding \"${event.target.value}\"`;\n});\n',
    },
    mode: "dom",
  },
  mistakes: [
    "Using `event` in a listener without a parameter to receive it. Write `(event) => { ... }`.",
    "Reading `event.target.value` on an element that is not a form field. Only inputs, text areas and similar fields have a `value`.",
  ],
  lessons: ["the-dom/events"],
});
