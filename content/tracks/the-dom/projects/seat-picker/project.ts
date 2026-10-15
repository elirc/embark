import { defineProject, files, mdx } from "@/lib/content/define";

/**
 * dom mode. index.html and style.css are given whole; main.js has a locked header (the hall's
 * constants and the page's elements). Learners write everything below it, starting from a given
 * `state` object.
 *
 * `fakeClock` makes the two-minute hold repeatable: time only passes in `wait` events, and the
 * hold is an interval, which never moves the clock while a check settles.
 *
 * `storage` plays an earlier visit that booked D1 and D2. Only the last step's code reads it, so
 * earlier steps see the six seats in BOOKED_EARLIER as the only taken ones.
 */
const locked = [
  { file: "index.html", fromLine: 1, toLine: 38 },
  { file: "style.css", fromLine: 1, toLine: 26 },
  { file: "main.js", fromLine: 1, toLine: 23 },
];

const STORAGE_KEY = "hoist-seat-picker-taken";
const BOOKED_EARLIER = ["A4", "A5", "C2", "C3", "C4", "E8"];
const SAVED_VISIT = [...BOOKED_EARLIER, "D1", "D2"];

type PageEvent =
  | { type: "click"; selector: string }
  | { type: "input"; selector: string; value: string }
  | { type: "submit"; selector: string }
  | { type: "wait"; ms: number };

const click = (selector: string): PageEvent => ({ type: "click", selector });
/** Click the seat with this id, such as "B3". */
const seat = (id: string): PageEvent => click(`[data-seat="${id}"]`);
const seats = (...ids: string[]): PageEvent[] => ids.map(seat);
const wait = (ms: number): PageEvent => ({ type: "wait", ms });
const type = (selector: string, value: string): PageEvent => ({ type: "input", selector, value });
const submit: PageEvent = { type: "submit", selector: "#booking-form" };
const clear = click("#clear");

/** Six free seats: a full booking. */
const SIX = seats("A1", "A2", "A3", "B1", "B2", "B3");
/** Pick B3 and B2, fill the form with a name that has spaces around it, and submit. */
const BOOK_TWO: PageEvent[] = [
  ...seats("B3", "B2"),
  type("#name", "  Ada "),
  type("#email", "ada@example.com"),
  submit,
];
const BOOK_B2: PageEvent[] = [
  seat("B2"),
  type("#name", "Sam"),
  type("#email", "sam@example.com"),
  submit,
];

/** A dom check on `selector` after `events`. */
const dom = (
  selector: string,
  assertion:
    | { text: string }
    | { count: number }
    | { exists: boolean }
    | { class: string }
    | { attribute: { name: string; value?: string } }
    | { prop: { name: string; equals: unknown } },
  message: string,
  events: PageEvent[] = [],
) => ({
  type: "dom" as const,
  selector,
  ...assertion,
  ...(events.length > 0 ? { events } : {}),
  message,
});

const call = (fn: string, args: unknown[], expected: unknown, message: string) => ({
  type: "call" as const,
  fn,
  args,
  expected,
  message,
});

/** A value check on `name`, read after `events`. */
const value = (name: string, expected: unknown, message: string, events: PageEvent[] = []) => ({
  type: "value" as const,
  name,
  expected,
  ...(events.length > 0 ? { events } : {}),
  message,
});

const HOLD_RAN_OUT = "Your hold ran out, so your seats were released.";

export default defineProject({
  slug: "seat-picker",
  track: "the-dom",
  title: "Seat picker",
  pitch:
    "Build the seat picker for a small concert hall. You will draw forty seats from a few lines of data, let people pick and put back seats with one click listener on the whole map, add up the price, and hold the picked seats for two minutes with a countdown that releases them when time runs out. A booking form checks the name and email before anything goes through, and booked seats are saved with localStorage, so they are still taken the next time the page opens.",
  minutes: 180,
  access: "pro",
  concepts: [
    "rendering-from-state",
    "create-element",
    "data-attributes",
    "event-delegation",
    "set-interval",
    "forms",
    "validation",
    "local-storage",
  ],
  prerequisites: [
    "the-dom/creating-and-removing",
    "the-dom/events",
    "the-dom/forms-and-validation",
    "the-dom/bubbling-and-delegation",
    "the-dom/timers-and-animation",
    "the-dom/local-storage",
    "the-dom/rendering-from-state",
    "arrays-and-objects/map-filter-find",
    "arrays-and-objects/reduce",
    "arrays-and-objects/destructuring-and-spread",
    "arrays-and-objects/json",
  ],
  mode: "dom",
  entry: "index.html",
  helpers: [],
  fakeClock: true,
  storage: { [STORAGE_KEY]: JSON.stringify(SAVED_VISIT) },
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      summary: "Meet the project: a booking page where you pick your own seats.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "what-you-will-learn",
      title: "What you will learn",
      summary: "Building from data, delegation, timers, form checks and saving.",
      kind: "intro",
      body: mdx("steps/02-what-you-will-learn.mdx"),
    },
    {
      id: "what-you-are-building",
      title: "What you are building",
      summary: "Run the finished seat picker: pick, wait, book and come back.",
      kind: "concept",
      body: mdx("steps/03-what-you-are-building.mdx"),
      example: { files: files("solution"), mode: "dom" },
    },
    {
      id: "rows-and-seats",
      title: "Rows and seats",
      summary: "Make a grid of buttons with a loop inside a loop, and label each with data-.",
      kind: "concept",
      body: mdx("steps/04-rows-and-seats.mdx"),
      example: { files: files("examples/rows-and-seats"), mode: "dom" },
    },
    {
      id: "draw-the-map",
      title: "Draw the map",
      summary: "Draw forty seats from the row letters, and grey out the taken ones.",
      kind: "practice",
      body: mdx("steps/05-draw-the-map.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "draw-seats",
          text: "Write `createSeat(id, number)`, which returns a `<button>` with the class `seat`, the number as its text, `data-seat` set to the id (such as `B3`) and an `aria-label` such as `Seat B3`. Write `renderMap()`, which empties `seatMap` and adds a `div.row` for each letter in `ROWS`, holding a `span.row-label` with the letter and the seats numbered 1 to `SEATS_PER_ROW`. Write `render()`, which calls `renderMap()`, and call `render()` at the bottom.",
          checks: [
            dom("#seat-map .row", { count: 5 }, "The map should have one `.row` for each letter in `ROWS`."),
            dom(
              "#seat-map .row:nth-child(3) .row-label",
              { text: "C" },
              "Each row should start with a `.row-label` showing its letter, in the order of `ROWS`.",
            ),
            dom(
              "#seat-map .seat",
              { count: 40 },
              "Every row should hold `SEATS_PER_ROW` seats, so the map has 40 `.seat` buttons in all.",
            ),
            dom(
              '[data-seat="B7"]',
              { text: "7" },
              "Each seat should show its number and keep its id, such as `B7`, in a `data-seat` attribute.",
            ),
            dom(
              "#seat-map .row:nth-child(2) .seat:nth-of-type(7)",
              { attribute: { name: "data-seat", value: "B7" } },
              "The seats in each row should be numbered from 1, left to right, with the row's letter in front of the number.",
            ),
            dom(
              '[data-seat="B7"]',
              { attribute: { name: "aria-label", value: "Seat B7" } },
              "Each seat should have an `aria-label` that names it, such as `Seat B7`.",
            ),
          ],
          hints: [
            "`createSeat` makes and returns one button. `renderMap` has a `for...of` loop over `ROWS` with a counting `for` loop inside it, and the inner loop appends `createSeat(...)` to the row.",
            "`document.createElement` makes an element and `append` adds it to its parent. Setting `seat.dataset.seat` writes the `data-seat` attribute; see [dataset](/reference/dataset) and the [creating and removing elements](/lessons/the-dom/creating-and-removing) lesson. The Rows and seats step builds an egg box the same way.",
            'function createSeat(id, number) {\n  const seat = document.createElement("______");\n  seat.type = "button";\n  seat.className = "____";\n  seat.textContent = ______;\n  seat.dataset.seat = __;\n  seat.setAttribute("aria-label", `Seat ${__}`);\n  return seat;\n}\n\nfunction renderMap() {\n  seatMap.innerHTML = "";\n  for (const row of ____) {\n    const line = document.createElement("div");\n    line.className = "row";\n    const label = document.createElement("span");\n    label.className = "row-label";\n    label.textContent = ___;\n    line.append(label);\n    for (let number = 1; number <= _____________; number++) {\n      line.append(createSeat(`${row}${______}`, number));\n    }\n    seatMap.append(____);\n  }\n}\n\nfunction render() {\n  renderMap();\n}\n\nrender();',
          ],
        },
        {
          id: "mark-taken",
          text: "In `createSeat`, when `state.taken` includes the seat's id, give the button the class `taken` and set its `disabled` property to `true`.",
          checks: [
            dom(
              "#seat-map .seat.taken",
              { count: 6 },
              "Each of the six seats in `state.taken`, and no other seat, should have the class `taken`.",
            ),
            dom(
              '[data-seat="C3"].taken',
              { exists: true },
              "Seat C3 is in `state.taken`, so it should have the class `taken`.",
            ),
            dom(
              '[data-seat="C3"][disabled]',
              { exists: true },
              "A taken seat should be disabled, so nobody can pick it.",
            ),
            dom(
              '[data-seat="C5"][disabled]',
              { exists: false },
              "Free seats, such as C5, should stay enabled.",
            ),
          ],
          hints: [
            "One `if` in `createSeat`, before the `return`: two lines run only for a taken seat.",
            "`includes` tells you whether an [array](/reference/array) holds a value. `classList.add` adds a class, and a disabled button ignores clicks. See the [text, attributes and classes](/lessons/the-dom/text-attributes-classes) lesson.",
            'if (state.taken.________(id)) {\n  seat.classList.___("taken");\n  seat.________ = true;\n}',
          ],
        },
      ],
      filesAfter: files("after/draw-the-map"),
    },
    {
      id: "one-listener-for-many",
      title: "One listener for many",
      summary: "Clicks bubble up, so one listener on a container can handle every button in it.",
      kind: "concept",
      body: mdx("steps/06-one-listener-for-many.mdx"),
      example: { files: files("examples/one-listener-for-many"), mode: "dom" },
    },
    {
      id: "pick-seats",
      title: "Pick seats",
      summary: "Pick and put back seats with one listener on the map, up to six at a time.",
      kind: "practice",
      body: mdx("steps/07-pick-seats.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "toggle-seat",
          text: "Write `toggleSeat(id)`, which adds a free seat to `state.selected`, or takes it out if it is already there, then renders. Add one `click` listener to `seatMap` that finds the clicked `.seat` with `closest` and calls `toggleSeat` with its `data-seat`. In `createSeat`, give a picked seat the class `selected` and set `aria-pressed` to `true` or `false`.",
          checks: [
            dom(
              '[data-seat="B2"]',
              { class: "selected" },
              "Clicking a free seat should give it the class `selected`.",
              [seat("B2")],
            ),
            value(
              "state.selected",
              ["B2", "D6"],
              "Each click on a free seat should add its id to the end of `state.selected`.",
              seats("B2", "D6"),
            ),
            dom(
              "#seat-map .seat.selected",
              { count: 0 },
              "Clicking a picked seat a second time should put it back.",
              seats("B2", "B2"),
            ),
            value(
              "state.selected",
              ["D6"],
              "Putting a seat back should take just that seat out of `state.selected`.",
              seats("B2", "D6", "B2"),
            ),
            dom(
              '[data-seat="B2"]',
              { attribute: { name: "aria-pressed", value: "true" } },
              "A picked seat should have `aria-pressed` set to `true`.",
              [seat("B2")],
            ),
            dom(
              '[data-seat="B3"]',
              { attribute: { name: "aria-pressed", value: "false" } },
              "A seat you have not picked should have `aria-pressed` set to `false`.",
              [seat("B2")],
            ),
            {
              type: "structure",
              rule: "lacks",
              construct: { is: "methodCall", name: "addEventListener" },
              within: "createSeat",
              message:
                "Do not add a listener to each seat in `createSeat`: `render` makes new buttons after every click. Listen once, on `seatMap`.",
            },
            {
              type: "structure",
              rule: "contains",
              construct: { is: "methodCall", name: "addEventListener", object: "seatMap" },
              message: "Add the click listener to `seatMap`, so one listener handles every seat.",
            },
          ],
          hints: [
            "`toggleSeat` is an `if...else`: `filter` the id out when it is there, `push` it otherwise. The listener is four lines: find the seat, return on `null`, call `toggleSeat`.",
            "Clicks [bubble](/reference/event-bubbling) up from the seat to the map, so one listener on the map hears them all: that is [event delegation](/reference/event-delegation). `closest` gives the seat or `null`. See the One listener for many step and the [bubbling and delegation](/lessons/the-dom/bubbling-and-delegation) lesson.",
            'function toggleSeat(id) {\n  if (state.taken.includes(id)) {\n    return;\n  }\n  if (state.selected.includes(id)) {\n    state.selected = state.selected.______((s) => s !== id);\n  } else {\n    state.selected.____(id);\n  }\n  render();\n}\n\nseatMap.addEventListener("click", (event) => {\n  const seat = event.target._______(".seat");\n  if (seat === ____) {\n    return;\n  }\n  toggleSeat(seat.dataset.____);\n});\n\n// in createSeat():\nconst picked = state.selected.includes(id);\nseat.classList.toggle("________", picked);\nseat.setAttribute("aria-pressed", String(______));',
          ],
        },
        {
          id: "seat-limit",
          text: "When `MAX_SEATS` seats are picked and another free seat is clicked, leave `state.selected` as it is and set `state.message` to `You can pick up to 6 seats.`, built from `MAX_SEATS`. Set the message back to `\"\"` on any other click on a seat, and show `state.message` in `mapMessage` in `render`.",
          checks: [
            dom(
              "#seat-map .seat.selected",
              { count: 6 },
              "Only `MAX_SEATS` seats can be picked, so a seventh click should not pick a seventh seat.",
              [...SIX, seat("D1")],
            ),
            dom(
              "#map-message",
              { text: "You can pick up to 6 seats." },
              "When someone tries to pick one seat too many, the message under the map should say how many they can pick.",
              [...SIX, seat("D1")],
            ),
            dom(
              "#map-message",
              { text: "" },
              "Putting a seat back should clear the message.",
              [...SIX, seat("D1"), seat("B3")],
            ),
            dom(
              '[data-seat="D1"]',
              { class: "selected" },
              "Once a seat is put back there is room again, so the next free seat clicked should be picked.",
              [...SIX, seat("D1"), seat("B3"), seat("D1")],
            ),
          ],
          hints: [
            "Add a middle case to the `if...else` in `toggleSeat`: when the seat is new but `state.selected` is already full, only set the message.",
            "Compare `state.selected.length` with `MAX_SEATS` using `===`, and build the message with a [template literal](/reference/template-literal). `render` copies the message into the page like everything else in the [state](/reference/state).",
            "if (state.selected.includes(id)) {\n  state.selected = state.selected.filter((s) => s !== id);\n  state.message = __;\n} else if (state.selected.length === _________) {\n  state.message = `You can pick up to ${_________} seats.`;\n} else {\n  state.selected.push(id);\n  state.message = __;\n}\n\n// in render():\nmapMessage.textContent = state._______;",
          ],
        },
      ],
      filesAfter: files("after/pick-seats"),
    },
    {
      id: "adding-it-up",
      title: "Adding it up",
      summary: "Look prices up by key, total them with reduce, and sort a copy of a list.",
      kind: "concept",
      body: mdx("steps/08-adding-it-up.mdx"),
      example: {
        files: {
          "main.js":
            'const PRICES = { S: 2, M: 3, L: 5 }; // dollars a day, by locker size\nconst lockers = ["L2", "S4", "M7", "S1"];\n\nconsole.log(lockers[0][0]);\nconsole.log(PRICES[lockers[0][0]]);\n\nconst total = lockers.reduce((sum, code) => sum + PRICES[code[0]], 0);\nconsole.log("Total:", total);\nconsole.log("Nothing:", [].reduce((sum, code) => sum + PRICES[code[0]], 0));\n\nconst inOrder = [...lockers].sort();\nconsole.log("Sorted copy:", inOrder.join(", "));\nconsole.log("Original:", lockers.join(", "));\n\nconst word = lockers.length === 1 ? "locker" : "lockers";\nconsole.log(`${lockers.length} ${word}`);\n',
        },
        mode: "console",
        entry: "main.js",
      },
    },
    {
      id: "count-the-cost",
      title: "Count the cost",
      summary: "Price each seat by its row, and show a summary and a total.",
      kind: "practice",
      body: mdx("steps/09-count-the-cost.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "seat-prices",
          text: "Write `seatPrice(id)`, which returns the price of a seat from `PRICES` by its row letter, and `totalPrice(seats)`, which adds up the prices of a list of seat ids with `reduce`.",
          checks: [
            call("seatPrice", ["A1"], 14, '`seatPrice("A1")` should be the price of a seat in row A.'),
            call(
              "seatPrice",
              ["E8"],
              8,
              "Each seat should cost the price of its own row, so a seat in row E is the cheapest.",
            ),
            call("seatPrice", ["C5"], 11, '`seatPrice("C5")` should be the price of a seat in row C.'),
            call(
              "totalPrice",
              [["A1", "C5", "E2"]],
              33,
              "`totalPrice` should add up the price of every seat in the list.",
            ),
            call(
              "totalPrice",
              [[]],
              0,
              "An empty list should cost 0. Give `reduce` a starting value.",
            ),
            {
              type: "structure",
              rule: "contains",
              construct: { is: "methodCall", name: "reduce" },
              within: "totalPrice",
              message: "Add the prices up with `reduce` inside `totalPrice`.",
            },
          ],
          hints: [
            "`seatPrice` is one line: the first character of the id is the key into `PRICES`. `totalPrice` is one `reduce` that calls `seatPrice` for each id.",
            "Square brackets read a property whose name is in a variable: [bracket notation](/reference/bracket-notation). [reduce](/reference/array-reduce) carries a running total and starts from its second argument. See the Adding it up step and the [reduce](/lessons/arrays-and-objects/reduce) lesson.",
            "function seatPrice(id) {\n  return PRICES[id[_]];\n}\n\nfunction totalPrice(seats) {\n  return seats.______((sum, id) => sum + _________(id), _);\n}",
          ],
        },
        {
          id: "summary-line",
          text: "Write `summaryText(seats)`, which returns `No seats picked yet.` for an empty list, and otherwise the count and the seats in seat order, such as `2 seats: A2, C5` or `1 seat: D4`. Sort a copy. In `render`, show `summaryText(state.selected)` in `summary` and the total, written like `Total: $25`, in `totalLine`.",
          checks: [
            call(
              "summaryText",
              [[]],
              "No seats picked yet.",
              "With no seats, `summaryText` should say that nothing is picked yet.",
            ),
            call(
              "summaryText",
              [["D4"]],
              "1 seat: D4",
              "One seat should be called `seat`, not `seats`.",
            ),
            call(
              "summaryText",
              [["C5", "A2", "C1"]],
              "3 seats: A2, C1, C5",
              "The seats should be listed in seat order, with a comma and a space between them, after the count.",
            ),
            dom(
              "#summary",
              { text: "No seats picked yet." },
              "When the page opens, the summary should say that nothing is picked yet.",
            ),
            dom(
              "#summary",
              { text: "2 seats: A2, C5" },
              "The summary should follow your clicks.",
              seats("C5", "A2"),
            ),
            dom(
              "#total",
              { text: "Total: $25" },
              "The total line should show the price of the picked seats, written like `Total: $25`.",
              seats("C5", "A2"),
            ),
            dom("#total", { text: "Total: $0" }, "With nothing picked, the total should be $0."),
            value(
              "state.selected",
              ["C5", "A2"],
              "Showing the seats in order should not reorder `state.selected`: sort a copy of the list instead.",
              seats("C5", "A2"),
            ),
          ],
          hints: [
            "Return early for the empty list. Then sort a spread copy, pick `seat` or `seats` with the conditional operator, and join with `, `. Two new lines in `render` use `summaryText` and `totalPrice`.",
            "`sort` changes the array it is called on; `[...list]` makes a [shallow copy](/reference/shallow-copy) to sort instead. The [conditional operator](/reference/conditional-operator) picks between two words. See the Adding it up step.",
            'function summaryText(seats) {\n  if (seats.length === _) {\n    return "No seats picked yet.";\n  }\n  const inOrder = [...seats].____();\n  const word = seats.length === 1 ? "____" : "_____";\n  return `${seats.length} ${word}: ${inOrder.____(", ")}`;\n}\n\n// in render():\nsummary.textContent = ___________(state.selected);\ntotalLine.textContent = `Total: $${__________(state.selected)}`;',
          ],
        },
      ],
      filesAfter: files("after/count-the-cost"),
    },
    {
      id: "a-countdown",
      title: "A countdown",
      summary: "Tick once a second with setInterval, stop with clearInterval, and write m:ss.",
      kind: "concept",
      body: mdx("steps/10-a-countdown.mdx"),
      example: { files: files("examples/a-countdown"), mode: "dom" },
    },
    {
      id: "hold-the-seats",
      title: "Hold the seats",
      summary: "Hold picked seats for two minutes, and release them when time runs out.",
      kind: "practice",
      body: mdx("steps/11-hold-the-seats.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "start-the-hold",
          text: "Write `formatTime(seconds)`, which returns text such as `1:05`. When a seat is picked, start a hold: set `state.secondsLeft` to `HOLD_SECONDS` and start an interval, kept in `holdTimer`, that takes 1 off it every second and renders. In `render`, show `Seats held for 2:00`, with the time left, in `holdLine` while any seat is picked, and nothing otherwise.",
          checks: [
            call("formatTime", [120], "2:00", "`formatTime(120)` should be two minutes, `2:00`."),
            call(
              "formatTime",
              [65],
              "1:05",
              "Seconds below 10 need a 0 in front, so 65 seconds is `1:05`.",
            ),
            call("formatTime", [9], "0:09", "Less than a minute should start with `0:`."),
            dom(
              "#hold",
              { text: "Seats held for 2:00" },
              "Picking a seat should start the hold and show the whole `HOLD_SECONDS`, like `Seats held for 2:00`.",
              [seat("B2")],
            ),
            dom(
              "#hold",
              { text: "Seats held for 1:59" },
              "The hold should count down once a second.",
              [seat("B2"), wait(1000)],
            ),
            dom(
              "#hold",
              { text: "Seats held for 0:55" },
              "After 65 seconds, the hold should show `0:55`.",
              [seat("B2"), wait(65000)],
            ),
            dom("#hold", { text: "" }, "With no seats picked, the hold line should be empty."),
          ],
          hints: [
            "`formatTime` divides by 60 for the minutes and uses `%` for the seconds. `startHold` sets the time and starts the interval; the function the interval calls takes one second off and renders.",
            "`setInterval(fn, 1000)` calls `fn` once a second and returns an id to keep: see [interval](/reference/interval). `padStart(2, \"0\")` adds the zero. See the A countdown step and the [timers and animation frames](/lessons/the-dom/timers-and-animation) lesson.",
            'function formatTime(seconds) {\n  const minutes = Math._____(seconds / 60);\n  const rest = String(seconds _ 60).________(2, "0");\n  return `${minutes}:${rest}`;\n}\n\nlet holdTimer = null;\n\nfunction startHold() {\n  state.secondsLeft = ____________;\n  holdTimer = ___________(tick, 1000);\n}\n\nfunction tick() {\n  state.secondsLeft -= _;\n  render();\n}\n\n// in render():\nif (state.selected.length === 0) {\n  holdLine.textContent = "";\n} else {\n  holdLine.textContent = `Seats held for ${__________(state.secondsLeft)}`;\n}',
          ],
        },
        {
          id: "one-hold",
          text: "Start the hold only while `holdTimer` is `null`, so picking more seats never starts a second interval. Write `stopHold()`, which stops the interval with `clearInterval` and sets `holdTimer` back to `null`, and call it when the last picked seat is put back.",
          checks: [
            dom(
              "#hold",
              { text: "Seats held for 1:59" },
              "Picking a second seat should not start another countdown, so one second later the hold should show `1:59`.",
              [...seats("B2", "B3"), wait(1000)],
            ),
            dom(
              "#hold",
              { text: "" },
              "Putting back your last seat should empty the hold line.",
              seats("B2", "B2"),
            ),
            dom(
              "#hold",
              { text: "Seats held for 1:59" },
              "Putting back your last seat should stop the old countdown, so a new pick starts again from `2:00`.",
              [...seats("B2", "B2", "B3"), wait(1000)],
            ),
          ],
          hints: [
            "In `toggleSeat`, just before `render()`: if nothing is picked, stop the hold; otherwise, start one only when `holdTimer` is `null`.",
            "Each `setInterval` call starts a separate [interval](/reference/interval), and only `clearInterval` with its id stops it. Setting `holdTimer` back to `null` lets you ask whether one is running. See the A countdown step.",
            "function stopHold() {\n  _____________(holdTimer);\n  holdTimer = ____;\n}\n\n// in toggleSeat(), before render():\nif (state.selected.length === 0) {\n  ________();\n} else if (holdTimer === ____) {\n  startHold();\n}",
          ],
        },
        {
          id: "release-seats",
          text: "Write `releaseSeats(message)`, which stops the hold, empties `state.selected`, sets `state.message` and renders. Call it with `Your hold ran out, so your seats were released.` when the time left reaches 0, and with an empty message when the Clear button is clicked.",
          checks: [
            dom(
              "#seat-map .seat.selected",
              { count: 0 },
              "When the hold runs out, every picked seat should be put back.",
              [...seats("B2", "B3"), wait(120000)],
            ),
            dom(
              "#map-message",
              { text: HOLD_RAN_OUT },
              "When the hold runs out, the message under the map should say why the seats were put back.",
              [...seats("B2", "B3"), wait(120000)],
            ),
            dom(
              "#hold",
              { text: "Seats held for 1:59" },
              "After a hold runs out, picking a seat should start a new hold from the beginning.",
              [seat("B2"), wait(120000), seat("B4"), wait(1000)],
            ),
            dom(
              "#seat-map .seat.selected",
              { count: 0 },
              "Clicking Clear should put back every picked seat.",
              [...seats("B2", "B3"), clear],
            ),
            dom(
              "#map-message",
              { text: "" },
              "Clear should stop the countdown too, so no message about the hold appears later.",
              [seat("B2"), clear, wait(121000)],
            ),
          ],
          hints: [
            "In the function the interval calls, check `state.secondsLeft === 0` after taking a second off, and call `releaseSeats` then. The Clear listener is three lines.",
            "An interval keeps running until `clearInterval` stops it, so `releaseSeats` must call `stopHold()` before anything else. Passing the message as a [parameter](/reference/parameter) lets one function serve both cases.",
            'function releaseSeats(message) {\n  ________();\n  state.selected = __;\n  state.message = _______;\n  render();\n}\n\n// in tick(), after taking a second off:\nif (state.secondsLeft === _) {\n  releaseSeats("Your hold ran out, so your seats were released.");\n  return;\n}\n\nclearButton.addEventListener("click", () => {\n  ____________("");\n});',
          ],
        },
      ],
      filesAfter: files("after/hold-the-seats"),
    },
    {
      id: "checking-a-form",
      title: "Checking a form",
      summary: "Catch submit, stop the reload, and report the first problem in plain words.",
      kind: "concept",
      body: mdx("steps/12-checking-a-form.mdx"),
      example: { files: files("examples/checking-a-form"), mode: "dom" },
    },
    {
      id: "book-the-seats",
      title: "Book the seats",
      summary: "Check the booking form, then turn the picked seats into taken ones.",
      kind: "practice",
      body: mdx("steps/13-book-the-seats.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "check-the-form",
          text: "Write `bookingProblem(name, email, seats)`, which returns the first problem: `Pick at least one seat first.`, `Please enter your name.` (spaces count as blank) or `Please enter an email address with an @ in it.`, and `\"\"` when there is none. Listen for the form's `submit` event, keep the page from reloading, and show the problem in `formError`.",
          checks: [
            call(
              "bookingProblem",
              ["Ada", "ada@example.com", []],
              "Pick at least one seat first.",
              "A booking with no seats should be refused first of all.",
            ),
            call(
              "bookingProblem",
              ["   ", "ada@example.com", ["B2"]],
              "Please enter your name.",
              "A name made only of spaces is blank too.",
            ),
            call(
              "bookingProblem",
              ["Ada", "ada.example.com", ["B2"]],
              "Please enter an email address with an @ in it.",
              "An email address without an `@` should be refused.",
            ),
            call(
              "bookingProblem",
              ["Ada", "ada@example.com", ["B2"]],
              "",
              "A booking with seats, a name and an email with an `@` should have no problem: return an empty string.",
            ),
            call(
              "bookingProblem",
              ["", "", []],
              "Pick at least one seat first.",
              "Check the seats first, then the name, then the email, and return only the first problem.",
            ),
            dom(
              "#form-error",
              { text: "Pick at least one seat first." },
              "Submitting the form with no seats picked should show the problem under the form.",
              [submit],
            ),
            dom(
              "#form-error",
              { text: "Please enter an email address with an @ in it." },
              "Submitting with a seat and a name but a bad email should show the email problem.",
              [seat("B2"), type("#name", "Ada"), type("#email", "ada"), submit],
            ),
          ],
          hints: [
            "Three `if`s with an early `return` each, then `return \"\"`. The listener calls `preventDefault`, asks `bookingProblem`, shows the answer, and returns when it is not empty.",
            "A form's `submit` event fires for the button and for Enter; [preventDefault](/reference/prevent-default) keeps the page. `trim()` removes spaces at both ends. See the Checking a form step and the [forms and validation](/lessons/the-dom/forms-and-validation) lesson.",
            'function bookingProblem(name, email, seats) {\n  if (seats.length === _) {\n    return "Pick at least one seat first.";\n  }\n  if (name.____() === "") {\n    return "Please enter your name.";\n  }\n  if (!email.________("@")) {\n    return "Please enter an email address with an @ in it.";\n  }\n  return "";\n}\n\nform.addEventListener("______", (event) => {\n  event.______________();\n  const problem = bookingProblem(nameInput.value, emailInput.value, state.________);\n  formError.textContent = _______;\n  if (problem !== "") {\n    return;\n  }\n});',
          ],
        },
        {
          id: "confirm-booking",
          text: "When there is no problem, call `bookSeats` with the trimmed name. It adds the picked seats to `state.taken`, shows `Booked for Ada: B2, B3. Total: $28.` (seats in seat order) in `confirmation`, empties the form with `form.reset()` and releases the seats with an empty message.",
          checks: [
            dom(
              "#confirmation",
              { text: "Booked for Ada: B2, B3. Total: $28." },
              "After a good booking, the confirmation should show the trimmed name, the seats in seat order and the total, worded like the example in the task.",
              BOOK_TWO,
            ),
            dom(
              '[data-seat="B2"]',
              { class: "taken" },
              "Booked seats should become taken on the map.",
              BOOK_TWO,
            ),
            dom(
              "#seat-map .seat.selected",
              { count: 0 },
              "After booking, no seat should still be picked.",
              BOOK_TWO,
            ),
            dom(
              "#name",
              { prop: { name: "value", equals: "" } },
              "After booking, the form should be empty again.",
              BOOK_TWO,
            ),
            dom(
              "#form-error",
              { text: "" },
              "A booking that goes through should clear the problem shown by an earlier try.",
              [submit, ...BOOK_TWO],
            ),
            dom(
              "#map-message",
              { text: "" },
              "Booking should stop the hold, so no message about the hold appears later.",
              [...BOOK_TWO, wait(121000)],
            ),
          ],
          hints: [
            "`bookSeats` sorts a copy of `state.selected`, pushes those seats onto `state.taken`, writes the line, resets the form and calls `releaseSeats(\"\")`. The listener calls it after the problem check.",
            "Spread puts every item of an [array](/reference/array) into one `push` call. `totalPrice` already works out the price. Releasing the seats also stops the [interval](/reference/interval).",
            'function bookSeats(name) {\n  const seats = [...state.selected].____();\n  state.taken.push(...seats);\n  confirmation.textContent = `Booked for ${____}: ${seats.join(", ")}. Total: $${__________(seats)}.`;\n  form._____();\n  ____________("");\n}\n\n// at the end of the submit listener:\nbookSeats(nameInput.value.____());',
          ],
        },
      ],
      filesAfter: files("after/book-the-seats"),
    },
    {
      id: "saving-between-visits",
      title: "Saving between visits",
      summary: "Keep a list in localStorage as JSON, with a safe start when nothing is saved.",
      kind: "concept",
      body: mdx("steps/14-saving-between-visits.mdx"),
      example: {
        files: {
          "main.js":
            'const KEY = "hoist-example-visits";\n\nfunction loadVisits() {\n  const saved = localStorage.getItem(KEY);\n  if (saved === null) {\n    return [];\n  }\n  return JSON.parse(saved);\n}\n\nconst visits = loadVisits();\nconsole.log("Saved before:", visits);\n\nvisits.push(`Visit ${visits.length + 1}`);\nlocalStorage.setItem(KEY, JSON.stringify(visits));\nconsole.log("Stored text:", localStorage.getItem(KEY));\nconsole.log("Read back:", loadVisits());\n',
        },
        mode: "console",
        entry: "main.js",
      },
    },
    {
      id: "remember-bookings",
      title: "Remember bookings",
      summary: "Save the taken seats after every booking, and load them when the page opens.",
      kind: "practice",
      body: mdx("steps/15-remember-bookings.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "save-bookings",
          text: "Write `saveTaken()`, which stores `state.taken` under `STORAGE_KEY` as JSON text, and call it in `bookSeats` right after the new seats are added.",
          checks: [
            {
              type: "storage",
              key: STORAGE_KEY,
              json: true,
              contains: "B2",
              events: BOOK_B2,
              message:
                "After a booking, the list saved under `STORAGE_KEY` should include the seat just booked.",
            },
            {
              type: "storage",
              key: STORAGE_KEY,
              json: true,
              contains: "A4",
              events: BOOK_B2,
              message:
                "The saved list should hold every taken seat, including the ones sold before, not only the new ones.",
            },
          ],
          hints: [
            "`saveTaken` is one line, and `bookSeats` gets one more line after the `push`.",
            "[localStorage](/reference/local-storage) only stores text, so turn the array into [JSON](/reference/json) with `JSON.stringify` first. See the Saving between visits step and the [saving data with localStorage](/lessons/the-dom/local-storage) lesson.",
            "function saveTaken() {\n  localStorage.________(STORAGE_KEY, JSON._________(state.taken));\n}\n\n// in bookSeats(), after the push:\n_________();",
          ],
        },
        {
          id: "load-bookings",
          text: "Write `loadTaken()`, which returns the list saved under `STORAGE_KEY`, or a copy of `BOOKED_EARLIER` when nothing is saved. Just above the last `render()`, set `state.taken` to `loadTaken()`.",
          checks: [
            call(
              "loadTaken",
              [],
              SAVED_VISIT,
              "`loadTaken()` should return the list saved on this device, parsed from JSON.",
            ),
            dom(
              '[data-seat="D1"]',
              { class: "taken" },
              "Seats booked on an earlier visit, such as D1, should show as taken when the page opens.",
            ),
            dom(
              "#seat-map .seat.taken",
              { count: 8 },
              "The map should show the six seats sold before and the two booked on the earlier visit as taken.",
            ),
            {
              type: "storage",
              key: STORAGE_KEY,
              json: true,
              contains: "D1",
              events: BOOK_B2,
              message:
                "A new booking should keep the seats from the earlier visit in the saved list.",
            },
          ],
          hints: [
            "Read the text with `getItem`. Return a copy of `BOOKED_EARLIER` when it is `null`, and the parsed text otherwise. Then one line before the last `render()`.",
            "`getItem` returns `null` when nothing is stored, and `JSON.parse` turns the text back into an [array](/reference/array). A safe fallback for the first visit is part of [persistence](/reference/persistence). See the Saving between visits step.",
            "function loadTaken() {\n  const saved = localStorage.getItem(___________);\n  if (saved === ____) {\n    return [...______________];\n  }\n  return JSON._____(saved);\n}\n\nstate.taken = _________();\nrender();",
          ],
        },
      ],
      filesAfter: files("after/remember-bookings"),
    },
    {
      id: "what-you-learned",
      title: "What you learned",
      summary: "Building from data, delegation, a countdown, form checks and saving.",
      kind: "recap",
      body: mdx("steps/16-what-you-learned.mdx"),
    },
    {
      id: "next-steps",
      title: "Next steps",
      summary: "Ideas for taking your seat picker further.",
      kind: "recap",
      body: mdx("steps/17-next-steps.mdx"),
    },
  ],
  extensions: [
    "Let people move between seats with the arrow keys, using one keydown listener on the map that moves the focus to the next seat.",
    "Leave a gap for an aisle in the middle of every row, and make the seats next to it a dollar cheaper.",
    "Save whole bookings (name, seats and total) instead of only taken seats, and list them under the form as Your bookings.",
  ],
});
