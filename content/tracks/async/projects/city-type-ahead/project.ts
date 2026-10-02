import { defineProject, files, mdx } from "@/lib/content/define";

/**
 * dom mode. index.html is given whole; main.js has a locked header (title comments, the
 * hoist/api import and the page's elements). Learners write everything below it, starting
 * from a given `state` object.
 *
 * The fixtures below answer the queries the checks type, each with its own delay; the
 * hoist/api import switches on the practice API's built-in city list, which answers every
 * other query in the live preview. `fakeClock: true`: time passes only in `wait` events, and
 * whatever is still pending when a check's events end runs to completion in time order.
 *
 * Timings the checks rely on (search after a 300 ms pause):
 * - "ca" answers after 600 ms and "cap" after 100 ms. Typing "ca", pausing 350 ms, then typing
 *   "cap" sends "ca" at 300 and "cap" at 650; "cap" arrives at 750 and "ca" at 900, so a page
 *   without a latest-wins guard ends up showing the stale "ca" results.
 * - "t", "to", "tok" typed without pauses: three requests without debouncing, one with it.
 * - The page counts requests in #sent and cancelled requests in #cancelled, because helperCalls
 *   checks only see the first run (before any scripted typing).
 */
const header = [
  { file: "index.html", fromLine: 1, toLine: 33 },
  { file: "main.js", fromLine: 1, toLine: 12 },
];

type PageEvent =
  | { type: "input"; selector: string; value: string }
  | { type: "keydown"; selector: string; key: string }
  | { type: "click"; selector: string }
  | { type: "wait"; ms: number };

/** Type `text` into the search box (each call is one `input` event). */
const type = (text: string): PageEvent => ({ type: "input", selector: "#search", value: text });
const wait = (ms: number): PageEvent => ({ type: "wait", ms });
const press = (key: string): PageEvent => ({ type: "keydown", selector: "#search", key });
const click = (selector: string): PageEvent => ({ type: "click", selector });
/** Type `text`, then wait long enough for any search to come back. */
const search = (text: string): PageEvent[] => [type(text), wait(1000)];
/** The race: "ca" goes out, then "cap" goes out before "ca" has answered. */
const RACE: PageEvent[] = [type("ca"), wait(350), type("cap"), wait(350)];

/** A dom check on `selector` after `events`. */
const dom = (
  selector: string,
  assertion: { text: string } | { count: number } | { class: string },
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

const item = (n: number) => `#results li:nth-child(${n})`;

const PROMPT = "Type the start of a city name.";

export default defineProject({
  slug: "city-type-ahead",
  track: "async",
  title: "City type-ahead",
  pitch:
    "Build a search box that suggests cities as you type. You will ask a web service for matching names on every change, then make it behave like the search boxes you use every day: wait for a pause in the typing instead of sending a request per key, ignore answers that arrive too late, cancel requests nobody needs any more with AbortController, move through the suggestions with the arrow keys, pick one with Enter or a click, highlight the part that matches, and say clearly when nothing does.",
  minutes: 180,
  access: "pro",
  concepts: [
    "fetch",
    "debounce",
    "set-timeout",
    "closures",
    "race-conditions",
    "abort-controller",
    "keyboard-events",
    "rendering-from-state",
  ],
  prerequisites: [
    "async/timers-and-callbacks",
    "async/async-await",
    "async/fetching-data",
    "async/loading-retries-cancellation",
    "functions/closures",
    "the-dom/events",
    "the-dom/bubbling-and-delegation",
    "the-dom/rendering-from-state",
    "first-steps/strings",
  ],
  mode: "dom",
  helpers: ["hoist/api"],
  fakeClock: true,
  fixtures: [
    {
      url: "/cities?q=c",
      body: ["Cairo", "Calgary", "Cape Town", "Chicago", "Copenhagen"],
      delayMs: 700,
    },
    { url: "/cities?q=ca", body: ["Cairo", "Calgary", "Cape Town"], delayMs: 600 },
    { url: "/cities?q=cap", body: ["Cape Town"], delayMs: 100 },
    { url: "/cities?q=cape t", body: ["Cape Town"], delayMs: 100 },
    { url: "/cities?q=t", body: ["Tokyo", "Toronto"], delayMs: 300 },
    { url: "/cities?q=to", body: ["Tokyo", "Toronto"], delayMs: 250 },
    { url: "/cities?q=tok", body: ["Tokyo"], delayMs: 200 },
    { url: "/cities?q=xyz", body: [], delayMs: 150 },
  ],
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      summary: "Meet the project: a search box that suggests cities as you type.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "what-you-will-learn",
      title: "What you will learn",
      summary: "Debouncing, stale answers, AbortController and keyboard control.",
      kind: "intro",
      body: mdx("steps/02-what-you-will-learn.mdx"),
    },
    {
      id: "what-you-are-building",
      title: "What you are building",
      summary: "Run the finished city finder and watch its request counter.",
      kind: "concept",
      body: mdx("steps/03-what-you-are-building.mdx"),
      example: { files: files("solution"), mode: "dom" },
    },
    {
      id: "searching-from-code",
      title: "Searching from code",
      summary: "Put what was typed into a request address, safely.",
      kind: "concept",
      body: mdx("steps/04-searching-from-code.mdx"),
      example: { files: files("examples/searching-from-code"), mode: "console" },
    },
    {
      id: "search-the-cities",
      title: "Search the cities",
      summary: "Search on every change of the box, show the results and count the requests.",
      kind: "practice",
      body: mdx("steps/05-search-the-cities.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "show-results",
          text: "Write `searchCities(query)`, which fetches `/cities?q=` followed by the encoded query and returns the list of names. Write `render()`, which shows one `<li>` per name in `state.results` inside `#results`, and `search(query)`, which awaits `searchCities`, stores the query and the names in `state`, and calls `render()`. When the search box changes, call `search` with its trimmed text.",
          checks: [
            call(
              "searchCities",
              ["cap"],
              ["Cape Town"],
              '`searchCities("cap")` should resolve with the list of names the city service sends back.',
            ),
            call(
              "searchCities",
              ["xyz"],
              [],
              "`searchCities` should resolve with an empty list when no city matches.",
            ),
            dom(
              "#results li",
              { count: 3 },
              "After typing ca, the list should show one item for each matching city.",
              search("ca"),
            ),
            dom(
              item(1),
              { text: "Cairo" },
              "Each item should show a city name, in the order the service sent them.",
              search("ca"),
            ),
          ],
          hints: [
            "`searchCities` is like a `getJSON` for one path. `search` awaits it and then updates `state`. The listener reads `searchBox.value`, trims it and passes it on.",
            "`encodeURIComponent` makes text safe to put in an address. An [async function](/reference/async-function) can [await](/reference/await) another one. See the Searching from code step and the [fetching data](/lessons/async/fetching-data) lesson.",
            'async function searchCities(query) {\n  const url = `${BASE_URL}/cities?q=${__________________(query)}`;\n  const response = await fetch(___);\n  return response.____();\n}\n\nfunction render() {\n  resultsList.innerHTML = "";\n  for (const name of state._______) {\n    const li = document.createElement("li");\n    li.textContent = ____;\n    resultsList.append(li);\n  }\n}\n\nasync function search(query) {\n  const results = await ____________(query);\n  state.query = query;\n  state.results = _______;\n  render();\n}\n\nsearchBox.addEventListener("_____", () => {\n  search(searchBox.value.____());\n});',
          ],
        },
        {
          id: "count-requests",
          text: "Count the requests: in `search`, add 1 to `state.sent` and call `render()` just before you ask the service. In `render`, show `state.sent` in `#sent`.",
          checks: [
            dom("#sent", { text: "1" }, "One search should count one request.", search("ca")),
            dom(
              "#sent",
              { text: "3" },
              "Typing c, ca and cap should count three requests, one per change of the box.",
              [type("c"), type("ca"), type("cap"), wait(1000)],
            ),
          ],
          hints: [
            "Two new lines at the top of `search`, and one in `render` that writes the number into `sentCount`.",
            "`state.sent += 1` adds one to a number in the [state](/reference/state). Rendering before the `await` shows the new count straight away, before the answer comes back. See the [rendering from state](/lessons/the-dom/rendering-from-state) lesson.",
            "// at the start of search(query):\nstate.____ += 1;\n______();\n\n// in render():\nsentCount.textContent = state.____;",
          ],
        },
      ],
      filesAfter: files("after/search-the-cities"),
    },
    {
      id: "debouncing",
      title: "Waiting for a pause",
      summary: "Debounce: let a burst of calls through as one, after things go quiet.",
      kind: "concept",
      body: mdx("steps/06-debouncing.mdx"),
      example: { files: files("examples/debouncing"), mode: "console" },
    },
    {
      id: "wait-for-a-pause",
      title: "Wait for a pause",
      summary: "Search only when typing stops for 300 ms, and not at all for an empty box.",
      kind: "practice",
      body: mdx("steps/07-wait-for-a-pause.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "debounce-search",
          text: "Write `debounce(fn, ms)`, which returns a function that takes one value and calls `fn` with it once `ms` milliseconds have passed without another call. Make `searchSoon = debounce(search, 300)` and call `searchSoon` from the input listener instead of `search`.",
          checks: [
            dom(
              "#sent",
              { text: "1" },
              "Typing t, to and tok quickly, without a pause, should send one request.",
              [type("t"), type("to"), type("tok"), wait(400)],
            ),
            dom(
              item(1),
              { text: "Tokyo" },
              "After quick typing, the results should be for the last text in the box.",
              [type("t"), type("to"), type("tok"), wait(400)],
            ),
            dom(
              "#results li",
              { count: 1 },
              "After quick typing, only the results for the last text should show.",
              [type("t"), type("to"), type("tok"), wait(400)],
            ),
            dom(
              "#sent",
              { text: "2" },
              "Typing to, pausing, then typing tok should send two requests: every pause gets its search.",
              [type("to"), wait(400), type("tok"), wait(400)],
            ),
          ],
          hints: [
            "`debounce` keeps one timer in a variable of its own and returns an arrow function. Each call clears the old timer and starts a new one.",
            "`clearTimeout` cancels a [timer](/reference/timer) that has not fired yet, and the returned function keeps using the same `timer` variable because it is a [closure](/reference/closure). See the Waiting for a pause step and the [timers and callbacks](/lessons/async/timers-and-callbacks) lesson.",
            'function debounce(fn, ms) {\n  let timer = null;\n  return (value) => {\n    ____________(timer);\n    timer = __________(() => {\n      fn(_____);\n    }, __);\n  };\n}\n\nconst searchSoon = ________(search, 300);\n\nsearchBox.addEventListener("input", () => {\n  __________(searchBox.value.trim());\n});',
          ],
        },
        {
          id: "empty-box",
          text: "Write `statusText(query, count)`, which returns `Type the start of a city name.` when `query` is empty and an empty string otherwise, and show `statusText(state.query, state.results.length)` in `#status`. In `search`, when the query is empty, send no request: clear `state.query` and `state.results`, render, and return.",
          checks: [
            call(
              "statusText",
              ["", 0],
              PROMPT,
              '`statusText("", 0)` should return the message from the task.',
            ),
            dom(
              "#status",
              { text: PROMPT },
              "When the page opens, the status line should invite people to type.",
            ),
            {
              type: "helperCalls",
              helper: "hoist/api",
              countOf: "fetch",
              exactly: 0,
              message: "Opening the page with an empty box should send no request.",
            },
            dom("#results li", { count: 0 }, "Emptying the box should empty the list.", [
              ...search("ca"),
              type(""),
              wait(400),
            ]),
            dom(
              "#status",
              { text: PROMPT },
              "Emptying the box should show the invitation to type again.",
              [...search("ca"), type(""), wait(400)],
            ),
            dom("#sent", { text: "1" }, "Emptying the box should not send a request.", [
              ...search("ca"),
              type(""),
              wait(400),
            ]),
            dom(
              "#sent",
              { text: "0" },
              "A box with only spaces in it counts as empty, so it should send no request either.",
              [type("   "), wait(400)],
            ),
          ],
          hints: [
            "Put the empty check at the very start of `search`, before the counting. `statusText` needs one `if` for now; the `count` parameter is for later.",
            "An [early return](/reference/early-return) stops `search` before it asks the service. Because `search` runs through `searchSoon`, emptying the box also replaces a search that was still waiting. See the Waiting for a pause step.",
            'function statusText(query, count) {\n  if (query === __) {\n    return "Type the start of a city name.";\n  }\n  return "";\n}\n\n// in render():\nstatusLine.textContent = statusText(state._____, state.results.______);\n\n// first lines of search(query):\nif (query === "") {\n  state.query = "";\n  state.results = __;\n  render();\n  ______;\n}',
          ],
        },
      ],
      filesAfter: files("after/wait-for-a-pause"),
    },
    {
      id: "answers-out-of-order",
      title: "Answers out of order",
      summary: "A slow answer to an old question can arrive after a quick answer to a new one.",
      kind: "concept",
      body: mdx("steps/08-answers-out-of-order.mdx"),
      example: { files: files("examples/answers-out-of-order"), mode: "console" },
    },
    {
      id: "latest-answer-wins",
      title: "The latest answer wins",
      summary: "Number every search, and ignore answers to searches that are no longer the newest.",
      kind: "practice",
      body: mdx("steps/09-latest-answer-wins.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "ignore-stale-answers",
          text: "Add `let latestSearch = 0;` below `state`. At the very start of `search`, add 1 to it and keep the new number in a `const`. After the answer arrives, show it only if that number still equals `latestSearch`.",
          checks: [
            dom(
              item(1),
              { text: "Cape Town" },
              "Typing ca, then cap before the ca answer arrives, should end with the results for cap.",
              RACE,
            ),
            dom(
              "#results li",
              { count: 1 },
              "The slow answer for ca should not replace the results for cap.",
              RACE,
            ),
            dom(
              "#sent",
              { text: "2" },
              "Both searches are still sent; only the old answer is ignored.",
              RACE,
            ),
            dom(
              "#results li",
              { count: 0 },
              "Emptying the box while a search is on its way should leave the list empty when the answer arrives.",
              [type("ca"), wait(350), type(""), wait(350)],
            ),
          ],
          hints: [
            "Number the search before the empty check, so emptying the box also counts as a newer search. Compare the numbers right after the `await`.",
            "Each call of `search` has its own `const`, while `latestSearch` is shared by all of them, so an old call can tell that a newer one has started and avoid the [race condition](/reference/race-condition). See the Answers out of order step and the [loading states, retries and cancellation](/lessons/async/loading-retries-cancellation) lesson.",
            "let latestSearch = 0;\n\nasync function search(query) {\n  latestSearch += _;\n  const searchNumber = ____________;\n  // ...the empty check and the request...\n  const results = await searchCities(query);\n  if (searchNumber !== ____________) {\n    ______;\n  }\n  // ...store the results and render\n}",
          ],
        },
      ],
      filesAfter: files("after/latest-answer-wins"),
    },
    {
      id: "abort-controller",
      title: "Cancelling a request",
      summary: "AbortController stops a request nobody needs any more.",
      kind: "concept",
      body: mdx("steps/10-abort-controller.mdx"),
      example: { files: files("examples/abort-controller"), mode: "console" },
    },
    {
      id: "cancel-stale-requests",
      title: "Cancel stale requests",
      summary: "Cancel the request on its way whenever a new search starts, and count it.",
      kind: "practice",
      body: mdx("steps/11-cancel-stale-requests.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "abort-old-requests",
          text: "Give `searchCities` a second parameter, `signal`, and pass it to `fetch`. Keep `let controller = null;` below `latestSearch`. When a search starts, abort the controller on its way, if any; before each request, make a new `AbortController` and pass its `signal`. Catch the `AbortError`: add 1 to `state.cancelled`, show it in `#cancelled`, and let any other error through.",
          checks: [
            dom(
              "#cancelled",
              { text: "1" },
              "Typing cap while the ca request is on its way should cancel the ca request.",
              RACE,
            ),
            dom(
              item(1),
              { text: "Cape Town" },
              "After cancelling, the results should still be for cap.",
              RACE,
            ),
            dom(
              "#cancelled",
              { text: "1" },
              "Emptying the box while a search is on its way should cancel it too.",
              [type("ca"), wait(350), type(""), wait(350)],
            ),
            dom(
              "#cancelled",
              { text: "0" },
              "A request that has already answered cannot be cancelled, so pausing long enough between searches should cancel nothing.",
              [...search("ca"), ...search("cap")],
            ),
            dom(
              "#status",
              { text: PROMPT },
              "A cancelled request is not a failure: emptying the box during a search should still show the invitation to type.",
              [type("ca"), wait(350), type(""), wait(350)],
            ),
          ],
          hints: [
            "Abort at the start of `search`, right after numbering it, and set `controller` back to `null`. Wrap the `await searchCities(...)` in `try...catch`, and in the `catch` check `error.name`.",
            'An [AbortController](/reference/abort-controller) makes an aborted fetch reject with an error whose `name` is `"AbortError"`. Count that one and rethrow anything else with a [throw statement](/reference/throw-statement), so real failures are not hidden. See the Cancelling a request step and the [loading states, retries and cancellation](/lessons/async/loading-retries-cancellation) lesson.',
            'if (controller !== null) {\n  controller._____();\n  controller = null;\n}\n// ...the empty check...\ncontroller = new _______________();\nstate.sent += 1;\nrender();\ntry {\n  const results = await searchCities(query, controller.______);\n  // ...keep the newest answer\n} catch (error) {\n  if (error.name !== "__________") {\n    throw error;\n  }\n  state._________ += 1;\n}\nrender();',
          ],
        },
      ],
      filesAfter: files("after/cancel-stale-requests"),
    },
    {
      id: "keys-on-a-list",
      title: "Keys on a list",
      summary: "Keep a highlighted index in state, and move it with the arrow keys.",
      kind: "concept",
      body: mdx("steps/12-keys-on-a-list.mdx"),
      example: { files: files("examples/keys-on-a-list"), mode: "dom" },
    },
    {
      id: "keyboard-and-clicks",
      title: "Keyboard and clicks",
      summary: "Move through the results with the arrow keys, and pick one with Enter or a click.",
      kind: "practice",
      body: mdx("steps/13-keyboard-and-clicks.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "arrow-keys",
          text: "Give `createResult` (or your loop) the item's index, and give the item at `state.active` the class `active`. Listen for `keydown` on the search box: ArrowDown moves the highlight one item down and ArrowUp one item up, never past the first or last item. Reset `state.active` to `-1` whenever new results arrive.",
          checks: [
            dom(
              item(1),
              { class: "active" },
              "Pressing ArrowDown once should highlight the first result.",
              [...search("ca"), press("ArrowDown")],
            ),
            dom(
              item(2),
              { class: "active" },
              "Pressing ArrowDown twice should highlight the second result.",
              [...search("ca"), press("ArrowDown"), press("ArrowDown")],
            ),
            dom(
              "#results .active",
              { count: 1 },
              "Only one result should be highlighted at a time.",
              [...search("ca"), press("ArrowDown"), press("ArrowDown")],
            ),
            dom(item(1), { class: "active" }, "ArrowUp should move the highlight back up.", [
              ...search("ca"),
              press("ArrowDown"),
              press("ArrowDown"),
              press("ArrowUp"),
            ]),
            dom(
              item(3),
              { class: "active" },
              "ArrowDown should stop at the last result instead of running off the end.",
              [...search("ca"), ...["1", "2", "3", "4", "5"].map(() => press("ArrowDown"))],
            ),
            dom(
              "#results .active",
              { count: 0 },
              "New results should start with nothing highlighted.",
              [...search("ca"), press("ArrowDown"), ...search("cap")],
            ),
          ],
          hints: [
            'Loop over the results with an index, and use `classList.toggle("active", index === state.active)`. The key listener changes `state.active` and calls `render()`.',
            '`event.key` names the key, such as `"ArrowDown"`. `Math.min` and `Math.max` keep a number inside a range, and `event.preventDefault()` stops the arrow keys moving the text cursor. See the Keys on a list step and the [event object](/reference/event-object).',
            'for (let index = 0; index < state.results.length; index++) {\n  resultsList.append(createResult(state.results[index], _____));\n}\n\n// in createResult(name, index):\nli.classList.______("active", index === state.______);\n\nfunction handleKey(event) {\n  const last = state.results.length - 1;\n  if (event.key === "_________" && last >= 0) {\n    event.preventDefault();\n    state.active = Math.___(state.active + 1, last);\n    render();\n  } else if (event.key === "_______" && last >= 0) {\n    event.preventDefault();\n    state.active = Math.___(state.active - 1, 0);\n    render();\n  }\n}\n\nsearchBox.addEventListener("_______", handleKey);',
          ],
        },
        {
          id: "pick-a-city",
          text: "Write `pick(name)`, which stores the city in `state.picked`, puts it in the search box, empties `state.query`, `state.results` and `state.active`, and renders; `render` shows `You picked <name>.` in `#picked`. Enter picks the highlighted city, and a click on a result picks that one.",
          checks: [
            dom(
              "#picked",
              { text: "You picked Calgary." },
              "Highlighting the second result and pressing Enter should pick it.",
              [...search("ca"), press("ArrowDown"), press("ArrowDown"), press("Enter")],
            ),
            dom("#results li", { count: 0 }, "Picking a city should close the list.", [
              ...search("ca"),
              press("ArrowDown"),
              press("Enter"),
            ]),
            {
              type: "dom",
              selector: "#search",
              prop: { name: "value", equals: "Calgary" },
              events: [...search("ca"), press("ArrowDown"), press("ArrowDown"), press("Enter")],
              message: "Picking a city should put its name in the search box.",
            },
            dom(
              "#picked",
              { text: "You picked Cape Town." },
              "Clicking a result should pick that city.",
              [...search("ca"), click(item(3))],
            ),
            dom("#picked", { text: "" }, "Enter with nothing highlighted should pick nothing.", [
              ...search("ca"),
              press("Enter"),
            ]),
          ],
          hints: [
            "`pick` changes the state and renders. In `handleKey`, add an `else if` for Enter when `state.active` is at least 0. For clicks, store each item's index in `li.dataset.index` and listen on `resultsList`.",
            'One listener on the list can handle clicks on every item: `event.target.closest("li")` finds the item that was clicked. That is [event delegation](/reference/event-delegation). See the [bubbling and delegation](/lessons/the-dom/bubbling-and-delegation) lesson.',
            'function pick(name) {\n  state.picked = ____;\n  state.query = "";\n  state.results = [];\n  state.active = __;\n  searchBox.value = name;\n  render();\n}\n\n// in handleKey:\n} else if (event.key === "_____" && state.active >= 0) {\n  pick(state.results[state.______]);\n}\n\nresultsList.addEventListener("click", (event) => {\n  const li = event.target.closest("__");\n  if (li === null) {\n    return;\n  }\n  pick(state.results[Number(li.dataset._____)]);\n});',
          ],
        },
      ],
      filesAfter: files("after/keyboard-and-clicks"),
    },
    {
      id: "marking-the-match",
      title: "Marking the match",
      summary: "Split a name in two and wrap the matching part in a mark element.",
      kind: "concept",
      body: mdx("steps/14-marking-the-match.mdx"),
      example: { files: files("examples/marking-the-match"), mode: "dom" },
    },
    {
      id: "highlight-and-messages",
      title: "Highlight and messages",
      summary: "Mark the typed part of each name, and say how many cities match, or that none do.",
      kind: "practice",
      body: mdx("steps/15-highlight-and-messages.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "highlight-match",
          text: "In each result, put the first `state.query.length` letters of the name in a `<mark>`, followed by the rest of the name as plain text.",
          checks: [
            dom(
              `${item(1)} mark`,
              { text: "Ca" },
              "The mark should hold the start of the name, as many letters as were typed, with the name's own capitals.",
              search("ca"),
            ),
            dom("#results mark", { count: 3 }, "Every result should have one mark.", search("ca")),
            dom(
              item(1),
              { text: "Cairo" },
              "The whole name should still read normally, with the rest of it after the mark.",
              search("ca"),
            ),
            dom(
              `${item(1)} mark`,
              { text: "Cape T" },
              "The mark should grow with the query, spaces included.",
              search("cape t"),
            ),
          ],
          hints: [
            "`name.slice(0, n)` is the start of the name and `name.slice(n)` the rest. Make a `mark` element for the start and append both parts to the `li`.",
            "`append` takes elements and text, in order. Use `state.query`, the text the results belong to, not the box, which may have changed since. See the Marking the match step and the [strings](/lessons/first-steps/strings) lesson.",
            'const mark = document.createElement("____");\nmark.textContent = name.slice(0, state.query.______);\nli.append(____, name.slice(state.query.length));',
          ],
        },
        {
          id: "result-messages",
          text: 'Finish `statusText(query, count)`: when `count` is 0 return `No cities start with "<query>".`, when it is 1 return `1 city found`, and otherwise `<count> cities found`.',
          checks: [
            call(
              "statusText",
              ["xyz", 0],
              'No cities start with "xyz".',
              '`statusText("xyz", 0)` should say that no cities start with that text, with the text in double quotes.',
            ),
            call(
              "statusText",
              ["cap", 1],
              "1 city found",
              "`statusText` should use the word city for one result.",
            ),
            call(
              "statusText",
              ["ca", 3],
              "3 cities found",
              "`statusText` should use the word cities for several results.",
            ),
            dom(
              "#status",
              { text: 'No cities start with "xyz".' },
              "Searching for something no city starts with should say so in the status line.",
              search("xyz"),
            ),
            dom(
              "#status",
              { text: "3 cities found" },
              "After a search, the status line should say how many cities were found.",
              search("ca"),
            ),
            dom(
              "#status",
              { text: PROMPT },
              "An empty box should still show the invitation to type.",
              [...search("ca"), type(""), wait(400)],
            ),
          ],
          hints: [
            "Keep the empty-query check first, then add one `if` for 0 and one for 1, and return the plural text last.",
            "A [template literal](/reference/template-literal) can hold double quotes and `${...}` together. Check the cases from the most special to the most general. See the [early return](/reference/early-return) term.",
            'function statusText(query, count) {\n  if (query === "") {\n    return "Type the start of a city name.";\n  }\n  if (count === _) {\n    return `No cities start with "${_____}".`;\n  }\n  if (count === _) {\n    return "1 city found";\n  }\n  return `${_____} cities found`;\n}',
          ],
        },
      ],
      filesAfter: files("after/highlight-and-messages"),
    },
    {
      id: "what-you-learned",
      title: "What you learned",
      summary: "Debouncing, latest-wins, AbortController, keyboard control and clear messages.",
      kind: "recap",
      body: mdx("steps/16-what-you-learned.mdx"),
    },
    {
      id: "next-steps",
      title: "Next steps",
      summary: "Ideas for taking your city finder further.",
      kind: "recap",
      body: mdx("steps/17-next-steps.mdx"),
    },
  ],
  extensions: [
    "Remember answers: keep each query's results in a Map, and show them straight away without a request when the same text is typed again.",
    "Show a Searching... message while a request is on its way, and a Try again message when the city service fails.",
    "Make the list work with screen readers: give it role listbox, give each result role option and aria-selected, and point the box at the highlighted result with aria-activedescendant.",
  ],
});
