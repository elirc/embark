import { defineProject, files, mdx } from "@/lib/content/define";

/**
 * dom mode. index.html is given whole; main.js has a locked header (title comments, the
 * hoist/api import and the page's elements). Learners write everything below it, starting
 * from a given `state` object.
 *
 * The practice API answers from the fixtures below (the hoist/api import also switches on its
 * built-in endpoints, which answer anything the fixtures do not). `fakeClock: true` makes the
 * delays repeatable in checks: time only passes in `wait` events, and pending requests are
 * answered in time order when a check's events are done.
 *
 * - `east-jetty` always answers 503 (a bad status: `response.ok` is false).
 * - `river-mouth` fails once like a broken network (fetch rejects with a TypeError), then
 *   answers normally: the Retry button's job.
 * - harbor (400 ms) is slower than north-point (250 ms), so loading both one after the other
 *   takes 650 ms and `Promise.all` takes 400 ms. The comparison shows how long it took.
 */
const header = [
  { file: "index.html", fromLine: 1, toLine: 56 },
  { file: "main.js", fromLine: 1, toLine: 19 },
];

const STATIONS = [
  { id: "harbor", name: "Harbor Steps" },
  { id: "north-point", name: "North Point" },
  { id: "river-mouth", name: "River Mouth" },
  { id: "east-jetty", name: "East Jetty" },
];

const table = (station: string, name: string, tides: [string, "high" | "low", number][]) => ({
  station,
  name,
  date: "2025-01-06",
  tides: tides.map(([time, type, heightM]) => ({ time, type, heightM })),
});

const HARBOR = table("harbor", "Harbor Steps", [
  ["03:12", "low", 0.4],
  ["09:25", "high", 4.1],
  ["15:40", "low", 0.6],
  ["21:52", "high", 3.9],
]);
const NORTH_POINT = table("north-point", "North Point", [
  ["02:48", "high", 3.2],
  ["08:59", "low", 0.9],
  ["15:11", "high", 3.4],
  ["21:20", "low", 0.8],
]);
const RIVER_MOUTH = table("river-mouth", "River Mouth", [
  ["04:05", "low", 0.2],
  ["10:18", "high", 2.7],
  ["16:33", "low", 0.3],
  ["22:41", "high", 2.5],
]);

const BAD_STATUS = "The tide service answered with status 503.";
const NO_NETWORK = "Could not reach the tide service. Check your connection and try again.";

type PageEvent =
  | { type: "click"; selector: string }
  | { type: "change"; selector: string; value: string }
  | { type: "wait"; ms: number };

const click = (selector: string): PageEvent => ({ type: "click", selector });
const pick = (station: string): PageEvent => ({
  type: "change",
  selector: "#station",
  value: station,
});
const wait = (ms: number): PageEvent => ({ type: "wait", ms });
/** Choose a station, press Load and wait for the answer. */
const load = (station: string): PageEvent[] => [pick(station), click("#load"), wait(500)];
/** Choose the second station, press Compare and wait for both answers. */
const compareWith = (station: string): PageEvent[] => [
  { type: "change", selector: "#station-b", value: station },
  click("#compare"),
  wait(500),
];
const retry: PageEvent[] = [click("#retry"), wait(500)];

/** A dom check on `selector` after `events`. */
const dom = (
  selector: string,
  assertion: { text: string } | { count: number } | { exists: boolean },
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

/** The cell in `row` and `column` of the main table. */
const cell = (row: number, column: number) => `#rows tr:nth-child(${row}) td:nth-child(${column})`;

export default defineProject({
  slug: "tide-table",
  track: "async",
  title: "Tide table",
  pitch:
    "Build a tide table that talks to a web service. You will fetch a list of stations and fill a drop-down with it, load the tide times for the chosen station and draw them as a table, show a loading state while you wait, handle a server that answers with an error and a network that drops out, offer a Retry button, and finally load two stations at once with Promise.all to compare them side by side.",
  minutes: 180,
  access: "free",
  concepts: [
    "fetch",
    "json",
    "async-await",
    "loading-states",
    "error-handling",
    "retries",
    "promise-all",
    "rendering-from-state",
  ],
  prerequisites: [
    "async/promises",
    "async/chaining-and-errors",
    "async/async-await",
    "async/fetching-data",
    "async/promise-combinators",
    "async/loading-retries-cancellation",
    "the-dom/creating-and-removing",
    "the-dom/events",
    "the-dom/rendering-from-state",
    "arrays-and-objects/for-of",
    "arrays-and-objects/objects",
  ],
  mode: "dom",
  helpers: ["hoist/api"],
  fakeClock: true,
  fixtures: [
    { url: "/stations", body: STATIONS, delayMs: 300 },
    { url: "/tides?station=harbor", body: HARBOR, delayMs: 400 },
    { url: "/tides?station=north-point", body: NORTH_POINT, delayMs: 250 },
    { url: "/tides?station=river-mouth", fail: true, times: 1, delayMs: 300 },
    { url: "/tides?station=river-mouth", body: RIVER_MOUTH, delayMs: 300 },
    {
      url: "/tides?station=east-jetty",
      status: 503,
      body: { error: "The East Jetty gauge is offline for repairs." },
      delayMs: 350,
    },
  ],
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      summary: "Meet the project: a tide table that loads its data from a web service.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "what-you-will-learn",
      title: "What you will learn",
      summary: "fetch, JSON, loading states, errors, retries and Promise.all.",
      kind: "intro",
      body: mdx("steps/02-what-you-will-learn.mdx"),
    },
    {
      id: "what-you-are-building",
      title: "What you are building",
      summary: "Run the finished tide table, including the stations that misbehave.",
      kind: "concept",
      body: mdx("steps/03-what-you-are-building.mdx"),
      example: { files: files("solution"), mode: "dom" },
    },
    {
      id: "fetch-and-json",
      title: "Asking a server for data",
      summary: "Send a request with fetch and read the JSON in the answer.",
      kind: "concept",
      body: mdx("steps/04-fetch-and-json.mdx"),
      example: { files: files("examples/fetch-and-json"), mode: "console" },
    },
    {
      id: "load-the-stations",
      title: "Load the stations",
      summary: "Fetch the list of stations and fill both drop-down lists with it.",
      kind: "practice",
      body: mdx("steps/05-load-the-stations.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "fill-the-station-list",
          text: "Write `getJSON(path)`, which fetches `BASE_URL` followed by `path` and returns the parsed JSON. Then write `loadStations()`, which gets `/stations` and adds one `<option>` per station to `#station` (its `value` is the station's `id`, its text the `name`). Call `loadStations()` at the bottom of the file.",
          checks: [
            call(
              "getJSON",
              ["/stations"],
              STATIONS,
              '`getJSON("/stations")` should resolve with the list of stations from the tide service.',
            ),
            {
              type: "helperCalls",
              helper: "hoist/api",
              sequence: [{ fn: "fetch", args: ["GET", "/stations"] }],
              message: "When the page opens, it should send one request for `/stations`.",
            },
            dom(
              "#station option",
              { count: 4 },
              "The Station list should have one option for each station.",
            ),
            dom(
              "#station option:nth-child(1)",
              { text: "Harbor Steps" },
              "Each option should show the station's name.",
            ),
            {
              type: "dom",
              selector: "#station option:nth-child(4)",
              attribute: { name: "value", value: "east-jetty" },
              message: "Each option's value should be the station's id.",
            },
          ],
          hints: [
            '`getJSON` is two lines: await the `fetch`, then return `response.json()`. `loadStations` awaits `getJSON("/stations")` and loops over the stations it gets back.',
            "Inside an [async function](/reference/async-function), [await](/reference/await) waits for a promise and gives you its value. [fetch](/reference/fetch) and `response.json()` both return promises. See the [fetching data](/lessons/async/fetching-data) lesson.",
            'async function getJSON(path) {\n  const response = _____ fetch(`${BASE_URL}${path}`);\n  return response.____();\n}\n\nasync function loadStations() {\n  const stations = await _______("/stations");\n  for (const station of stations) {\n    const option = document.createElement("______");\n    option.value = station.__;\n    option.textContent = station.____;\n    stationSelect.______(option);\n  }\n}\n\nloadStations();',
          ],
        },
        {
          id: "fill-both-lists",
          text: "Fill the Compare with list, `#station-b`, with the same stations. Write `addOptions(select, stations)`, which adds the options to one list, and call it for both lists in `loadStations`.",
          checks: [
            dom(
              "#station-b option",
              { count: 4 },
              "The Compare with list should have one option for each station too.",
            ),
            dom(
              "#station-b option:nth-child(2)",
              { text: "North Point" },
              "The Compare with list should show the station names in the same order.",
            ),
            dom(
              "#station option",
              { count: 4 },
              "The Station list should still have all four options: each list needs options of its own, because one element can only be in one place.",
            ),
          ],
          hints: [
            "Move the loop from `loadStations` into `addOptions`, using its `select` parameter instead of `stationSelect`. Then call it twice.",
            "Appending an element that is already on the page moves it. A [function](/reference/function) that creates new options on every call gives each list its own. See the [creating and removing elements](/lessons/the-dom/creating-and-removing) lesson.",
            'function addOptions(______, stations) {\n  for (const station of stations) {\n    const option = document.createElement("option");\n    option.value = station.id;\n    option.textContent = station.name;\n    select.append(______);\n  }\n}\n\nasync function loadStations() {\n  const stations = await getJSON("/stations");\n  addOptions(stationSelect, ________);\n  addOptions(___________, stations);\n}',
          ],
        },
      ],
      filesAfter: files("after/load-the-stations"),
    },
    {
      id: "rows-from-data",
      title: "Rows from data",
      summary:
        "Turn an object from the server into table rows, and wait for one load before the next.",
      kind: "concept",
      body: mdx("steps/06-rows-from-data.mdx"),
      example: { files: files("examples/rows-from-data"), mode: "dom" },
    },
    {
      id: "show-the-tides",
      title: "Show the tides",
      summary: "Load a station's tide times, draw them as rows, and load another with the button.",
      kind: "practice",
      body: mdx("steps/07-show-the-tides.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "draw-the-table",
          text: "Write `tideRow(tide)`, which returns a `<tr>` with three cells: the time, `High` or `Low`, and the height with one decimal and ` m`. Write `render()`, which shows `Tides at <name>` in `#caption` and one row per tide in `#rows`, and `loadTides(station)`, which stores the table for that station in `state.table` and calls `render()`. Replace the last line with `start()`, which loads the stations and then the tides of the selected one.",
          checks: [
            {
              type: "helperCalls",
              helper: "hoist/api",
              sequence: [
                { fn: "fetch", args: ["GET", "/stations"] },
                { fn: "fetch", args: ["GET", "/tides?station=harbor"] },
              ],
              message:
                "When the page opens, it should load the stations first and then the tides of the first station.",
            },
            {
              type: "value",
              name: "state.table.name",
              expected: "Harbor Steps",
              message:
                "After the page opens, `state.table` should hold the first station's tide table.",
            },
            dom("#rows tr", { count: 4 }, "The table should have one row for each tide."),
            dom(
              "#caption",
              { text: "Tides at Harbor Steps" },
              "The caption should name the station whose tides are showing.",
            ),
            dom(cell(2, 1), { text: "09:25" }, "The first cell of each row should be the time."),
            dom(
              cell(2, 2),
              { text: "High" },
              "The second cell should say High or Low, with a capital letter.",
            ),
            dom(
              cell(2, 3),
              { text: "4.1 m" },
              "The third cell should show the height in metres, like 4.1 m.",
            ),
          ],
          hints: [
            "Build the row like the ferry example: a `<td>` for each of the three texts. `render` empties `rows` and appends one row per tide. `start` awaits `loadStations()` before it reads `stationSelect.value`.",
            "`toFixed(1)` keeps one decimal, and the [conditional operator](/reference/conditional-operator) picks between two texts. Without `await`, `start` would read the list before the options arrive. See the Rows from data step and the [async and await](/lessons/async/async-await) lesson.",
            'function tideRow(tide) {\n  const row = document.createElement("__");\n  const kind = tide.type === "high" ? "____" : "Low";\n  for (const text of [tide.time, kind, `${tide.heightM.toFixed(_)} m`]) {\n    const cell = document.createElement("__");\n    cell.textContent = text;\n    row.append(cell);\n  }\n  return ___;\n}\n\nfunction render() {\n  rows.innerHTML = "";\n  if (state.table !== null) {\n    caption.textContent = `Tides at ${state.table.____}`;\n    for (const tide of state.table._____) {\n      rows.append(tideRow(tide));\n    }\n  }\n}\n\nasync function loadTides(station) {\n  state.table = await getJSON(`/tides?station=${_______}`);\n  render();\n}\n\nasync function start() {\n  _____ loadStations();\n  await loadTides(stationSelect.value);\n}\n\nstart();',
          ],
        },
        {
          id: "load-on-click",
          text: "When the Load button is clicked, load the tides of the station chosen in `#station`.",
          checks: [
            dom(
              "#caption",
              { text: "Tides at North Point" },
              "After choosing North Point and pressing Load, the caption should name North Point.",
              load("north-point"),
            ),
            dom(
              cell(1, 1),
              { text: "02:48" },
              "After loading North Point, the rows should show North Point's tide times.",
              load("north-point"),
            ),
            dom(
              "#rows tr",
              { count: 4 },
              "Loading another station should replace the rows, not add to them.",
              load("north-point"),
            ),
          ],
          hints: [
            "Add a click listener to `loadButton` that calls `loadTides` with the value of `stationSelect`.",
            "A `<select>`'s `value` is the value of the option that is chosen. The [event listener](/reference/event-listener) only starts the load; `loadTides` does the rest. See the [events](/lessons/the-dom/events) lesson.",
            'loadButton.addEventListener("_____", () => {\n  _________(stationSelect._____);\n});',
          ],
        },
      ],
      filesAfter: files("after/show-the-tides"),
    },
    {
      id: "loading-states",
      title: "While you wait",
      summary: "Show that something is happening, and stop people asking twice.",
      kind: "concept",
      body: mdx("steps/08-loading-states.mdx"),
      example: { files: files("examples/loading-states"), mode: "dom" },
    },
    {
      id: "loading-state",
      title: "A loading state",
      summary: "Say Loading tides... and disable the button while a request is on its way.",
      kind: "practice",
      body: mdx("steps/09-loading-state.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "status-line",
          text: "Write `statusText(current)`, which returns `Loading tides...` while `current.loading` is true, an empty string when `current.table` is `null`, and otherwise how many tides there are and the date, like `4 tides on 2025-01-06`. Show `statusText(state)` in `#status` in `render`.",
          checks: [
            call(
              "statusText",
              [{ loading: true, table: null, error: "" }],
              "Loading tides...",
              "`statusText` should return the loading message while `loading` is true.",
            ),
            call(
              "statusText",
              [{ loading: false, table: null, error: "" }],
              "",
              "`statusText` should return an empty string when there is no table to describe.",
            ),
            call(
              "statusText",
              [
                {
                  loading: false,
                  error: "",
                  table: { ...HARBOR, date: "2025-01-07", tides: HARBOR.tides.slice(0, 2) },
                },
              ],
              "2 tides on 2025-01-07",
              "`statusText` should count the tides in the table it is given and use that table's date.",
            ),
            dom(
              "#status",
              { text: "4 tides on 2025-01-06" },
              "When the first station has loaded, the status line should describe its table.",
            ),
          ],
          hints: [
            "Check `current.loading` first, then whether `current.table` is `null`, and build the last text from `current.table`. Use the parameter, not `state`.",
            "An [early return](/reference/early-return) ends the function as soon as one case matches. The number of tides is the `length` of the `tides` [array](/reference/array). See the [loading states, retries and cancellation](/lessons/async/loading-retries-cancellation) lesson.",
            'function statusText(current) {\n  if (current._______) {\n    return "Loading tides...";\n  }\n  if (current.table === ____) {\n    return "";\n  }\n  return `${current.table.tides.______} tides on ${current.table.____}`;\n}\n\n// in render():\nstatusLine.textContent = statusText(_____);',
          ],
        },
        {
          id: "busy-button",
          text: "In `loadTides`, set `state.loading` to `true` and render before you wait for the tides, and back to `false` before the last render. In `render`, disable the Load button while `state.loading` is true.",
          checks: [
            dom(
              "#caption",
              { text: "Tides at North Point" },
              "While North Point is loading, a second click on Load should do nothing, so North Point stays on show.",
              [pick("north-point"), click("#load"), pick("harbor"), click("#load"), wait(500)],
            ),
            dom(
              "#load[disabled]",
              { exists: false },
              "Once the tides have arrived, the Load button should work again.",
              load("north-point"),
            ),
          ],
          hints: [
            "Two new lines at the start of `loadTides`, one before its last `render()`, and one line in `render` that sets `loadButton.disabled`.",
            "A disabled button ignores clicks, which is part of a good [loading state](/reference/loading-state). `render` draws the button from `state.loading` like everything else, so the [state](/reference/state) decides. See the While you wait step.",
            "async function loadTides(station) {\n  state.loading = ____;\n  render();\n  state.table = await getJSON(`/tides?station=${station}`);\n  state.loading = _____;\n  render();\n}\n\n// in render():\nloadButton.________ = state.loading;",
          ],
        },
      ],
      filesAfter: files("after/loading-state"),
    },
    {
      id: "when-requests-fail",
      title: "When requests fail",
      summary: "A bad status is still an answer; a network failure is no answer at all.",
      kind: "concept",
      body: mdx("steps/10-when-requests-fail.mdx"),
      example: { files: files("examples/when-requests-fail"), mode: "console" },
    },
    {
      id: "handle-failures",
      title: "Handle failures",
      summary: "Turn bad statuses and network failures into a clear message on the page.",
      kind: "practice",
      body: mdx("steps/11-handle-failures.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "bad-status",
          text: "In `getJSON`, throw an `Error` with the message `The tide service answered with status <status>.` when `response.ok` is false. In `loadTides`, catch errors: clear the table, put the message in `state.error`, and always switch `loading` off. In `render`, show `state.error` in `#error-text`, and hide `#error` while there is no error.",
          checks: [
            dom(
              "#error-text",
              { text: BAD_STATUS },
              "Loading East Jetty should show the message from the task, with the status the service answered.",
              load("east-jetty"),
            ),
            dom(
              "#error[hidden]",
              { exists: false },
              "When loading fails, the error box should be visible.",
              load("east-jetty"),
            ),
            dom(
              "#rows tr",
              { count: 0 },
              "When loading fails, the table should be empty instead of showing the previous station.",
              load("east-jetty"),
            ),
            dom(
              "#load[disabled]",
              { exists: false },
              "After a failed load, the Load button should work again.",
              load("east-jetty"),
            ),
            dom(
              "#error[hidden]",
              { exists: true },
              "Loading a working station after a failure should hide the error box again.",
              [...load("east-jetty"), ...load("harbor")],
            ),
          ],
          hints: [
            "Check `response.ok` before you call `response.json()`. In `loadTides`, wrap the `await` in `try`, and set `state.loading = false` after the whole `try...catch` so it runs either way.",
            "fetch resolves even for a bad [HTTP status](/reference/http-status). A [throw statement](/reference/throw-statement) rejects the promise of an async function, and [try...catch](/reference/try-catch) catches it where you `await` it. The `hidden` property hides an element. See the [chaining and error handling](/lessons/async/chaining-and-errors) lesson.",
            '// in getJSON, after the fetch:\nif (!response.__) {\n  throw new Error(`The tide service answered with status ${response.______}.`);\n}\n\n// loadTides:\nstate.loading = true;\nstate.error = "";\nrender();\n___ {\n  state.table = await getJSON(`/tides?station=${station}`);\n} _____ (error) {\n  state.table = ____;\n  state.error = error._______;\n}\nstate.loading = false;\nrender();\n\n// in render():\nerrorText.textContent = state.error;\nerrorBox.______ = state.error === "";',
          ],
        },
        {
          id: "network-failure",
          text: "When `fetch` itself rejects because the network failed, make `getJSON` throw an `Error` with the message `Could not reach the tide service. Check your connection and try again.` instead.",
          checks: [
            dom(
              "#error-text",
              { text: NO_NETWORK },
              "When the network fails, the error box should show the message from the task instead of the browser's own wording.",
              load("river-mouth"),
            ),
            dom(
              "#error[hidden]",
              { exists: false },
              "When the network fails, the error box should be visible.",
              load("river-mouth"),
            ),
            dom(
              "#error-text",
              { text: BAD_STATUS },
              "A bad status should still show its own message.",
              load("east-jetty"),
            ),
          ],
          hints: [
            "Only the `fetch` line can fail this way. Declare `let response;` first, then put just the `fetch` in its own `try`, and throw your own Error in its `catch`.",
            "fetch rejects with a [TypeError](/reference/type-error) when no answer arrives. A `try` around one line catches only that line's errors, so the bad-status check below it stays separate. See the When requests fail step.",
            'let response;\n___ {\n  response = await fetch(`${BASE_URL}${path}`);\n} _____ (error) {\n  throw new _____("Could not reach the tide service. Check your connection and try again.");\n}\nif (!response.ok) {\n  // ...',
          ],
        },
      ],
      filesAfter: files("after/handle-failures"),
    },
    {
      id: "trying-again",
      title: "Trying again",
      summary: "Some failures go away on their own: give people a way to ask again.",
      kind: "concept",
      body: mdx("steps/12-trying-again.mdx"),
      example: { files: files("examples/trying-again"), mode: "console" },
    },
    {
      id: "retry",
      title: "Retry",
      summary: "Remember which station failed, and load it again from the Retry button.",
      kind: "practice",
      body: mdx("steps/13-retry.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "retry-button",
          text: "In `loadTides`, remember the station in `state.station`. When the Retry button is clicked, load `state.station` again.",
          checks: [
            dom(
              "#caption",
              { text: "Tides at River Mouth" },
              "River Mouth fails once and then works, so pressing Retry after the failure should show its tides.",
              [...load("river-mouth"), ...retry],
            ),
            dom(
              "#rows tr",
              { count: 4 },
              "After a successful retry, the table should show the station's tides.",
              [...load("river-mouth"), ...retry],
            ),
            dom(
              "#error[hidden]",
              { exists: true },
              "After a successful retry, the error box should be hidden again.",
              [...load("river-mouth"), ...retry],
            ),
            dom(
              "#caption",
              { text: "Tides at River Mouth" },
              "Retry should load the station that failed, even if someone has changed the list since.",
              [...load("river-mouth"), pick("harbor"), ...retry],
            ),
            dom(
              "#error-text",
              { text: BAD_STATUS },
              "East Jetty keeps failing, so after Retry the error box should still explain why.",
              [...load("east-jetty"), ...retry],
            ),
          ],
          hints: [
            "One line at the top of `loadTides` stores the station, and one listener on `retryButton` calls `loadTides` with it.",
            "A [retry](/reference/retry) repeats the request that failed, and the [state](/reference/state) object remembers it between clicks. Reading the list again would retry the wrong station if it changed. See the Trying again step.",
            '// first line of loadTides:\nstate._______ = station;\n\nretryButton.addEventListener("click", () => {\n  _________(state.station);\n});',
          ],
        },
      ],
      filesAfter: files("after/retry"),
    },
    {
      id: "side-by-side",
      title: "Side by side",
      summary: "Start two requests at once and wait for both with Promise.all.",
      kind: "concept",
      body: mdx("steps/14-side-by-side.mdx"),
      example: { files: files("examples/side-by-side"), mode: "console" },
    },
    {
      id: "compare-stations",
      title: "Compare two stations",
      summary: "Load two stations together, show them in panels, and handle a failed comparison.",
      kind: "practice",
      body: mdx("steps/15-compare-stations.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "load-a-pair",
          text: "Write `loadPair(first, second)`, which loads both stations' tables at the same time with `Promise.all`. When Compare is clicked, store both tables in `state.pair` and how many milliseconds it took in `state.pairMs`. In `render`, add one `.panel` per table to `#compare-panels` (a `<section>` with an `<h3>` for the name and a `<table>` of `tideRow`s) and show `Loaded both stations in <ms> ms.` in `#compare-time`.",
          checks: [
            call(
              "loadPair",
              ["harbor", "north-point"],
              [HARBOR, NORTH_POINT],
              '`loadPair("harbor", "north-point")` should resolve with both tables, in the order they were asked for.',
            ),
            dom(
              "#compare-panels .panel",
              { count: 2 },
              "After Compare, there should be one panel for each station.",
              compareWith("north-point"),
            ),
            dom(
              "#compare-panels .panel:nth-child(1) h3",
              { text: "Harbor Steps" },
              "The first panel should be the station chosen in the Station list.",
              compareWith("north-point"),
            ),
            dom(
              "#compare-panels .panel:nth-child(2) h3",
              { text: "North Point" },
              "The second panel should be the station chosen in the Compare with list.",
              compareWith("north-point"),
            ),
            dom(
              "#compare-panels .panel:nth-child(2) tr",
              { count: 4 },
              "Each panel should have one row per tide.",
              compareWith("north-point"),
            ),
            dom(
              "#compare-time",
              { text: "Loaded both stations in 400 ms." },
              "Both requests should be on their way at the same time, so the comparison takes as long as the slower station alone.",
              compareWith("north-point"),
            ),
            {
              type: "structure",
              rule: "contains",
              construct: { is: "methodCall", name: "all", object: "Promise" },
              message: "Use `Promise.all` to wait for both requests together.",
            },
          ],
          hints: [
            "Start both `getJSON` calls without `await`, put the two promises in an array, and return `Promise.all` of that array. In the click listener, read `Date.now()` before and after awaiting it.",
            "[Promise.all](/reference/promise-all) resolves with an array of results in the same order as its promises, once all of them have resolved. See the Side by side step and the [Promise.all, allSettled and race](/lessons/async/promise-combinators) lesson.",
            'function loadPair(first, second) {\n  return Promise.___([\n    getJSON(`/tides?station=${first}`),\n    getJSON(`/tides?station=${______}`),\n  ]);\n}\n\nasync function compare() {\n  const started = Date.___();\n  state.pair = await loadPair(stationSelect.value, otherSelect._____);\n  state.pairMs = Date.now() - _______;\n  render();\n}\n\ncompareButton.addEventListener("click", _______);',
          ],
        },
        {
          id: "compare-failure",
          text: "If either station fails, show the error's message in `#compare-error`, empty `state.pair` so no panels show, and show nothing in `#compare-time`. Clear the message after a comparison works.",
          checks: [
            dom(
              "#compare-error",
              { text: BAD_STATUS },
              "Comparing with East Jetty should show why the comparison failed.",
              compareWith("east-jetty"),
            ),
            dom(
              "#compare-panels .panel",
              { count: 0 },
              "When one station fails, no panels should show, not even the one that worked.",
              compareWith("east-jetty"),
            ),
            dom(
              "#compare-panels .panel",
              { count: 0 },
              "A failed comparison should also remove the panels of an earlier comparison.",
              [...compareWith("north-point"), ...compareWith("east-jetty")],
            ),
            dom(
              "#compare-time",
              { text: "" },
              "After a failed comparison, the time line should be empty.",
              [...compareWith("north-point"), ...compareWith("east-jetty")],
            ),
            dom(
              "#compare-error",
              { text: "" },
              "A comparison that works should clear the message from an earlier failure.",
              [...compareWith("east-jetty"), ...compareWith("north-point")],
            ),
          ],
          hints: [
            "Wrap the `await loadPair(...)` in `try...catch`. In the `catch`, set `state.pair` to an empty array and `state.pairError` to the message. In `render`, show the time only when there are two tables.",
            "`Promise.all` rejects as soon as one of its promises rejects, with that promise's error, so one [try...catch](/reference/try-catch) covers both requests. See the [Promise.all, allSettled and race](/lessons/async/promise-combinators) lesson.",
            'try {\n  state.pair = await loadPair(stationSelect.value, otherSelect.value);\n  state.pairMs = Date.now() - started;\n  state.pairError = __;\n} _____ (error) {\n  state.pair = __;\n  state.pairError = error.message;\n}\n\n// in render():\ncompareError.textContent = state.pairError;\nif (state.pair.length === _) {\n  compareTime.textContent = `Loaded both stations in ${state.pairMs} ms.`;\n} else {\n  compareTime.textContent = "";\n}',
          ],
        },
      ],
      filesAfter: files("after/compare-stations"),
    },
    {
      id: "what-you-learned",
      title: "What you learned",
      summary: "fetch, JSON, loading states, two kinds of failure, retry and Promise.all.",
      kind: "recap",
      body: mdx("steps/16-what-you-learned.mdx"),
    },
    {
      id: "next-steps",
      title: "Next steps",
      summary: "Ideas for taking your tide table further.",
      kind: "recap",
      body: mdx("steps/17-next-steps.mdx"),
    },
  ],
  extensions: [
    "Retry automatically: when the network fails, wait one second and try once more before showing the error box.",
    "Use Promise.allSettled for the comparison, so a station that works still shows its panel when the other one fails.",
    "Mark the next tide: compare each tide's time with a time you choose, and give the first one after it a highlight class.",
  ],
});
