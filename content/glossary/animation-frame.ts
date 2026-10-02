import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "animation-frame",
  title: "Animation frame",
  definition:
    "One call of a function the browser runs just before it draws the screen, requested with `requestAnimationFrame(fn)`. It happens about as often as the screen refreshes, usually around 60 times a second. One request gives one call, so an animation's function asks for the next frame itself until it is done; `cancelAnimationFrame(id)` cancels a request.",
  example: {
    files: {
      "index.html":
        '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8" />\n    <title>Grow</title>\n    <style>\n      #bar { height: 20px; width: 0; background: teal; }\n    </style>\n  </head>\n  <body>\n    <div id="bar"></div>\n    <script src="main.js"></script>\n  </body>\n</html>\n',
      "main.js":
        'const bar = document.querySelector("#bar");\nlet width = 0;\nfunction grow() {\n  width = width + 3;\n  bar.style.width = `${width}px`;\n  if (width < 240) {\n    requestAnimationFrame(grow);\n  }\n}\nrequestAnimationFrame(grow);\n',
    },
    mode: "dom",
  },
  mistakes: [
    "Expecting one `requestAnimationFrame(fn)` call to keep calling `fn`. It calls it once; ask again inside `fn`.",
    "Asking for the next frame with no stop condition, so the animation never ends.",
    "Writing `requestAnimationFrame(step())`, which calls `step` at once instead of passing it.",
  ],
  lessons: ["the-dom/timers-and-animation"],
});
