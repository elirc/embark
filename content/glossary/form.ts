import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "form",
  title: "HTML form",
  definition:
    "The part of a page where people type and choose things, written as a `<form>` element around controls such as `<input>`, `<select>` and `<button>`. Text boxes and drop-down lists keep their content in `value`, always a string; a checkbox says whether it is ticked in `checked`. Sending a form fires a `submit` event.",
  example: {
    files: {
      "index.html":
        '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8" />\n    <title>Seats</title>\n  </head>\n  <body>\n    <form>\n      <input id="seats" type="number" value="3" />\n      <label><input id="aisle" type="checkbox" checked /> Aisle</label>\n    </form>\n    <script src="main.js"></script>\n  </body>\n</html>\n',
      "main.js":
        'const seats = document.querySelector("#seats");\nconst aisle = document.querySelector("#aisle");\nconsole.log(seats.value, typeof seats.value);\nconsole.log(Number(seats.value) * 2);\nconsole.log(aisle.checked);\n',
    },
    mode: "dom",
  },
  mistakes: [
    "Doing sums with `input.value` directly. It is a string, so `+` joins text; convert it with `Number()` first.",
    'Reading a checkbox\'s `value`, which is `"on"` whether it is ticked or not. Read `checked` instead.',
    "Reading a control once when the page loads instead of inside the event handler, so you always get what it held at the start.",
  ],
  lessons: ["the-dom/forms-and-validation"],
});
