import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "event",
  title: "Event",
  definition:
    'Something that happens on a page, such as a click, a key press or a change to a text box. The browser announces each event on the element where it happened, and calls any [event listener](/reference/event-listener) waiting for that type: `"click"`, `"input"`, `"keydown"`, `"change"`, `"submit"` and many more.',
  example: {
    files: {
      "index.html":
        '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8" />\n    <title>Bell</title>\n  </head>\n  <body>\n    <button id="bell">Ring the bell</button>\n    <p id="rings">Rings: 0</p>\n    <script src="main.js"></script>\n  </body>\n</html>\n',
      "main.js":
        'const bell = document.querySelector("#bell");\nconst rings = document.querySelector("#rings");\nlet count = 0;\nbell.addEventListener("click", () => {\n  count = count + 1;\n  rings.textContent = `Rings: ${count}`;\n});\n',
    },
    mode: "dom",
  },
  mistakes: [
    'Writing the event type with `on` in front, as in `"onclick"`. `addEventListener` takes the plain type: `"click"`.',
    'Expecting `"change"` to fire while someone types in a text box. Use `"input"` for every keystroke.',
  ],
  lessons: ["the-dom/events"],
});
