import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

/** A small page: the body lines, then main.js. */
const page = (title: string, body: string[]) =>
  js(
    "<!doctype html>",
    '<html lang="en">',
    "  <head>",
    '    <meta charset="utf-8" />',
    `    <title>${title}</title>`,
    "    <style>",
    "      body { font-family: system-ui, sans-serif; margin: 20px; }",
    "      button { font: inherit; padding: 4px 10px; margin: 2px; }",
    "    </style>",
    "  </head>",
    "  <body>",
    ...body.map((line) => `    ${line}`),
    '    <script src="main.js"></script>',
    "  </body>",
    "</html>",
  );

const LIGHTHOUSE = {
  station: "lighthouse",
  name: "Lighthouse Rock",
  tides: [
    { time: "04:10", type: "high", heightM: 3.8 },
    { time: "10:22", type: "low", heightM: 0.9 },
    { time: "16:35", type: "high", heightM: 3.5 },
    { time: "22:47", type: "low", heightM: 1.1 },
  ],
};

const PIER = {
  station: "pier",
  name: "Fishing Pier",
  tides: [
    { time: "08:05", type: "high", heightM: 2 },
    { time: "14:20", type: "low", heightM: 0.5 },
    { time: "20:30", type: "high", heightM: 2.6 },
  ],
};

const LOADING_HEAD = [
  'const state = { status: "idle", tides: [], error: "" };',
  "",
  "// Shows the state in the console. Call it after every change.",
  "function render() {",
  '  if (state.status === "loading") {',
  '    console.log("Loading tides...");',
  '  } else if (state.status === "error") {',
  "    console.log(`Could not load tides (${state.error})`);",
  '  } else if (state.status === "done") {',
  "    console.log(`${state.tides.length} tides loaded`);",
  "  }",
  "}",
  "",
];

const loading = (...body: string[]) =>
  js(
    ...LOADING_HEAD,
    "async function showTides(station) {",
    ...body,
    "}",
    "",
    'await showTides("lighthouse");',
    'await showTides("mud-flats");',
  );

const LOADING_SOLUTION_TAIL = [
  "  try {",
  "    const response = await fetch(`/tides?station=${station}`);",
  "    if (!response.ok) {",
  "      throw new Error(`status ${response.status}`);",
  "    }",
  "    const table = await response.json();",
  "    state.tides = table.tides;",
  '    state.status = "done";',
  "  } catch (error) {",
  "    state.error = error.message;",
  '    state.status = "error";',
  "  } finally {",
  "    render();",
  "  }",
];

const BUS = js(
  "function wait(ms) {",
  "  return new Promise((resolve) => setTimeout(resolve, ms));",
  "}",
  "",
  "let delay = 100;",
  "for (let attempt = 1; attempt <= 4; attempt++) {",
  '  const response = await fetch("/bus-times");',
  "  if (response.ok) {",
  "    console.log(`Attempt ${attempt} worked`);",
  "    break;",
  "  }",
  "  console.log(`Attempt ${attempt} got ${response.status}, waiting ${delay} ms`);",
  "  await wait(delay);",
  "  delay = delay * 2;",
  "}",
);

const retry = (...body: string[]) =>
  js(
    "function wait(ms) {",
    "  return new Promise((resolve) => setTimeout(resolve, ms));",
    "}",
    "",
    "async function fetchWithRetry(path, attempts) {",
    ...body,
    "}",
    "",
    'const bus = await fetchWithRetry("/bus-times", 4);',
    "console.log(`Next bus at ${bus.next}`);",
  );

const retryBody = (okCheck: string[]) => [
  "  let delay = 100;",
  "  for (let attempt = 1; attempt <= attempts; attempt++) {",
  "    try {",
  "      const response = await fetch(path);",
  ...okCheck,
  "      return await response.json();",
  "    } catch (error) {",
  "      if (attempt === attempts) {",
  "        throw error;",
  "      }",
  "      await wait(delay);",
  "      delay = delay * 2;",
  "    }",
  "  }",
];

const STATION_PAGE = page("Stations", [
  '<button id="lighthouse">Lighthouse</button>',
  '<button id="pier">Pier</button>',
  '<h2 id="name">Pick a station</h2>',
  '<p id="count"></p>',
]);

const stations = (top: string[], check: string[]) =>
  js(
    'const nameEl = document.querySelector("#name");',
    'const countEl = document.querySelector("#count");',
    ...top,
    "",
    "async function showStation(station) {",
    ...check.slice(0, 2),
    '  nameEl.textContent = "Loading...";',
    "  const response = await fetch(`/tides?station=${station}`);",
    "  const table = await response.json();",
    ...check.slice(2),
    "  nameEl.textContent = table.name;",
    "  countEl.textContent = `${table.tides.length} tides`;",
    "}",
    "",
    'document.querySelector("#lighthouse").addEventListener("click", () => {',
    '  showStation("lighthouse");',
    "});",
    'document.querySelector("#pier").addEventListener("click", () => {',
    '  showStation("pier");',
    "});",
  );

const search = (abort: string, ctor: string, signal: string) =>
  js(
    "let controller = null;",
    "",
    "async function search(query) {",
    "  if (controller) {",
    `    controller.${abort}();`,
    "  }",
    `  controller = new ${ctor}();`,
    "  try {",
    `    const response = await fetch(\`/cities?q=\${query}\`, { ${signal}: controller.signal });`,
    "    const names = await response.json();",
    '    console.log(`Results for "${query}": ${names.join(", ")}`);',
    "  } catch (error) {",
    '    if (error.name === "AbortError") {',
    "      return; // a newer search replaced this one",
    "    }",
    "    throw error;",
    "  }",
    "}",
    "",
    "// Someone types three letters quickly: each search starts before the last one answers.",
    'search("ma");',
    'search("man");',
    'search("mani");',
  );

export default defineLesson({
  slug: "loading-retries-cancellation",
  track: "async",
  title: "Loading states, retries, cancellation",
  summary:
    "Show a loading state while a request is in flight, retry failed requests with growing waits, and stop stale answers from overwriting new ones with a request counter or an AbortController.",
  minutes: 30,
  access: "pro",
  concepts: ["loading-states", "retries", "backoff", "cancellation", "race-conditions", "fetch"],
  glossary: [
    "loading-state",
    "finally-block",
    "retry",
    "exponential-backoff",
    "race-condition",
    "abort-controller",
  ],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-loading-states.mdx"),
      example: {
        files: {
          "index.html": page("Stations", [
            '<button id="load">Load stations</button>',
            '<p id="message">Nothing loaded yet.</p>',
            '<ul id="list"></ul>',
          ]),
          "main.js": js(
            'import "hoist/api"; // switches on the practice data',
            "",
            'const button = document.querySelector("#load");',
            'const message = document.querySelector("#message");',
            'const list = document.querySelector("#list");',
            "const state = { loading: false, error: null, stations: [] };",
            "",
            "function render() {",
            "  button.disabled = state.loading;",
            "  if (state.loading) {",
            '    message.textContent = "Loading...";',
            "  } else if (state.error) {",
            "    message.textContent = `Could not load: ${state.error}`;",
            "  } else {",
            "    message.textContent = `${state.stations.length} stations`;",
            "  }",
            '  list.textContent = "";',
            "  for (const station of state.stations) {",
            '    const item = document.createElement("li");',
            "    item.textContent = station.name;",
            "    list.append(item);",
            "  }",
            "}",
            "",
            "async function load() {",
            "  state.loading = true;",
            "  state.error = null;",
            "  render();",
            "  try {",
            '    const response = await fetch("/stations");',
            "    if (!response.ok) {",
            "      throw new Error(`status ${response.status}`);",
            "    }",
            "    state.stations = await response.json();",
            "  } catch (error) {",
            "    state.error = error.message;",
            "  } finally {",
            "    state.loading = false;",
            "    render();",
            "  }",
            "}",
            "",
            'button.addEventListener("click", load);',
          ),
        },
        mode: "dom",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "loading-messages",
        type: "code",
        prompt:
          'Finish `showTides(station)`. First set `state.status` to `"loading"` and render. Then fetch `/tides?station=` plus the station. On success, store the table\'s `tides` and set the status to `"done"`. When the response is not OK, throw an `Error` whose message is the word `status`, a space and the status code, such as `status 503`. On any failure, store the error\'s message in `state.error` and set the status to `"error"`. Render again at the end either way. The mud flats gauge answers 503.',
        mode: "console",
        fixtures: [
          { url: "/tides?station=lighthouse", body: LIGHTHOUSE },
          { url: "/tides?station=mud-flats", status: 503, body: { error: "Gauge offline" } },
        ],
        starter: { "main.js": loading("  // your code here") },
        solution: {
          "main.js": loading(
            '  state.status = "loading";',
            "  render();",
            ...LOADING_SOLUTION_TAIL,
          ),
        },
        wrongExample: { "main.js": loading(...LOADING_SOLUTION_TAIL) },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected:
              "Loading tides...\n4 tides loaded\nLoading tides...\nCould not load tides (status 503)",
            message:
              "Each call should render the loading state first, then the result: the tide count for the lighthouse, the error for the mud flats.",
          },
          {
            type: "value",
            name: "state.status",
            expected: "error",
            message: "After the failed request, the state's status should say there was an error.",
          },
        ],
        hints: [
          "Three moments: before the request, after it worked, after it failed. Each changes `state`, and the page is rendered at the start and at the end.",
          "Set the loading status and call `render()` before the `await`. Put the request in `try`, the error handling in `catch`, and the final `render()` in `finally`, which runs in both cases. See the section on loading states and [finally block](/reference/finally-block).",
          'state.status = "_______";\nrender();\ntry {\n  const response = await fetch(`/tides?station=${station}`);\n  if (!response.ok) {\n    throw new Error(`status ${response.status}`);\n  }\n  const table = await response.json();\n  state.tides = table._____;\n  state.status = "____";\n} catch (error) {\n  state.error = error._______;\n  state.status = "_____";\n} _______ {\n  render();\n}',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "bus-retries",
        type: "predict",
        prompt:
          "The bus-times server is busy: it answers `/bus-times` with status 503 twice, then with 200. Type the lines this program prints, in order, then run it to check.",
        mode: "console",
        fakeClock: true,
        fixtures: [
          { url: "/bus-times", status: 503, body: { error: "Busy" }, times: 2 },
          { url: "/bus-times", body: { next: "10:42" } },
        ],
        starter: { "main.js": BUS },
        solution: { "main.js": BUS },
        answer:
          "Attempt 1 got 503, waiting 100 ms\nAttempt 2 got 503, waiting 200 ms\nAttempt 3 worked",
        wrongAnswer:
          "Attempt 1 got 503, waiting 100 ms\nAttempt 2 got 503, waiting 100 ms\nAttempt 3 worked",
        hints: [
          "Follow `delay` through each turn of the loop. When does the loop stop?",
          "The wait doubles after every failure, and `break` ends the loop at the first answer that is OK. See the section on retries and [exponential backoff](/reference/exponential-backoff).",
          "Attempt 1 got 503, waiting ___ ms\nAttempt 2 got 503, waiting ___ ms\nAttempt _ worked",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-retries.mdx"),
      example: {
        files: {
          "main.js": js(
            'import { simulate } from "hoist/api";',
            "",
            "simulate({ status: 503, times: 2 }); // the next two answers are 503",
            "",
            "function wait(ms) {",
            "  return new Promise((resolve) => setTimeout(resolve, ms));",
            "}",
            "",
            "let delay = 100;",
            "for (let attempt = 1; attempt <= 4; attempt++) {",
            "  try {",
            '    const response = await fetch("/stations");',
            "    if (!response.ok) {",
            "      throw new Error(`status ${response.status}`);",
            "    }",
            "    const stations = await response.json();",
            "    console.log(`Attempt ${attempt}: got ${stations.length} stations`);",
            "    break;",
            "  } catch (error) {",
            "    console.log(`Attempt ${attempt} failed (${error.message}), waiting ${delay} ms`);",
            "    await wait(delay);",
            "    delay = delay * 2;",
            "  }",
            "}",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "fetch-with-retry",
        type: "code",
        prompt:
          "Write `fetchWithRetry(path, attempts)`. It fetches `path` and gives back the parsed JSON. A network error counts as a failure, and so does a status that is not OK: throw an `Error` whose message includes the status code. After a failure, wait and try again: 100 ms before the second attempt, then double the wait each time. When the last attempt fails, throw its error. The bus-times server fails twice, then answers.",
        mode: "console",
        fakeClock: true,
        fixtures: [
          { url: "/bus-times", fail: true, times: 2 },
          { url: "/bus-times", body: { next: "10:42" } },
          { url: "/closed-line", status: 503, body: { error: "No service" } },
        ],
        starter: { "main.js": retry("  // your code here") },
        solution: {
          "main.js": retry(
            ...retryBody([
              "      if (!response.ok) {",
              "        throw new Error(`Request failed with status ${response.status}`);",
              "      }",
            ]),
          ),
        },
        wrongExample: { "main.js": retry(...retryBody([])) },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Next bus at 10:42",
            message:
              "After two network failures, a later attempt should work and the next bus time should be printed.",
          },
          {
            type: "helperCalls",
            helper: "hoist/api",
            countOf: "fetch",
            exactly: 3,
            message:
              "fetchWithRetry should try again after each failure and stop as soon as a request works.",
          },
          {
            type: "call",
            fn: "fetchWithRetry",
            args: ["/closed-line", 3],
            throws: { messageIncludes: "503" },
            message:
              "When every attempt gets a bad status, fetchWithRetry should throw an error that includes the status code.",
          },
        ],
        hints: [
          "Loop over the attempts. Inside the loop, `try` the request and `return` the data when it works; in `catch`, either give up or wait.",
          "`fetch` only rejects for network errors, so throw for `!response.ok` yourself. In `catch`, rethrow on the last attempt; otherwise `await wait(delay)` and double `delay`. See the section on retries and [retry](/reference/retry).",
          "let delay = 100;\nfor (let attempt = 1; attempt <= attempts; attempt++) {\n  try {\n    const response = await fetch(path);\n    if (!response.__) {\n      throw new Error(`Request failed with status ${response.______}`);\n    }\n    return await response.json();\n  } catch (error) {\n    if (attempt === ________) {\n      throw error;\n    }\n    await wait(_____);\n    delay = delay * _;\n  }\n}",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-stale-requests.mdx"),
      example: {
        files: {
          "main.js": js(
            'import { simulate } from "hoist/api";',
            "",
            "// Latest wins",
            "let latest = 0;",
            "async function show(station) {",
            "  latest = latest + 1;",
            "  const mine = latest;",
            "  const response = await fetch(`/tides?station=${station}`);",
            "  const table = await response.json();",
            "  if (mine !== latest) {",
            "    console.log(`Ignored the stale answer for ${table.name}`);",
            "    return;",
            "  }",
            "  console.log(`Showing ${table.name}`);",
            "}",
            "",
            "simulate({ delayMs: 600, times: 1 }); // the first request is slow",
            'show("harbor");',
            'show("north-point");',
            "",
            "// Cancelling with an AbortController",
            "const controller = new AbortController();",
            'const request = fetch("/stations", { signal: controller.signal });',
            "controller.abort();",
            "try {",
            "  await request;",
            "} catch (error) {",
            '  console.log("The stations request ended with", error.name);',
            "}",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "stale-station",
        type: "fix",
        prompt:
          "Click Lighthouse and then quickly Pier: the page ends up showing Lighthouse Rock, because its answer is slower and arrives last. Fix `showStation` so that only the station clicked last is shown. Use a request counter or an AbortController.",
        mode: "dom",
        fakeClock: true,
        fixtures: [
          { url: "/tides?station=lighthouse", body: LIGHTHOUSE, delayMs: 2000 },
          { url: "/tides?station=pier", body: PIER, delayMs: 300 },
        ],
        starter: { "index.html": STATION_PAGE, "main.js": stations([], []) },
        solution: {
          "index.html": STATION_PAGE,
          "main.js": stations(
            ["let latest = 0;"],
            [
              "  latest = latest + 1;",
              "  const mine = latest;",
              "  if (mine !== latest) {",
              "    return; // a newer click replaced this request",
              "  }",
            ],
          ),
        },
        checks: [
          {
            type: "dom",
            selector: "#name",
            text: "Fishing Pier",
            events: [
              { type: "click", selector: "#lighthouse" },
              { type: "click", selector: "#pier" },
            ],
            message:
              "After clicking Lighthouse and then Pier, the page should end up showing the station clicked last.",
          },
          {
            type: "dom",
            selector: "#count",
            text: "3 tides",
            events: [
              { type: "click", selector: "#lighthouse" },
              { type: "click", selector: "#pier" },
            ],
            message: "The tide count should belong to the station clicked last too.",
          },
          {
            type: "dom",
            selector: "#name",
            text: "Lighthouse Rock",
            events: [{ type: "click", selector: "#lighthouse" }],
            message: "A single click should still show that station once its answer arrives.",
          },
        ],
        hints: [
          "When the lighthouse answer finally arrives, how could `showStation` know that a newer click has happened since?",
          "Keep a counter outside the function. Each call adds one and remembers its own number; after the awaits, it renders only if its number is still the latest. See the section on stale requests and [race condition](/reference/race-condition).",
          "let latest = 0;\n\nasync function showStation(station) {\n  latest = latest + 1;\n  const mine = ______;\n  ...\n  const table = await response.json();\n  if (mine !== ______) {\n    return;\n  }\n  ...\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "abort-search",
        type: "blanks",
        prompt:
          'Each new search should cancel the one before it, so only the last search prints: `Results for "mani": Manila`. Fill in the blanks: cancel the old controller, create a new one, and hand its signal to `fetch`.',
        mode: "console",
        fakeClock: true,
        fixtures: [
          { url: "/cities?q=mani", body: ["Manila"], delayMs: 100 },
          { url: "/cities?q=man", body: ["Manila", "Manchester"], delayMs: 200 },
          { url: "/cities?q=ma", body: ["Madrid", "Manila", "Manchester"], delayMs: 300 },
        ],
        starter: { "main.js": search("{{abort}}", "{{ctor}}", "{{signal}}") },
        solution: { "main.js": search("abort", "AbortController", "signal") },
        blanks: [
          { id: "abort", answer: "abort" },
          { id: "ctor", answer: "AbortController" },
          { id: "signal", answer: "signal" },
        ],
        wrongExample: { "main.js": search("abort", "AbortController", "signals") },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: 'Results for "mani": Manila',
            message:
              "Only the last search should print its results; the older ones should be cancelled.",
          },
          {
            type: "helperCalls",
            helper: "hoist/api",
            countOf: "fetch",
            exactly: 3,
            message: "Each of the three searches should still send its own request.",
          },
        ],
        hints: [
          "One blank stops the old request, one makes a new controller, one is the option name `fetch` reads.",
          "`controller.abort()` cancels the fetch that received `controller.signal`, which then rejects with an `AbortError`. The option must be spelled exactly `signal`. See the section on stale requests and [AbortController](/reference/abort-controller).",
          "controller.a____();\n...\ncontroller = new A______________();\n...\nfetch(`/cities?q=${query}`, { s_____: controller.signal });",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "finally-runs",
      prompt: "When does the `finally` block of a `try...catch...finally` run?",
      options: [
        {
          id: "a",
          text: "Always: after `try` succeeds, and after `catch` handles an error",
          explanation: "Right. That makes it the place to switch the loading state off.",
        },
        {
          id: "b",
          text: "Only when there was an error",
          explanation: "No. That is what catch is for. finally runs either way.",
        },
        {
          id: "c",
          text: "Only when there was no error",
          explanation:
            "No. Code after the await inside try runs only on success; finally runs in both cases.",
        },
        {
          id: "d",
          text: "Before the try block",
          explanation: "No. It runs last.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "what-to-retry",
      prompt: "Which failure is worth retrying?",
      options: [
        {
          id: "a",
          text: "A `503` from a busy server",
          explanation: "Right. A busy server may well answer a little later.",
        },
        {
          id: "b",
          text: "A `404` for an address that does not exist",
          explanation: "No. The same request will get the same 404.",
        },
        {
          id: "c",
          text: "A `400` because the request is missing a field",
          explanation: "No. Fix the request instead; sending it again changes nothing.",
        },
        {
          id: "d",
          text: "A TypeError in your own code that reads the result",
          explanation: "No. That is a bug in your code; retrying hides it.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "backoff-waits",
      prompt: "With exponential backoff starting at 100 ms, how long is the third wait?",
      options: [
        {
          id: "a",
          text: "400 ms",
          explanation: "Right. 100, then 200, then 400: the wait doubles each time.",
        },
        {
          id: "b",
          text: "300 ms",
          explanation: "No. That adds 100 each time. Backoff multiplies.",
        },
        {
          id: "c",
          text: "100 ms",
          explanation: "No. A fixed wait is not backoff.",
        },
        {
          id: "d",
          text: "800 ms",
          explanation: "No. That is the fourth wait.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "stale-cause",
      prompt: "Why can an older request overwrite a newer one on the page?",
      options: [
        {
          id: "a",
          text: "Answers can arrive in a different order from the requests",
          explanation:
            "Right. A slow old answer can land after a fast new one. That is a race condition.",
        },
        {
          id: "b",
          text: "fetch always answers the oldest request last",
          explanation: "No. The order depends on the server and the network.",
        },
        {
          id: "c",
          text: "await runs functions in reverse order",
          explanation: "No. Each async function resumes when its own promise settles.",
        },
        {
          id: "d",
          text: "The browser sends only one request at a time",
          explanation: "No. Several requests can be in flight at once.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "abort-effect",
      prompt: "What happens to a `fetch` whose controller's `abort()` is called before it answers?",
      options: [
        {
          id: "a",
          text: "It rejects with an error named AbortError",
          explanation: "Right. Check error.name and ignore it, because you cancelled on purpose.",
        },
        {
          id: "b",
          text: "It fulfils with an empty response",
          explanation: "No. An aborted fetch never fulfils.",
        },
        {
          id: "c",
          text: "Nothing: abort only works on timers",
          explanation: "No. Pass controller.signal to fetch and abort stops that request.",
        },
        {
          id: "d",
          text: "It is sent again automatically",
          explanation: "No. Aborting stops it; nothing is resent.",
        },
      ],
      correct: ["a"],
    },
  ],
});
