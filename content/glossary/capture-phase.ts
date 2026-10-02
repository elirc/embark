import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "capture-phase",
  title: "Capture phase",
  definition:
    "The first half of an event's journey, before [event bubbling](/reference/event-bubbling): the event travels down from `document` to its target. Listeners run during this phase only when added with `{ capture: true }`, so a capturing listener on a parent runs before the target's own listeners.",
  example: {
    files: {
      "index.html":
        '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8" />\n    <title>Capturing</title>\n  </head>\n  <body>\n    <div id="box">\n      <button id="go">Go</button>\n    </div>\n    <script src="main.js"></script>\n  </body>\n</html>\n',
      "main.js":
        'const box = document.querySelector("#box");\nbox.addEventListener("click", () => console.log("box, bubbling"));\nbox.addEventListener("click", () => console.log("box, capturing"), { capture: true });\ndocument.querySelector("#go").addEventListener("click", () => console.log("button"));\ndocument.querySelector("#go").click();\n',
    },
    mode: "dom",
  },
  mistakes: [
    "Expecting `{ capture: true }` to make a listener run instead of the bubbling ones. It only makes it run earlier, on the way down.",
    "Removing a capturing listener without `{ capture: true }`: `removeEventListener` must be given the same capture setting.",
  ],
  lessons: ["the-dom/bubbling-and-delegation"],
});
