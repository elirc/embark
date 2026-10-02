import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "event-delegation",
  title: "Event delegation",
  definition:
    "Handling the events of many children with one listener on their parent, relying on [event bubbling](/reference/event-bubbling). The listener finds the child that matters with `event.target.closest(selector)` or `event.target.matches(selector)`. It also works for children added later, because the parent was there all along.",
  example: {
    files: {
      "index.html":
        '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8" />\n    <title>Votes</title>\n  </head>\n  <body>\n    <ul id="votes">\n      <li><button class="vote">Apples</button></li>\n      <li><button class="vote">Pears</button></li>\n    </ul>\n    <script src="main.js"></script>\n  </body>\n</html>\n',
      "main.js":
        'const votes = document.querySelector("#votes");\nvotes.addEventListener("click", (event) => {\n  const button = event.target.closest(".vote");\n  if (!button) {\n    return;\n  }\n  console.log(`A vote for ${button.textContent}`);\n});\nconst later = document.createElement("button");\nlater.className = "vote";\nlater.textContent = "Plums";\nvotes.append(later);\nlater.click();\n',
    },
    mode: "dom",
  },
  mistakes: [
    "Using `event.target` directly when the child has elements inside it. A click on an icon inside a button makes the icon the target; `closest` walks up to the button.",
    "Forgetting to check for `null`, so a click on the gaps between children throws a TypeError.",
    "Using `event.currentTarget`, which is always the parent with the listener, not the child that was clicked.",
  ],
  lessons: ["the-dom/bubbling-and-delegation"],
});
