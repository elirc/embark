import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "event-bubbling",
  title: "Event bubbling",
  definition:
    "The way most events travel after they happen: first to the element where they started (`event.target`), then up through each parent to `document`, running each element's listeners on the way. A listener on a parent therefore hears events from all of its children. `event.stopPropagation()` ends the journey.",
  example: {
    files: {
      "index.html":
        '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8" />\n    <title>Bubbling</title>\n  </head>\n  <body>\n    <div id="outer">\n      <button id="inner">Press</button>\n    </div>\n    <script src="main.js"></script>\n  </body>\n</html>\n',
      "main.js":
        'document.querySelector("#outer").addEventListener("click", (event) => {\n  console.log(`outer heard a click on ${event.target.id}`);\n});\ndocument.querySelector("#inner").addEventListener("click", () => {\n  console.log("inner heard it first");\n});\ndocument.querySelector("#inner").click();\n',
    },
    mode: "dom",
  },
  mistakes: [
    "Expecting listeners to run in the order they were added. They run in tree order, from the target upwards.",
    "Forgetting that a parent's listener also runs for its children's clicks, so one click triggers two reactions.",
    "Expecting `focus` and `blur` to bubble. They do not; `focusin` and `focusout` do.",
  ],
  lessons: ["the-dom/bubbling-and-delegation"],
});
