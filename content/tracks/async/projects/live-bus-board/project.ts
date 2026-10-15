import { defineProject, files, mdx } from "@/lib/content/define";

/**
 * dom mode. index.html and style.css are given whole; main.js has a locked header (the hoist/api
 * import, two constants and the page's elements). Learners write everything below it, starting
 * from a given `state` object and a small `span` helper.
 *
 * The practice service answers from the fixtures below. `fakeClock: true` makes every delay
 * repeatable in checks: time only passes in `wait` events, and pending requests and timeouts are
 * answered in time order while a check settles. Timeline of the first update (all times from the
 * start of the run):
 *   - /stops answers at 200 ms; the four departure requests start together at 200 ms.
 *   - quay answers 503 at 450, market at 500, station at 650, hill (slow the first time) at 3700.
 *   - Without a time limit the update takes 3500 ms (the slowest stop); with TIME_LIMIT_MS
 *     (2000) Hill Park gives up at 2200 and the update takes 2000 ms.
 * Every later request: market answers newer times, station answers 503 (it worked once, so the
 * last step keeps its old departures), hill answers in 400 ms and quay keeps answering 503. A
 * refresh therefore takes 450 ms (the 503 from station is the slowest answer).
 * The auto-refresh interval starts when the first update ends (2200 ms), so it fires at 32200,
 * 62200, ...; the run itself settles at 3700 ms, when the slow hill request is answered.
 */
const locked = [
  { file: "index.html", fromLine: 1, toLine: 19 },
  { file: "style.css", fromLine: 1, toLine: 19 },
  { file: "main.js", fromLine: 1, toLine: 14 },
];

const STOPS = [
  { id: "market", name: "Market Square" },
  { id: "station", name: "Station Road" },
  { id: "hill", name: "Hill Park" },
  { id: "quay", name: "Quay Steps" },
];

type Departure = { line: string; to: string; inMin: number };
const departures = (rows: [string, string, number][]): Departure[] =>
  rows.map(([line, to, inMin]) => ({ line, to, inMin }));

const MARKET_FIRST = departures([
  ["4", "Hospital", 0],
  ["11", "Beach Road", 7],
  ["4", "Hospital", 19],
]);
const MARKET_LATER = departures([
  ["11", "Beach Road", 6],
  ["4", "Hospital", 18],
  ["7", "Old Town", 24],
]);
const STATION_FIRST = departures([
  ["2", "Airport", 1],
  ["9", "University", 12],
]);
const HILL = departures([
  ["7", "Old Town", 3],
  ["15", "Lakeside", 14],
]);

const SERVICE_DOWN = { error: "This stop's sign is not sending times." };

type PageEvent = { type: "click"; selector: string } | { type: "wait"; ms: number };

const click = (selector: string): PageEvent => ({ type: "click", selector });
const wait = (ms: number): PageEvent => ({ type: "wait", ms });
const REFRESH = click("#refresh");
const PAUSE = click("#auto");

/** A dom check on `selector` after `events`. */
const dom = (
  selector: string,
  assertion: { text: string } | { count: number } | { exists: boolean } | { class: string },
  message: string,
  events: PageEvent[] = [],
  settle?: false,
) => ({
  type: "dom" as const,
  selector,
  ...assertion,
  ...(events.length > 0 ? { events } : {}),
  ...(settle === false ? { settle } : {}),
  message,
});

const call = (fn: string, args: unknown[], expected: unknown, message: string) => ({
  type: "call" as const,
  fn,
  args,
  expected,
  message,
});

/** The board of the stop in position `n` (1 to 4). */
const board = (n: number) => `#boards .board:nth-child(${n})`;

export default defineProject({
  slug: "live-bus-board",
  track: "async",
  title: "Live bus board",
  pitch:
    "Build a live departure board for four bus stops, fed by a web service that does not always behave. You will load every stop at the same time with Promise.allSettled so one failing stop cannot blank the board, give a slow stop two seconds with Promise.race before you give up on it, show how long each update took, refresh the board on a timer with a button to pause it, and keep the last good times, marked as old, when a stop stops answering.",
  minutes: 180,
  access: "pro",
  concepts: [
    "fetch",
    "error-handling",
    "promise-all-settled",
    "promise-race",
    "timeouts",
    "loading-states",
    "set-interval",
    "rendering-from-state",
  ],
  prerequisites: [
    "async/timers-and-callbacks",
    "async/promises",
    "async/chaining-and-errors",
    "async/async-await",
    "async/fetching-data",
    "async/promise-combinators",
    "async/loading-retries-cancellation",
    "the-dom/creating-and-removing",
    "the-dom/events",
    "the-dom/rendering-from-state",
    "arrays-and-objects/map-filter-find",
  ],
  mode: "dom",
  entry: "index.html",
  helpers: ["hoist/api"],
  fakeClock: true,
  fixtures: [
    { url: "/stops", body: STOPS, delayMs: 200 },
    {
      url: "/departures?stop=market",
      body: { stop: "market", departures: MARKET_FIRST },
      times: 1,
      delayMs: 300,
    },
    { url: "/departures?stop=market", body: { stop: "market", departures: MARKET_LATER }, delayMs: 300 },
    {
      url: "/departures?stop=station",
      body: { stop: "station", departures: STATION_FIRST },
      times: 1,
      delayMs: 450,
    },
    { url: "/departures?stop=station", status: 503, body: SERVICE_DOWN, delayMs: 450 },
    {
      url: "/departures?stop=hill",
      body: { stop: "hill", departures: HILL },
      times: 1,
      delayMs: 3500,
    },
    { url: "/departures?stop=hill", body: { stop: "hill", departures: HILL }, delayMs: 400 },
    { url: "/departures?stop=quay", status: 503, body: SERVICE_DOWN, delayMs: 250 },
  ],
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      summary: "Meet the project: a bus board fed by a service that does not always behave.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "what-you-will-learn",
      title: "What you will learn",
      summary: "fetch errors, Promise.allSettled, Promise.race, intervals and stale data.",
      kind: "intro",
      body: mdx("steps/02-what-you-will-learn.mdx"),
    },
    {
      id: "what-you-are-building",
      title: "What you are building",
      summary: "Run the finished board, refresh it and watch each stop misbehave.",
      kind: "concept",
      body: mdx("steps/03-what-you-are-building.mdx"),
      example: { files: files("solution"), mode: "dom" },
    },
    {
      id: "asking-for-data",
      title: "Asking for data",
      summary: "fetch a path, check response.ok, throw on a bad status and read the JSON.",
      kind: "concept",
      body: mdx("steps/04-asking-for-data.mdx"),
      example: { files: files("examples/asking-for-data"), mode: "console", entry: "main.js" },
    },
    {
      id: "first-board",
      title: "The first board",
      summary: "Load the stops and show the departures of the first one.",
      kind: "practice",
      body: mdx("steps/05-first-board.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "get-json",
          text: "Write `getJSON(path)`, which fetches `BASE_URL` followed by `path`, throws an `Error` with the message `The service answered 503.` (with the real status) when the answer is not OK, and returns the parsed JSON.",
          checks: [
            call(
              "getJSON",
              ["/stops"],
              STOPS,
              '`getJSON("/stops")` should resolve with the list of stops from the bus service.',
            ),
            {
              type: "call",
              fn: "getJSON",
              args: ["/departures?stop=quay"],
              throws: { name: "Error", messageIncludes: "The service answered 503." },
              message:
                "Quay Steps answers with status 503, so `getJSON` should reject with an Error saying `The service answered 503.`",
            },
          ],
          hints: [
            "Await the `fetch`, check `response.ok`, throw when it is false, and return `response.json()`.",
            "`fetch` resolves even for a bad [HTTP status](/reference/http-status); only a missing answer makes it reject. A [throw statement](/reference/throw-statement) in an [async function](/reference/async-function) rejects its promise. See the Asking for data step and the [fetching data](/lessons/async/fetching-data) lesson.",
            "async function getJSON(path) {\n  const response = _____ fetch(`${________}${path}`);\n  if (!response.__) {\n    throw new Error(`The service answered ${response.______}.`);\n  }\n  return response.____();\n}",
          ],
        },
        {
          id: "show-first-stop",
          text: "Write `loadBoard(stop)`, which gets `/departures?stop=<id>` and returns a board `{ id, name, departures, problem: \"\" }`. Write `render()`, which empties `boards` and adds a `section.board` with the stop's name in an `<h2>` for each board in `state.boards`. Write `start()`, which loads the stops into `state.stops`, puts the first stop's board in `state.boards` as a list of one and renders, and call `start()` at the bottom.",
          checks: [
            {
              type: "helperCalls",
              helper: "hoist/api",
              sequence: [
                { fn: "fetch", args: ["GET", "/stops"] },
                { fn: "fetch", args: ["GET", "/departures?stop=market"] },
              ],
              message:
                "When the page opens, it should ask for the stops first, then for the departures of the first stop, Market Square.",
            },
            {
              type: "value",
              name: "state.stops",
              expected: STOPS,
              message: "`state.stops` should hold the list of stops from the service.",
            },
            {
              type: "value",
              name: "state.boards",
              expected: [
                { id: "market", name: "Market Square", departures: MARKET_FIRST, problem: "" },
              ],
              message:
                "`state.boards` should hold one board for Market Square: its id, its name, the departures from the answer and an empty `problem`.",
            },
            dom(
              "#boards .board",
              { count: 1 },
              "The page should show one `section.board` for the one board in `state.boards`.",
            ),
            dom(
              "#boards .board h2",
              { text: "Market Square" },
              "Each board should show its stop's name in an `<h2>`.",
            ),
          ],
          hints: [
            "`loadBoard` awaits `getJSON` with a template literal path and returns a new object. `start` awaits `getJSON(\"/stops\")`, then `loadBoard(state.stops[0])`.",
            "Without `await`, `start` would go on before the stops arrive, and `state.stops[0]` would not exist yet. `render` follows the [state](/reference/state): empty, then append. See the [async and await](/lessons/async/async-await) lesson.",
            'async function loadBoard(stop) {\n  const data = await getJSON(`/departures?stop=${stop.__}`);\n  return { id: stop.id, name: stop.____, departures: data.__________, problem: "" };\n}\n\nfunction render() {\n  boards.innerHTML = "";\n  for (const board of state.______) {\n    const section = document.createElement("_______");\n    section.className = "board";\n    const heading = document.createElement("h2");\n    heading.textContent = board.____;\n    section.append(heading);\n    boards.append(_______);\n  }\n}\n\nasync function start() {\n  state.stops = await getJSON("______");\n  const first = await _________(state.stops[0]);\n  state.boards = [_____];\n  render();\n}\n\nstart();',
          ],
        },
        {
          id: "list-departures",
          text: "Write `dueText(minutes)`, which returns `Due` for 0 and text such as `7 min` otherwise, and `departureItem(departure)`, which returns an `<li>` with three spans made by `span`: `line`, `to` and `due`. Add a `<ul>` with one item per departure to each board.",
          checks: [
            call("dueText", [0], "Due", "A bus that leaves now should say `Due`."),
            call("dueText", [7], "7 min", "A bus that leaves in 7 minutes should say `7 min`."),
            dom(
              "#boards .board li",
              { count: 3 },
              "The Market Square board should list its three departures.",
            ),
            dom(
              "#boards .board li:nth-child(2) .line",
              { text: "11" },
              "Each departure should show its line in a span with the class `line`.",
            ),
            dom(
              "#boards .board li:nth-child(2) .to",
              { text: "Beach Road" },
              "Each departure should show where the bus goes in a span with the class `to`.",
            ),
            dom(
              "#boards .board li:nth-child(2) .due",
              { text: "7 min" },
              "Each departure should show `dueText` of its minutes in a span with the class `due`.",
            ),
            dom(
              "#boards .board li:nth-child(1) .due",
              { text: "Due" },
              "The first bus at Market Square leaves now, so it should say `Due`.",
            ),
          ],
          hints: [
            "`dueText` is an `if` with an early return. `departureItem` makes the `<li>` and appends three `span(...)` calls. In `render`, make a `<ul>`, append one item per departure, and append the list to the section.",
            "`append` takes several elements at once, in order. The given `span` [helper function](/reference/helper-function) sets the class and the text for you. See the [creating and removing elements](/lessons/the-dom/creating-and-removing) lesson.",
            'function dueText(minutes) {\n  if (minutes === _) {\n    return "___";\n  }\n  return `${minutes} min`;\n}\n\nfunction departureItem(departure) {\n  const item = document.createElement("li");\n  item.append(span("line", departure.____), span("to", departure.__), span("due", _______(departure.inMin)));\n  return item;\n}\n\n// in render(), inside the loop:\nconst list = document.createElement("__");\nfor (const departure of board.departures) {\n  list.append(_____________(departure));\n}\nsection.append(list);',
          ],
        },
      ],
      filesAfter: files("after/first-board"),
    },
    {
      id: "waiting-for-many",
      title: "Waiting for many",
      summary: "Start requests together; Promise.all fails fast, Promise.allSettled reports each.",
      kind: "concept",
      body: mdx("steps/06-waiting-for-many.mdx"),
      example: { files: files("examples/waiting-for-many"), mode: "console", entry: "main.js" },
    },
    {
      id: "every-stop",
      title: "Every stop",
      summary: "Load all four stops at once, explain the ones that fail, and time the update.",
      kind: "practice",
      body: mdx("steps/07-every-stop.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "load-every-stop",
          text: "Write `boardFrom(result, stop)`, which returns a fulfilled result's value, or for a rejected one a board with the stop's id and name, no departures and the error's message as `problem`. Write `refresh()`, which loads every stop's board at once with `Promise.allSettled`, puts one board per stop in `state.boards` and renders, and make `start` await it. Show a board with a problem with the class `failed` and a `p.problem` saying `Not available: ` and the problem.",
          checks: [
            call(
              "boardFrom",
              [
                { status: "fulfilled", value: { id: "x", name: "X", departures: [], problem: "" } },
                { id: "x", name: "X" },
              ],
              { id: "x", name: "X", departures: [], problem: "" },
              "For a fulfilled result, `boardFrom` should return the result's `value`.",
            ),
            call(
              "boardFrom",
              [{ status: "rejected", reason: { message: "Gone." } }, { id: "x", name: "X" }],
              { id: "x", name: "X", departures: [], problem: "Gone." },
              "For a rejected result, `boardFrom` should return a board for the stop with no departures and the error's message as its `problem`.",
            ),
            dom(
              "#boards .board",
              { count: 4 },
              "There should be one board for every stop, including the stops that fail.",
            ),
            dom(
              `${board(4)} h2`,
              { text: "Quay Steps" },
              "The boards should be in the same order as `state.stops`, so Quay Steps comes last.",
            ),
            dom(
              `${board(2)} li`,
              { count: 2 },
              "Station Road works, so its board should list its departures even though Quay Steps fails.",
            ),
            dom(
              `${board(4)} .problem`,
              { text: "Not available: The service answered 503." },
              "A board whose stop failed should say `Not available: ` followed by the problem.",
            ),
            dom(
              board(4),
              { class: "failed" },
              "A board whose stop failed should have the class `failed`.",
            ),
            {
              type: "helperCalls",
              helper: "hoist/api",
              countOf: "fetch",
              exactly: 5,
              message:
                "When the page opens, it should ask for the stops once and for each stop's departures once: five requests in all.",
            },
            {
              type: "structure",
              rule: "contains",
              construct: { is: "methodCall", name: "allSettled", object: "Promise" },
              message: "Wait for the stops with `Promise.allSettled`, so one failure cannot stop the others.",
            },
          ],
          hints: [
            "`refresh` maps the stops to `loadBoard` promises without awaiting each one, awaits `Promise.allSettled` of that array, then maps each result, with its index, through `boardFrom`.",
            "[Promise.allSettled](/reference/promise-all-settled) never rejects; each result has `status` and either `value` or `reason`, in the order of the promises. See the Waiting for many step and the [Promise.all, allSettled and race](/lessons/async/promise-combinators) lesson.",
            'function boardFrom(result, stop) {\n  if (result.status === "_________") {\n    return result._____;\n  }\n  return { id: stop.id, name: stop.name, departures: [], problem: result.______.message };\n}\n\nasync function refresh() {\n  const results = await Promise.__________(state.stops.map((stop) => _________(stop)));\n  state.boards = results.map((result, i) => boardFrom(result, state.stops[_]));\n  render();\n}\n\n// in render(), for each board:\nif (board.problem !== "") {\n  section.classList.add("______");\n  const problem = document.createElement("p");\n  problem.className = "problem";\n  problem.textContent = `Not available: ${board._______}`;\n  section.append(problem);\n}',
          ],
        },
        {
          id: "update-status",
          text: "Write `statusText(current)`, which returns `Updating...` while `current.loading` is true, `\"\"` before the first update, and otherwise text such as `Update 1 finished in 3500 ms.`. In `refresh`, set `state.loading` and render before waiting, time the wait with `Date.now()` into `state.lastMs`, add 1 to `state.updates` and switch `loading` off before the last render. Show `statusText(state)` in `statusLine`.",
          checks: [
            call(
              "statusText",
              [{ loading: true, updates: 2, lastMs: 450 }],
              "Updating...",
              "While an update is loading, the status should say `Updating...`.",
            ),
            call(
              "statusText",
              [{ loading: false, updates: 0, lastMs: 0 }],
              "",
              "Before the first update has finished, the status should be empty.",
            ),
            call(
              "statusText",
              [{ loading: false, updates: 3, lastMs: 120 }],
              "Update 3 finished in 120 ms.",
              "After an update, the status should count the updates and say how long the last one took, from the object it is given.",
            ),
            dom(
              "#status",
              { text: "Update 1 finished in 3500 ms." },
              "All four stops load at the same time, so the first update should take as long as the slowest stop, Hill Park: 3500 ms.",
            ),
            {
              type: "value",
              name: "state.loading",
              expected: false,
              message: "Once the update has finished, `state.loading` should be `false` again.",
            },
          ],
          hints: [
            "`statusText` checks `loading` first, then whether `updates` is 0. In `refresh`, read `Date.now()` just before the `await` and again after it.",
            "`Date.now()` gives the time in milliseconds, so the difference of two readings is how long the wait took. A [loading state](/reference/loading-state) tells people that something is happening. See the Waiting for many step.",
            'function statusText(current) {\n  if (current._______) {\n    return "Updating...";\n  }\n  if (current.updates === _) {\n    return "";\n  }\n  return `Update ${current._______} finished in ${current.______} ms.`;\n}\n\n// refresh():\nstate.loading = ____;\nrender();\nconst started = Date.___();\n// ... await Promise.allSettled and build state.boards ...\nstate.lastMs = Date.now() - _______;\nstate.updates += 1;\nstate.loading = _____;\nrender();\n\n// in render():\nstatusLine.textContent = __________(state);',
          ],
        },
      ],
      filesAfter: files("after/every-stop"),
    },
    {
      id: "a-time-limit",
      title: "A time limit",
      summary: "Race a request against a timer that rejects, and see who wins.",
      kind: "concept",
      body: mdx("steps/08-a-time-limit.mdx"),
      example: { files: files("examples/a-time-limit"), mode: "console", entry: "main.js" },
    },
    {
      id: "time-limit",
      title: "Give up in time",
      summary: "Give every stop two seconds, so one slow stop cannot hold up the board.",
      kind: "practice",
      body: mdx("steps/09-time-limit.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "give-up-in-time",
          text: "Write `timeout(ms)`, which returns a promise that rejects after `ms` milliseconds with an `Error` saying `No answer after 2 seconds.` (the seconds worked out from `ms`). In `loadBoard`, race the request against `timeout(TIME_LIMIT_MS)` with `Promise.race`.",
          checks: [
            {
              type: "call",
              fn: "timeout",
              args: [2000],
              throws: { name: "Error", messageIncludes: "No answer after 2 seconds." },
              message: "`timeout(2000)` should reject with an Error saying `No answer after 2 seconds.`",
            },
            {
              type: "call",
              fn: "timeout",
              args: [500],
              throws: { name: "Error", messageIncludes: "No answer after 0.5 seconds." },
              message: "Work the seconds out from `ms`, so `timeout(500)` says `No answer after 0.5 seconds.`",
            },
            dom(
              `${board(3)} .problem`,
              { text: "Not available: No answer after 2 seconds." },
              "Hill Park is slow the first time, so its board should give up after `TIME_LIMIT_MS` and say so.",
            ),
            dom(
              "#status",
              { text: "Update 1 finished in 2000 ms." },
              "With a time limit, the slow stop should hold the update up for `TIME_LIMIT_MS` at most.",
            ),
            dom(
              `${board(1)} li`,
              { count: 3 },
              "Stops that answer in time should still show their departures.",
            ),
            {
              type: "structure",
              rule: "contains",
              construct: { is: "methodCall", name: "race", object: "Promise" },
              message: "Race the request against the timer with `Promise.race`.",
            },
          ],
          hints: [
            "`timeout` wraps a `setTimeout` in `new Promise` and only ever calls `reject`. In `loadBoard`, keep the `getJSON(...)` promise in a `const`, then `await Promise.race([...])`.",
            "[Promise.race](/reference/promise-race) settles like the first promise to settle. A [timer](/reference/timer) inside a promise lets time itself reject. See the A time limit step and the [Promise.all, allSettled and race](/lessons/async/promise-combinators) lesson.",
            "function timeout(ms) {\n  return new Promise((resolve, ______) => {\n    setTimeout(() => {\n      reject(new Error(`No answer after ${ms / ____} seconds.`));\n    }, __);\n  });\n}\n\nasync function loadBoard(stop) {\n  const request = getJSON(`/departures?stop=${stop.id}`);\n  const data = await Promise.____([request, _______(TIME_LIMIT_MS)]);\n  // ... return the board as before\n}",
          ],
        },
      ],
      filesAfter: files("after/time-limit"),
    },
    {
      id: "again-and-again",
      title: "Again and again",
      summary: "Run an async function on an interval, without letting two runs overlap.",
      kind: "concept",
      body: mdx("steps/10-again-and-again.mdx"),
      example: { files: files("examples/again-and-again"), mode: "dom" },
    },
    {
      id: "keep-it-fresh",
      title: "Keep it fresh",
      summary: "Refresh with a button and on a timer, and pause or resume the timer.",
      kind: "practice",
      body: mdx("steps/11-keep-it-fresh.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "refresh-button",
          text: "Make the Refresh now button call `refresh()`. Make `refresh` return straight away while `state.loading` is true, and in `render` disable `refreshButton` while it is.",
          checks: [
            dom(
              "#status",
              { text: "Update 2 finished in 450 ms." },
              "Clicking Refresh now should load every board again.",
              [REFRESH],
            ),
            dom(
              `${board(1)} li:nth-child(1) .to`,
              { text: "Beach Road" },
              "After a refresh, the boards should show the newer departures from the service.",
              [REFRESH],
            ),
            dom(
              "#status",
              { text: "Updating..." },
              "Straight after the click, the status should say that an update is on its way.",
              [REFRESH],
              false,
            ),
            dom(
              "#refresh[disabled]",
              { exists: true },
              "While an update is on its way, the Refresh now button should be disabled.",
              [REFRESH],
              false,
            ),
            dom(
              "#refresh[disabled]",
              { exists: false },
              "Once the update has finished, the Refresh now button should work again.",
              [REFRESH],
            ),
            {
              type: "helperCalls",
              helper: "hoist/api",
              countOf: "fetch",
              exactly: 9,
              events: [REFRESH, REFRESH],
              message:
                "Two quick clicks should update the board once: the five requests of the first update and four more.",
            },
          ],
          hints: [
            "One listener on `refreshButton`, one guard at the top of `refresh`, and one line in `render`.",
            "A disabled button ignores clicks, and the `state.loading` guard also stops a timer from starting a second update. Both are part of a good [loading state](/reference/loading-state). See the Again and again step.",
            'refreshButton.addEventListener("click", () => {\n  _______();\n});\n\n// first lines of refresh():\nif (state._______) {\n  return;\n}\n\n// in render():\nrefreshButton.________ = state.loading;',
          ],
        },
        {
          id: "auto-refresh",
          text: "Write `startAuto()`, which calls `refresh` every `REFRESH_MS` with `setInterval`, keeps the id in `autoTimer` and sets `state.auto` to `true`, and `stopAuto()`, which clears it and sets `state.auto` to `false`. Call `startAuto()` at the end of `start`. The Pause updates button stops or starts the updates and renders. In `render`, show `Pause updates` or `Resume updates` on the button, and `Updates every 30 seconds.` or `Updates are paused.` in `autoLine`.",
          checks: [
            dom(
              "#status",
              { text: "Update 2 finished in 450 ms." },
              "The board should update itself every `REFRESH_MS`, so 30 seconds later the second update has run.",
              [wait(30000)],
            ),
            dom(
              "#status",
              { text: "Update 3 finished in 450 ms." },
              "The updates should keep coming: after a minute, the third update has run.",
              [wait(60000)],
            ),
            dom(
              "#auto-line",
              { text: "Updates every 30 seconds." },
              "While the board updates itself, `autoLine` should say how often, worked out from `REFRESH_MS`.",
            ),
            dom(
              "#status",
              { text: "Update 1 finished in 2000 ms." },
              "After Pause updates is clicked, the board should stop updating itself.",
              [PAUSE, wait(60000)],
            ),
            dom(
              "#auto",
              { text: "Resume updates" },
              "While updates are paused, the button should offer to resume them.",
              [PAUSE],
            ),
            dom(
              "#auto-line",
              { text: "Updates are paused." },
              "While updates are paused, `autoLine` should say so.",
              [PAUSE],
            ),
            dom(
              "#status",
              { text: "Update 2 finished in 450 ms." },
              "Clicking the button a second time should start the updates again.",
              [PAUSE, PAUSE, wait(31000)],
            ),
          ],
          hints: [
            "`startAuto` and `stopAuto` are three lines each. The button's listener picks one with `if (state.auto)`, then renders. Two lines in `render` use the conditional operator.",
            "`setInterval` returns an id, and `clearInterval(id)` stops that [interval](/reference/interval). Pass `refresh` itself, without brackets, as the [callback](/reference/callback). See the Again and again step.",
            'let autoTimer = null;\n\nfunction startAuto() {\n  autoTimer = ___________(refresh, __________);\n  state.auto = true;\n}\n\nfunction stopAuto() {\n  _____________(autoTimer);\n  autoTimer = null;\n  state.auto = _____;\n}\n\nautoButton.addEventListener("click", () => {\n  if (state.auto) {\n    ________();\n  } else {\n    _________();\n  }\n  render();\n});\n\n// in render():\nautoButton.textContent = state.auto ? "Pause updates" : "______ updates";\nautoLine.textContent = state.auto ? `Updates every ${REFRESH_MS / ____} seconds.` : "Updates are paused.";',
          ],
        },
      ],
      filesAfter: files("after/keep-it-fresh"),
    },
    {
      id: "keeping-what-you-had",
      title: "Keeping what you had",
      summary: "Find the last good item with find, and build a new object from what you keep.",
      kind: "concept",
      body: mdx("steps/12-keeping-what-you-had.mdx"),
      example: { files: files("examples/keeping-what-you-had"), mode: "console", entry: "main.js" },
    },
    {
      id: "keep-last-good",
      title: "Keep the last good times",
      summary: "When a stop fails on an update, keep its old departures and mark them as old.",
      kind: "practice",
      body: mdx("steps/13-keep-last-good.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "keep-old-departures",
          text: "In `boardFrom`, give a failed stop the departures of its board from the last update in `state.boards`, if it has one. In `render`, a board with a problem and departures gets the class `stale` and the line `Not updated: <problem> These times may be old.`",
          checks: [
            dom(
              `${board(2)} li`,
              { count: 2 },
              "When Station Road fails on a refresh, its board should keep the two departures from the update before.",
              [REFRESH],
            ),
            dom(
              board(2),
              { class: "stale" },
              "A board that keeps old departures should have the class `stale`.",
              [REFRESH],
            ),
            dom(
              `${board(2)} .problem`,
              { text: "Not updated: The service answered 503. These times may be old." },
              "A board that keeps old departures should say `Not updated: `, the problem, and that the times may be old.",
              [REFRESH],
            ),
            dom(
              `${board(4)} .problem`,
              { text: "Not available: The service answered 503." },
              "A stop that has never answered, such as Quay Steps, should still say it is not available.",
              [REFRESH],
            ),
            dom(
              `${board(3)} .problem`,
              { exists: false },
              "Hill Park answers in time on the refresh, so its board should show fresh times with no problem line.",
              [REFRESH],
            ),
          ],
          hints: [
            "In `boardFrom`, use `state.boards.find(...)` by id before you build the failed board. In `render`, split the problem line into two cases with `if (board.departures.length === 0)`.",
            "[find](/reference/array-find) returns `undefined` when nothing matches, so check for it with `===`. `boardFrom` runs before `state.boards` is replaced, so it still sees the last update. See the Keeping what you had step.",
            'const old = state.boards.____((board) => board.id === stop.__);\nconst departures = old === _________ ? [] : old.departures;\nreturn { id: stop.id, name: stop.name, __________, problem: result.reason.message };\n\n// in render():\nif (board.departures.length === 0) {\n  section.classList.add("failed");\n  problem.textContent = `Not available: ${board.problem}`;\n} else {\n  section.classList.add("_____");\n  problem.textContent = `Not updated: ${board.problem} These times may be old.`;\n}',
          ],
        },
      ],
      filesAfter: files("after/keep-last-good"),
    },
    {
      id: "what-you-learned",
      title: "What you learned",
      summary: "allSettled, race, a loading state, an interval and stale data.",
      kind: "recap",
      body: mdx("steps/14-what-you-learned.mdx"),
    },
    {
      id: "next-steps",
      title: "Next steps",
      summary: "Ideas for taking your bus board further.",
      kind: "recap",
      body: mdx("steps/15-next-steps.mdx"),
    },
  ],
  extensions: [
    "Cancel the slow request when the time limit wins, by giving fetch the signal of an AbortController and calling abort().",
    "Retry each failed stop once, one second later, before marking it as not available.",
    "Add a Next bus from anywhere line that finds the departure with the fewest minutes left across every board.",
  ],
});
