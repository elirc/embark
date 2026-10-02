import { defineProject, files, mdx } from "@/lib/content/define";

/** index.html is given whole; main.js keeps a two-line title comment above the learner's code. */
const scaffold = [
  { file: "index.html", fromLine: 1, toLine: 47 },
  { file: "main.js", fromLine: 1, toLine: 2 },
];

type PageEvent =
  | { type: "click"; selector: string }
  | { type: "input"; selector: string; value: string }
  | { type: "keydown"; selector: string; key: string };

const click = (selector: string): PageEvent => ({ type: "click", selector });
const slide = (selector: string, value: number): PageEvent => ({
  type: "input",
  selector,
  value: String(value),
});
const press = (selector: string, key: string): PageEvent => ({ type: "keydown", selector, key });

/** A dom check on the text of `selector`, optionally after `events`. */
const text = (selector: string, expected: string, message: string, events?: PageEvent[]) => ({
  type: "dom" as const,
  selector,
  text: expected,
  ...(events ? { events } : {}),
  message,
});

/** A dom check on the computed background colour of `selector`. */
const background = (selector: string, rgb: string, message: string, events?: PageEvent[]) => ({
  type: "dom" as const,
  selector,
  style: { property: "background-color", value: rgb },
  ...(events ? { events } : {}),
  message,
});

/** A dom check on how many elements match `selector` after `events`. */
const count = (selector: string, n: number, message: string, events: PageEvent[]) => ({
  type: "dom" as const,
  selector,
  count: n,
  events,
  message,
});

const call = (fn: string, args: unknown[], expected: unknown, message: string) => ({
  type: "call" as const,
  fn,
  args,
  expected,
  message,
});

export default defineProject({
  slug: "colour-mixer",
  track: "the-dom",
  title: "Colour mixer",
  pitch:
    "Build a colour mixer: three sliders for red, green and blue that paint a big swatch as you drag them. You will read slider values when they move, build colour codes in two formats, set styles from JavaScript, switch the label between light and dark text so it stays readable, and keep a palette of saved swatches that bring their colour back when you click them. Every line you write changes something you can see and drag.",
  minutes: 150,
  access: "free",
  concepts: [
    "dom",
    "query-selector",
    "events",
    "styles",
    "class-list",
    "creating-elements",
    "number-to-hex",
    "arrays-of-objects",
  ],
  prerequisites: [
    "the-dom/page-as-a-tree",
    "the-dom/selecting-elements",
    "the-dom/text-attributes-classes",
    "the-dom/creating-and-removing",
    "the-dom/events",
    "arrays-and-objects/changing-arrays",
    "arrays-and-objects/for-of",
    "arrays-and-objects/map-filter-find",
    "arrays-and-objects/objects",
    "functions/parameters-and-return",
  ],
  mode: "dom",
  helpers: [],
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      summary: "Meet the project: sliders that mix a colour you can save.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "what-you-will-learn",
      title: "What you will learn",
      summary: "Reading inputs, setting styles and classes, and drawing elements from an array.",
      kind: "intro",
      body: mdx("steps/02-what-you-will-learn.mdx"),
    },
    {
      id: "what-you-are-building",
      title: "What you are building",
      summary: "Run the finished mixer, drag the sliders and save a few swatches.",
      kind: "concept",
      body: mdx("steps/03-what-you-are-building.mdx"),
      example: { files: files("solution"), mode: "dom" },
    },
    {
      id: "reading-a-slider",
      title: "Reading a slider",
      summary: "Find an input, read its value and react to the input event.",
      kind: "concept",
      body: mdx("steps/04-reading-a-slider.mdx"),
      example: {
        files: {
          "index.html":
            '<!doctype html>\n<html lang="en">\n  <body style="font-family: system-ui, sans-serif">\n    <label for="volume">Volume</label>\n    <input id="volume" type="range" min="0" max="10" value="3" />\n    <p id="volume-label">?</p>\n    <script src="main.js"></script>\n  </body>\n</html>\n',
          "main.js":
            'const volume = document.querySelector("#volume");\nconst volumeLabel = document.querySelector("#volume-label");\n\nfunction show() {\n  volumeLabel.textContent = `Volume: ${volume.value} of 10`;\n  console.log(volume.value, typeof volume.value);\n}\n\nvolume.addEventListener("input", show);\nshow();\n',
        },
        mode: "dom",
      },
    },
    {
      id: "read-the-sliders",
      title: "Read the sliders",
      summary: "Show each slider's number next to it, and keep it up to date.",
      kind: "practice",
      body: mdx("steps/05-read-the-sliders.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "show-start-values",
          text: "Select the three sliders and their `<output>` labels, write a function `update()` that copies each slider's `value` into its label, and call `update()` once at the bottom of the file.",
          checks: [
            text(
              "#red-value",
              "64",
              "When the page loads, the red label should show the red slider's value.",
            ),
            text(
              "#green-value",
              "160",
              "When the page loads, the green label should show the green slider's value.",
            ),
            text(
              "#blue-value",
              "208",
              "When the page loads, the blue label should show the blue slider's value.",
            ),
          ],
          hints: [
            'Find each element once, at the top, with `document.querySelector("#red")`, `document.querySelector("#red-value")` and so on. Then `update` sets three texts.',
            "A slider's `value` property holds its position, and an element's `textContent` is the text inside it. See the [text, attributes and classes](/lessons/the-dom/text-attributes-classes) lesson.",
            'const red = document.querySelector("#___");\nconst redValue = document.querySelector("#___-_____");\n// ... the same for green and blue\n\nfunction update() {\n  redValue.___________ = red._____;\n  // ... green and blue\n}\n\nupdate();',
          ],
        },
        {
          id: "follow-the-sliders",
          text: "Make the labels follow the sliders: listen for the `input` event on each slider and call `update` when it fires.",
          checks: [
            text(
              "#red-value",
              "200",
              "Dragging the red slider should update the red label straight away.",
              [slide("#red", 200)],
            ),
            text(
              "#green-value",
              "15",
              "Dragging the green slider should update the green label straight away.",
              [slide("#green", 15)],
            ),
            text(
              "#blue-value",
              "99",
              "Dragging the blue slider should update the blue label straight away.",
              [slide("#blue", 99)],
            ),
          ],
          hints: [
            "Each slider needs its own listener, and all three can call the same function.",
            '`element.addEventListener("input", update)` runs `update` every time the slider moves. Pass the function\'s name without brackets: it is a [callback](/reference/callback). See the [events](/lessons/the-dom/events) lesson.',
            'red.________________("_____", update);\ngreen.addEventListener("input", ______);\nblue.addEventListener("input", update);',
          ],
        },
      ],
      filesAfter: files("after/read-the-sliders"),
    },
    {
      id: "changing-styles",
      title: "Changing styles",
      summary: "Set an element's style from JavaScript, and build CSS colour text.",
      kind: "concept",
      body: mdx("steps/06-changing-styles.mdx"),
      example: {
        files: {
          "index.html":
            '<!doctype html>\n<html lang="en">\n  <body style="font-family: system-ui, sans-serif">\n    <div id="box">A box</div>\n    <script src="main.js"></script>\n  </body>\n</html>\n',
          "main.js":
            'const box = document.querySelector("#box");\n\nconst size = 140;\nconst r = 250;\nconst g = 200;\nconst b = 40;\n\nbox.style.width = `${size}px`;\nbox.style.padding = "16px";\nbox.style.borderRadius = "12px";\nbox.style.backgroundColor = `rgb(${r}, ${g}, ${b})`;\n\nconsole.log(box.style.backgroundColor);\nconsole.log(Number("42") + 1, "42" + 1);\n',
        },
        mode: "dom",
      },
    },
    {
      id: "paint-the-swatch",
      title: "Paint the swatch",
      summary: "Turn the three slider values into a colour and paint the swatch with it.",
      kind: "practice",
      body: mdx("steps/07-paint-the-swatch.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "paint-swatch",
          text: "In `update`, set the background colour of `#swatch` to `rgb(r, g, b)`, built from the three slider values.",
          checks: [
            background(
              "#swatch",
              "rgb(64, 160, 208)",
              "When the page loads, the swatch should be painted in the sliders' colour.",
            ),
            background(
              "#swatch",
              "rgb(255, 160, 208)",
              "Dragging a slider should repaint the swatch in the new colour.",
              [slide("#red", 255)],
            ),
          ],
          hints: [
            "Build the colour text with a template literal, then give it to the swatch's `style`.",
            "`element.style.backgroundColor` sets an inline style, and its value is the same text you would write in CSS. A [template literal](/reference/template-literal) fills `${}` gaps with values. See the Changing styles step.",
            'const swatch = document.querySelector("#______");\n\n// inside update():\nconst r = Number(red.value);\n// ... g and b\nswatch.style._______________ = `rgb(${_}, ${_}, ${_})`;',
          ],
        },
        {
          id: "show-rgb-text",
          text: "Show the same `rgb(...)` text inside `#rgb`, so it can be copied into a style sheet.",
          checks: [
            text(
              "#rgb",
              "rgb(64, 160, 208)",
              "When the page loads, `#rgb` should show the colour in `rgb(...)` form, with a comma and a space between the numbers.",
            ),
            text(
              "#rgb",
              "rgb(64, 160, 0)",
              "Dragging a slider should update the `rgb(...)` text too.",
              [slide("#blue", 0)],
            ),
          ],
          hints: [
            "You already build the colour text for the swatch. Keep it in a variable and use it twice.",
            "Store the [template literal](/reference/template-literal) in a `const` inside `update`, then set both the style and the `textContent` of `#rgb` from it.",
            'const rgbLabel = document.querySelector("#___");\n\n// inside update():\nconst rgb = `rgb(${r}, ${g}, ${b})`;\nswatch.style.backgroundColor = ___;\nrgbLabel.___________ = ___;',
          ],
        },
      ],
      filesAfter: files("after/paint-the-swatch"),
    },
    {
      id: "numbers-in-hex",
      title: "Numbers in hex",
      summary: "Write a number in base 16 with toString(16), and pad it to two digits.",
      kind: "concept",
      body: mdx("steps/08-numbers-in-hex.mdx"),
      example: {
        files: {
          "main.js":
            'const big = 255;\nconst small = 10;\n\nconsole.log(big.toString(16));\nconsole.log(small.toString(16));\nconsole.log("a".padStart(2, "0"));\nconsole.log("ff".padStart(2, "0"));\nconsole.log(small.toString(16).padStart(2, "0").toUpperCase());\n\nconst text = "160";\nconsole.log(text.toString(16));\nconsole.log(Number(text).toString(16));\n',
        },
        mode: "console",
      },
    },
    {
      id: "the-hex-code",
      title: "The hex code",
      summary: "Write toHex and hexColour, and show the colour as a hex code.",
      kind: "practice",
      body: mdx("steps/09-the-hex-code.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "hex-code",
          text: "Write `toHex(n)`, which returns two hex digits in capitals (such as `0A`), and `hexColour(r, g, b)`, which returns a code such as `#40A0D0`. Show the slider colour's hex code in `#hex`.",
          checks: [
            call("toHex", [255], "FF", "`toHex(255)` should give two hex digits in capitals."),
            call(
              "toHex",
              [10],
              "0A",
              "Numbers below 16 need a 0 in front, so every part has two digits.",
            ),
            call("toHex", [0], "00", "`toHex(0)` should give two digits as well."),
            call(
              "hexColour",
              [64, 160, 208],
              "#40A0D0",
              "`hexColour` should join a # and the three two-digit parts in the order red, green, blue.",
            ),
            call(
              "hexColour",
              [255, 0, 15],
              "#FF000F",
              "`hexColour` should pad every part, including the middle one.",
            ),
            text(
              "#hex",
              "#40A0D0",
              "When the page loads, `#hex` should show the sliders' colour as a hex code. Make sure `update` passes numbers, not text, to `hexColour`.",
            ),
            text("#hex", "#4000D0", "Dragging a slider should update the hex code.", [
              slide("#green", 0),
            ]),
          ],
          hints: [
            "`toHex` is one line: convert, pad, then capitalise. `hexColour` calls `toHex` three times and joins the parts after a `#`.",
            '`n.toString(16)` writes a number in base 16, and `padStart(2, "0")` adds a 0 in front when the text is shorter than 2. Both are [methods](/reference/method). See the Numbers in hex step.',
            'function toHex(n) {\n  return n.________(16).________(2, "0").___________();\n}\n\nfunction hexColour(r, g, b) {\n  return "#" + _____(r) + toHex(_) + toHex(_);\n}\n\n// inside update():\nhexLabel.textContent = _________(r, g, b);',
          ],
        },
      ],
      filesAfter: files("after/the-hex-code"),
    },
    {
      id: "light-or-dark",
      title: "Light or dark",
      summary: "Work out how bright a colour looks, and switch a class on and off.",
      kind: "concept",
      body: mdx("steps/10-light-or-dark.mdx"),
      example: {
        files: {
          "index.html":
            '<!doctype html>\n<html lang="en">\n  <head>\n    <style>\n      #note { padding: 12px; border-radius: 8px; background: #fef3c7; font-family: system-ui, sans-serif; }\n      #note.night { background: #1f2933; color: #ffffff; }\n    </style>\n  </head>\n  <body>\n    <p id="note">The time is 22:00.</p>\n    <script src="main.js"></script>\n  </body>\n</html>\n',
          "main.js":
            'function brightness(r, g, b) {\n  return (r * 299 + g * 587 + b * 114) / 1000;\n}\n\nconsole.log(brightness(255, 255, 255));\nconsole.log(brightness(255, 255, 0));\nconsole.log(brightness(0, 0, 255));\n\nconst note = document.querySelector("#note");\nconst hour = 22;\nnote.classList.toggle("night", hour >= 20);\nconsole.log(note.className);\n',
        },
        mode: "dom",
      },
    },
    {
      id: "readable-label",
      title: "A readable label",
      summary: "Give the swatch dark text on light colours and white text on dark ones.",
      kind: "practice",
      body: mdx("steps/11-readable-label.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "light-or-dark-text",
          text: "Write `isLight(r, g, b)`, which returns `true` when the colour's brightness is more than 150. In `update`, give `#swatch` the class `light` only while its colour is light.",
          checks: [
            call("isLight", [255, 255, 255], true, "White should count as light."),
            call("isLight", [0, 0, 0], false, "Black should not count as light."),
            call(
              "isLight",
              [255, 255, 0],
              true,
              "Yellow should count as light: green adds the most brightness.",
            ),
            call(
              "isLight",
              [0, 0, 255],
              false,
              "Pure blue should not count as light: blue adds the least brightness.",
            ),
            call(
              "isLight",
              [150, 150, 150],
              false,
              "A brightness of exactly 150 is not more than 150, so this grey should not count as light.",
            ),
            call("isLight", [151, 151, 151], true, "A brightness of 151 should count as light."),
            {
              type: "dom",
              selector: "#swatch",
              class: "light",
              events: [slide("#green", 255)],
              message: "Dragging to a light colour should give the swatch the class `light`.",
            },
            {
              type: "dom",
              selector: "#swatch.light",
              exists: false,
              events: [slide("#green", 255), slide("#green", 0)],
              message: "Dragging back to a dark colour should take the class `light` away again.",
            },
          ],
          hints: [
            "`isLight` works out the brightness with the formula from the step, then returns a comparison. In `update`, one line switches the class.",
            "`classList.toggle(name, force)` adds the class when `force` is `true` and removes it when it is `false`, so you can pass a [boolean](/reference/boolean) straight in. See the Light or dark step.",
            'function isLight(r, g, b) {\n  const brightness = (r * ___ + g * ___ + b * ___) / 1000;\n  return brightness _ ___;\n}\n\n// inside update():\nswatch.classList.______("light", _______(r, g, b));',
          ],
        },
      ],
      filesAfter: files("after/readable-label"),
    },
    {
      id: "drawing-a-list",
      title: "Drawing a list",
      summary: "Keep data in an array and draw one element per item, from scratch each time.",
      kind: "concept",
      body: mdx("steps/12-drawing-a-list.mdx"),
      example: {
        files: {
          "index.html":
            '<!doctype html>\n<html lang="en">\n  <body style="font-family: system-ui, sans-serif">\n    <button id="add" type="button">Add a plum</button>\n    <ul id="fruits"></ul>\n    <script src="main.js"></script>\n  </body>\n</html>\n',
          "main.js":
            'const addButton = document.querySelector("#add");\nconst list = document.querySelector("#fruits");\n\nconst fruits = [\n  { name: "apple", count: 3 },\n  { name: "pear", count: 1 },\n];\n\nfunction renderFruits() {\n  list.innerHTML = "";\n  for (const fruit of fruits) {\n    const item = document.createElement("li");\n    item.textContent = `${fruit.count} x ${fruit.name}`;\n    list.append(item);\n  }\n}\n\nfunction addPlum() {\n  const already = fruits.some((fruit) => fruit.name === "plum");\n  if (already) {\n    return;\n  }\n  fruits.push({ name: "plum", count: 2 });\n  renderFruits();\n}\n\naddButton.addEventListener("click", addPlum);\nrenderFruits();\nconsole.log(fruits.length);\n',
        },
        mode: "dom",
      },
    },
    {
      id: "save-swatches",
      title: "Save swatches",
      summary: "Keep saved colours in an array and draw them as a palette.",
      kind: "practice",
      body: mdx("steps/13-save-swatches.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "save-to-palette",
          text: "Keep a `saved` array. When Save swatch is clicked, push the sliders' colour as an object `{ r, g, b }`, then redraw `#palette` with one `<li>` for each saved colour.",
          checks: [
            count(
              "#palette li",
              1,
              "Clicking Save swatch once should add one swatch to the palette.",
              [click("#save")],
            ),
            count(
              "#palette li",
              3,
              "Saving three different colours should leave exactly three swatches. Empty the palette before you draw it again.",
              [click("#save"), slide("#red", 0), click("#save"), slide("#blue", 0), click("#save")],
            ),
          ],
          hints: [
            "Write two functions: one that saves the colour and one that draws the palette. The click listener calls the first, and the first calls the second.",
            '`array.push(value)` adds an item to an [array](/reference/array), and `document.createElement("li")` makes an element that `palette.append(item)` puts on the page. See the [creating and removing elements](/lessons/the-dom/creating-and-removing) lesson.',
            'const saved = [];\n\nfunction renderPalette() {\n  palette.innerHTML = "";\n  for (const colour of _____) {\n    const item = document._____________("li");\n    palette.______(item);\n  }\n}\n\nfunction saveSwatch() {\n  saved.____({ r: Number(red.value), g: Number(green.value), b: Number(blue.value) });\n  _____________();\n}\n\nsaveButton.addEventListener("click", __________);',
          ],
        },
        {
          id: "swatch-look",
          text: "Give each swatch its colour as the background, its hex code as the text, and the class `light` when `isLight` says so.",
          checks: [
            text("#palette li", "#40A0D0", "A saved swatch should show its colour's hex code.", [
              click("#save"),
            ]),
            background(
              "#palette li",
              "rgb(64, 160, 208)",
              "A saved swatch should be painted in its colour.",
              [click("#save")],
            ),
            {
              type: "dom",
              selector: "#palette li",
              class: "light",
              events: [slide("#green", 255), click("#save")],
              message: "A saved swatch with a light colour should have the class `light`.",
            },
          ],
          hints: [
            "Inside the loop, `colour` is one saved object. Use `colour.r`, `colour.g` and `colour.b` the way `update` uses `r`, `g` and `b`.",
            "Reuse your [functions](/reference/function): `hexColour` gives the text and `isLight` decides the class. Each object's numbers are its [properties](/reference/property).",
            'item.textContent = _________(colour.r, colour.g, colour.b);\nitem.style.backgroundColor = `rgb(${colour._}, ${colour._}, ${colour._})`;\nitem.classList.toggle("_____", _______(colour.r, colour.g, colour.b));',
          ],
        },
        {
          id: "no-duplicates",
          text: "Before saving, check whether `saved` already holds the same colour, and do nothing if it does.",
          checks: [
            count("#palette li", 1, "Saving the same colour twice should leave one swatch.", [
              click("#save"),
              click("#save"),
            ]),
            count(
              "#palette li",
              2,
              "After a repeated colour is skipped, a new colour should still be saved.",
              [click("#save"), click("#save"), slide("#red", 0), click("#save")],
            ),
          ],
          hints: [
            "Look for a saved colour whose red, green and blue all match, and `return` early when you find one.",
            "`includes` cannot find an equal object, because two objects are only equal when they are the same object. `saved.some(test)` asks whether any item passes a test [callback](/reference/callback). See the Drawing a list step.",
            "const already = saved.____((c) => c.r === colour.r && c.g === _______ && c.b === _______);\nif (already) {\n  ______;\n}",
          ],
        },
      ],
      filesAfter: files("after/save-swatches"),
    },
    {
      id: "listeners-on-new-elements",
      title: "Listeners on new elements",
      summary: "Add a listener to each element you create, and set an input's value from code.",
      kind: "concept",
      body: mdx("steps/14-listeners-on-new-elements.mdx"),
      example: {
        files: {
          "index.html":
            '<!doctype html>\n<html lang="en">\n  <body style="font-family: system-ui, sans-serif">\n    <input id="size" type="range" min="8" max="40" value="16" />\n    <p id="sample">Sample text</p>\n    <ul id="presets"></ul>\n    <script src="main.js"></script>\n  </body>\n</html>\n',
          "main.js":
            'const size = document.querySelector("#size");\nconst sample = document.querySelector("#sample");\nconst presets = document.querySelector("#presets");\n\nfunction update() {\n  sample.style.fontSize = `${size.value}px`;\n}\n\nfor (const preset of [12, 24, 36]) {\n  const item = document.createElement("li");\n  item.textContent = `${preset} px`;\n  item.tabIndex = 0;\n  item.addEventListener("click", () => {\n    size.value = preset;\n    update();\n  });\n  item.addEventListener("keydown", (event) => {\n    console.log("Key:", event.key);\n  });\n  presets.append(item);\n}\n\nsize.addEventListener("input", update);\nupdate();\n',
        },
        mode: "dom",
      },
    },
    {
      id: "restore-a-swatch",
      title: "Restore a swatch",
      summary: "Click or press Enter on a saved swatch to bring its colour back.",
      kind: "practice",
      body: mdx("steps/15-restore-a-swatch.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "click-to-restore",
          text: "When a saved swatch is clicked, move the three sliders to its colour and call `update`.",
          checks: [
            text(
              "#hex",
              "#40A0D0",
              "Clicking a saved swatch should bring its colour back to the big swatch.",
              [click("#save"), slide("#red", 255), slide("#green", 0), click("#palette li")],
            ),
            background(
              "#swatch",
              "rgb(64, 160, 208)",
              "Clicking a saved swatch should repaint the big swatch in that colour.",
              [click("#save"), slide("#red", 255), slide("#green", 0), click("#palette li")],
            ),
            text(
              "#red-value",
              "64",
              "After a swatch is restored, the slider labels should show its numbers too.",
              [click("#save"), slide("#red", 255), click("#palette li")],
            ),
          ],
          hints: [
            "Add a click listener to each `<li>` inside the loop that draws the palette. The arrow function can still see that loop's `colour`.",
            "Setting `red.value` from code moves the slider but fires no `input` event, so call `update()` yourself afterwards. The loop variable is kept by a [closure](/reference/closure). See the Listeners on new elements step.",
            'function showColour(colour) {\n  red.value = colour._;\n  green.value = colour._;\n  blue.value = colour._;\n  ______();\n}\n\n// inside the loop in renderPalette():\nitem.addEventListener("_____", () => {\n  __________(colour);\n});',
          ],
        },
        {
          id: "keyboard-restore",
          text: "Make swatches work from the keyboard: give each one a `tabIndex` of 0 and the role `button`, and restore its colour when Enter is pressed on it.",
          checks: [
            {
              type: "dom",
              selector: "#palette li",
              attribute: { name: "tabindex", value: "0" },
              events: [click("#save")],
              message: "Each saved swatch should be reachable with the Tab key.",
            },
            {
              type: "dom",
              selector: "#palette li",
              attribute: { name: "role", value: "button" },
              events: [click("#save")],
              message: "Each saved swatch should tell screen readers that it acts as a button.",
            },
            text(
              "#hex",
              "#40A0D0",
              "Pressing Enter on a saved swatch should bring its colour back.",
              [click("#save"), slide("#red", 255), press("#palette li", "Enter")],
            ),
            text(
              "#hex",
              "#FFA0D0",
              "Other keys, such as a letter, should leave the colour as it is.",
              [click("#save"), slide("#red", 255), press("#palette li", "a")],
            ),
          ],
          hints: [
            "Next to the click listener, add a `keydown` listener that checks which key was pressed.",
            "`event.key` names the key, such as `Enter` or `a`. `tabIndex = 0` puts an element in the Tab order, and the `role` [attribute](/lessons/the-dom/text-attributes-classes) tells assistive technology what it is. See the [events](/lessons/the-dom/events) lesson.",
            'item.tabIndex = _;\nitem.setAttribute("____", "______");\nitem.addEventListener("_______", (event) => {\n  if (event.___ === "_____") {\n    showColour(colour);\n  }\n});',
          ],
        },
      ],
      filesAfter: files("after/restore-a-swatch"),
    },
    {
      id: "what-you-learned",
      title: "What you learned",
      summary: "Inputs, events, styles, classes and drawing elements from an array.",
      kind: "recap",
      body: mdx("steps/16-what-you-learned.mdx"),
    },
    {
      id: "next-steps",
      title: "Next steps",
      summary: "Ideas for taking your mixer further.",
      kind: "recap",
      body: mdx("steps/17-next-steps.mdx"),
    },
  ],
  extensions: [
    "Add a delete button to each saved swatch that removes it from saved and redraws the palette, without restoring its colour.",
    "Add a fourth slider for opacity and use rgba(r, g, b, a), showing the alpha as a two-digit hex part at the end of the code too.",
    "Add a text box where you can type a hex code such as #FF8800 and move the three sliders to match it, using parseInt(text, 16).",
  ],
});
