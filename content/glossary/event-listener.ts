import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "event-listener",
  title: "Event listener",
  definition:
    "A function the browser calls every time a given [event](/reference/event) happens on an element. Add one with `element.addEventListener(type, listener)` and take it away with `removeEventListener(type, listener)`, passing the same function. A listener is a [callback](/reference/callback): adding it does not run it.",
  example: {
    files: {
      "index.html":
        '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8" />\n    <title>Prize</title>\n  </head>\n  <body>\n    <button id="claim">Claim the prize</button>\n    <p id="prize">One prize left.</p>\n    <script src="main.js"></script>\n  </body>\n</html>\n',
      "main.js":
        'const button = document.querySelector("#claim");\nconst prize = document.querySelector("#prize");\n\nfunction claim() {\n  prize.textContent = "Claimed!";\n  button.removeEventListener("click", claim);\n  console.log("listener removed");\n}\nbutton.addEventListener("click", claim);\nbutton.click();\nbutton.click();\n',
    },
    mode: "dom",
  },
  mistakes: [
    'Calling the function while adding it, as in `addEventListener("click", claim())`. Pass `claim` without brackets.',
    "Trying to remove an arrow function by writing it again. A new arrow function is a different function, so nothing is removed; use a named function.",
  ],
  lessons: ["the-dom/events"],
});
