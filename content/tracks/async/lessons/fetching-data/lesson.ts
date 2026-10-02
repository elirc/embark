import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const LIGHTHOUSE = {
  station: "lighthouse",
  name: "Lighthouse Rock",
  date: "2025-03-14",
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
  date: "2025-03-14",
  tides: [
    { time: "01:55", type: "low", heightM: 0.3 },
    { time: "08:05", type: "high", heightM: 2 },
    { time: "14:20", type: "low", heightM: 0.5 },
    { time: "20:30", type: "high", heightM: 2.6 },
  ],
};

const MENU_404 = js(
  'const response = await fetch("/menu/today");',
  "console.log(response.ok);",
  "console.log(response.status);",
  "const data = await response.json();",
  "console.log(data.error);",
);

const PRINT_TIDES_HEAD = [
  "// Fetch the tide table for this station from /tides?station=...",
  "// then print one line per tide, like: 04:10 high 3.8 m",
  'const station = "lighthouse";',
];

const printTides = (readBody: string) =>
  js(
    ...PRINT_TIDES_HEAD,
    "const response = await fetch(`/tides?station=${station}`);",
    `const table = ${readBody};`,
    "for (const tide of table.tides) {",
    "  console.log(`${tide.time} ${tide.type} ${tide.heightM} m`);",
    "}",
  );

const forecast = (...check: string[]) =>
  js(
    "// Gets the forecast for a city. It should throw an Error when the",
    "// response is not OK, with the status code in the message.",
    "async function getForecast(city) {",
    "  const response = await fetch(`/forecast?city=${city}`);",
    ...check,
    "  const forecast = await response.json();",
    "  return forecast;",
    "}",
    "",
    'const lisbon = await getForecast("Lisbon");',
    "console.log(`${lisbon.city}: ${lisbon.sky}, ${lisbon.highC}°C`);",
  );

const TIDE_PAGE = js(
  "<!doctype html>",
  '<html lang="en">',
  "  <head>",
  '    <meta charset="utf-8" />',
  "    <title>Tides</title>",
  "    <style>",
  "      body { font-family: system-ui, sans-serif; margin: 20px; }",
  "      li { margin: 4px 0; }",
  "    </style>",
  "  </head>",
  "  <body>",
  '    <h1 id="title">Loading...</h1>',
  '    <ul id="tides"></ul>',
  '    <script src="main.js"></script>',
  "  </body>",
  "</html>",
);

const tideList = (wait: string, read: string, add: string) =>
  js(
    'const title = document.querySelector("#title");',
    'const list = document.querySelector("#tides");',
    "",
    `const response = ${wait}fetch("/tides?station=lighthouse");`,
    `const table = await response.${read}();`,
    "",
    "title.textContent = table.name;",
    "for (const tide of table.tides) {",
    '  const item = document.createElement("li");',
    "  item.textContent = `${tide.time} ${tide.type}`;",
    `  list.${add}(item);`,
    "}",
  );

const averageHigh = (pick: string) =>
  js(
    "// Give back the average height of the HIGH tides at a station.",
    "async function averageHigh(station) {",
    "  const response = await fetch(`/tides?station=${station}`);",
    "  const table = await response.json();",
    "  // Keep only the high tides.",
    `  const highs = ${pick};`,
    "  const total = highs.reduce((sum, tide) => sum + tide.heightM, 0);",
    "  return total / highs.length;",
    "}",
    "",
    'console.log(await averageHigh("lighthouse"));',
  );

const TIDE_FIXTURES = [
  { url: "/tides?station=lighthouse", body: LIGHTHOUSE },
  { url: "/tides?station=pier", body: PIER },
];

export default defineLesson({
  slug: "fetching-data",
  track: "async",
  title: "Fetching data",
  summary:
    "Ask a server for data with fetch, read the status and the JSON body, turn bad statuses into errors, and show what arrives in the console or on the page.",
  minutes: 30,
  access: "pro",
  concepts: ["fetch", "http", "json", "async-functions", "error-handling", "rendering"],
  glossary: ["http-request", "endpoint", "fetch", "response-object", "http-status"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-requests-and-responses.mdx"),
      example: {
        files: {
          "main.js": js(
            'import "hoist/api"; // switches on the practice data',
            "",
            'const response = await fetch("/stations");',
            "console.log(response.ok, response.status);",
            "",
            "const stations = await response.json();",
            "for (const station of stations) {",
            "  console.log(`${station.id}: ${station.name}`);",
            "}",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "no-menu-today",
        type: "predict",
        prompt:
          'The practice API has no menu for today. It answers `/menu/today` with status 404 and the JSON `{ "error": "No menu for today" }`. Type the three lines this program prints, then run it to check.',
        mode: "console",
        fixtures: [{ url: "/menu/today", status: 404, body: { error: "No menu for today" } }],
        starter: { "main.js": MENU_404 },
        solution: { "main.js": MENU_404 },
        answer: "false\n404\nNo menu for today",
        wrongAnswer: "TypeError: Failed to fetch",
        hints: [
          "Did the server answer? If it did, `fetch` has a response to give you.",
          "`fetch` fulfils for every status the server sends; `ok` is `true` only for 200 to 299. The body is still JSON you can read. See the section on requests and responses and [HTTP status code](/reference/http-status).",
          "_____\n404\nNo menu for ______",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "print-tides",
        type: "code",
        prompt:
          "Fetch the tide table for `station` from `/tides?station=` followed by the station id. The JSON has a `tides` array; each tide has `time`, `type` and `heightM`. Print one line per tide in the form `04:10 high 3.8 m`.",
        mode: "console",
        fixtures: TIDE_FIXTURES,
        starter: { "main.js": js(...PRINT_TIDES_HEAD) },
        solution: { "main.js": printTides("await response.json()") },
        wrongExample: { "main.js": printTides("response.json()") },
        checks: [
          {
            type: "helperCalls",
            helper: "hoist/api",
            sequence: [{ fn: "fetch", args: ["GET", "/tides?station=lighthouse"] }],
            message: "Send a GET request to /tides with the station id in the query string.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "04:10 high 3.8 m\n10:22 low 0.9 m\n16:35 high 3.5 m\n22:47 low 1.1 m",
            message:
              "The console should show one line per tide: the time, the type and the height in metres.",
          },
        ],
        hints: [
          "Two awaits: one for the response, one for its JSON body. Then loop over the tides.",
          "`await fetch(url)` gives a Response; `await response.json()` gives the parsed data. Build the URL with a template literal. See the section on requests and responses and [fetch](/reference/fetch).",
          "const response = await fetch(`/tides?station=${_______}`);\nconst table = await response.____();\nfor (const tide of table.tides) {\n  console.log(`${tide.time} ${tide.____} ${tide.heightM} m`);\n}",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-checking-the-response.mdx"),
      example: {
        files: {
          "main.js": js(
            'import "hoist/api"; // switches on the practice data',
            "",
            "async function getJSON(path) {",
            "  const response = await fetch(path);",
            "  if (!response.ok) {",
            "    throw new Error(`Request failed with status ${response.status}`);",
            "  }",
            "  return response.json();",
            "}",
            "",
            "try {",
            '  const harbor = await getJSON("/tides?station=harbor");',
            '  console.log(harbor.name, "has", harbor.tides.length, "tides today");',
            '  await getJSON("/tides?station=moon");',
            '  console.log("This line never runs");',
            "} catch (error) {",
            '  console.log("Caught:", error.message);',
            "}",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "forecast-errors",
        type: "fix",
        prompt:
          "`getForecast` works for Lisbon, but for a city the API does not know it quietly returns the error body as if it were a forecast. Make it throw an `Error` whose message includes the status code when the response is not OK. Known cities must still work.",
        mode: "console",
        fixtures: [
          { url: "/forecast?city=Lisbon", body: { city: "Lisbon", sky: "sunny", highC: 24 } },
          { url: "/forecast?city=*", status: 404, body: { error: "Unknown city" } },
        ],
        starter: { "main.js": forecast() },
        solution: {
          "main.js": forecast(
            "  if (!response.ok) {",
            "    throw new Error(`Request failed with status ${response.status}`);",
            "  }",
          ),
        },
        checks: [
          {
            type: "call",
            fn: "getForecast",
            args: ["Atlantis"],
            throws: { messageIncludes: "404" },
            message:
              "For a city the API does not know, getForecast should throw an Error whose message includes the status code.",
          },
          {
            type: "call",
            fn: "getForecast",
            args: ["Lisbon"],
            expected: { city: "Lisbon", sky: "sunny", highC: 24 },
            message: "For a known city, getForecast should still give back the forecast data.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Lisbon: sunny, 24°C",
            message: "The console should still show the Lisbon forecast.",
          },
        ],
        hints: [
          "Which property of the response says whether the request worked?",
          "`fetch` does not reject for a 404. Check `response.ok` before reading the body, and `throw new Error(...)` when it is `false`. See the section on checking the response and [HTTP status code](/reference/http-status).",
          "  if (!response.__) {\n    throw new Error(`Request failed with status ${response.______}`);\n  }",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "tide-list",
        type: "blanks",
        prompt:
          "Fill in the blanks so the page fetches the Lighthouse Rock tides, shows the station name in the heading, and adds one list item per tide, such as `04:10 high`.",
        mode: "dom",
        fixtures: TIDE_FIXTURES,
        starter: {
          "index.html": TIDE_PAGE,
          "main.js": tideList("{{wait}} ", "{{read}}", "{{add}}"),
        },
        solution: { "index.html": TIDE_PAGE, "main.js": tideList("await ", "json", "append") },
        blanks: [
          { id: "wait", answer: "await" },
          { id: "read", answer: "json" },
          { id: "add", answer: "append", accept: ["appendChild"] },
        ],
        wrongExample: { "index.html": TIDE_PAGE, "main.js": tideList("", "json", "append") },
        checks: [
          {
            type: "dom",
            selector: "#title",
            text: "Lighthouse Rock",
            message: "The heading should show the station's name once the data has arrived.",
          },
          {
            type: "dom",
            selector: "#tides li",
            count: 4,
            message: "The list should have one item per tide.",
          },
          {
            type: "dom",
            selector: "#tides li",
            text: "04:10 high",
            message: "The first item should show the first tide's time and type.",
          },
        ],
        hints: [
          "The first blank waits for the response, the second reads its body, the third adds the item to the list.",
          "Without `await`, `response` is a promise, which has no `json` method. `response.json()` parses the body, and `list.append(item)` adds an element at the end. See the section on requests and responses and [Response object](/reference/response-object).",
          'const response = a____ fetch("/tides?station=lighthouse");\nconst table = await response.j___();\n...\n  list.a_____(item);',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "show-station",
        type: "order",
        prompt:
          "This program uses `getTides` from `hoist/api`. It fetches, checks `ok` and parses the JSON for you, and rejects with an error that has a `status` when the response is not OK. Put the lines in order, with the right indentation, so the program prints `Harbor Steps: 4 tides` and then `No tides for moon (status 404)`. Imports go at the top of the file.",
        mode: "console",
        lines: [
          'import { getTides } from "hoist/api";',
          "async function showStation(id) {",
          "  try {",
          "    const table = await getTides(id);",
          "    console.log(`${table.name}: ${table.tides.length} tides`);",
          "  } catch (error) {",
          "    console.log(`No tides for ${id} (status ${error.status})`);",
          "  } // end try",
          "} // end showStation",
          'await showStation("harbor");',
          'await showStation("moon");',
        ],
        accepted: [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]],
        checkIndent: true,
        wrongOrder: [0, 1, 2, 4, 3, 5, 6, 7, 8, 9, 10],
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Harbor Steps: 4 tides\nNo tides for moon (status 404)",
            message:
              "The console should show the harbor's tide count, then the message for the unknown station.",
          },
        ],
        hints: [
          "Start with the import, then the whole function, then the two calls.",
          "Inside `try`, wait for the table before you print from it. The `catch` block comes straight after the `try` block's closing bracket. See the section on checking the response and [try...catch](/reference/try-catch).",
          'import ...\nasync function showStation(id) {\n  try {\n    const table = ...\n    console.log(...)\n  } catch (error) {\n    console.log(...)\n  } // end try\n} // end showStation\nawait showStation("harbor");\nawait showStation("moon");',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "average-high",
        type: "code",
        prompt:
          "Finish `averageHigh(station)`. It fetches the station's tide table and should give back the average `heightM` of the tides whose `type` is `high`. Low tides must not count. For Lighthouse Rock the highs are 3.8 and 3.5, so the average is 3.65.",
        mode: "console",
        fixtures: TIDE_FIXTURES,
        starter: { "main.js": averageHigh("table.tides") },
        solution: {
          "main.js": averageHigh('table.tides.filter((tide) => tide.type === "high")'),
        },
        wrongExample: {
          "main.js": averageHigh('table.tides.filter((tide) => tide.type === "low")'),
        },
        checks: [
          {
            type: "call",
            fn: "averageHigh",
            args: ["lighthouse"],
            expected: 3.65,
            tolerance: 1e-9,
            message:
              "averageHigh should give back the average height of the lighthouse's high tides.",
          },
          {
            type: "call",
            fn: "averageHigh",
            args: ["pier"],
            expected: 2.3,
            tolerance: 1e-9,
            message: "averageHigh should work for any station, such as the pier.",
          },
        ],
        hints: [
          "The fetching is done. Which tides should `highs` hold?",
          "Once parsed, the data is a plain array, so array methods work. `filter` keeps the items for which the callback returns `true`. See the section on checking the response and [Response object](/reference/response-object).",
          'const highs = table.tides.______((tide) => tide.type === "____");',
        ],
      },
    },
  ],
  quiz: [
    {
      id: "fetch-returns",
      prompt: "What does `fetch(url)` give back?",
      options: [
        {
          id: "a",
          text: "A promise that fulfils with a Response object",
          explanation: "Right. Await it to get the response, then read the body from it.",
        },
        {
          id: "b",
          text: "The parsed JSON data",
          explanation: "No. The data comes from a second step, `await response.json()`.",
        },
        {
          id: "c",
          text: "The body as text, straight away",
          explanation: "No. Nothing arrives straight away; fetch always gives a promise.",
        },
        {
          id: "d",
          text: "A status code",
          explanation: "No. The status is one property of the Response, `response.status`.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "fetch-404",
      prompt: "The server answers a request with status 404. What does `await fetch(url)` do?",
      options: [
        {
          id: "a",
          text: "It gives back a response whose `ok` is `false`",
          explanation:
            "Right. The server did answer, so fetch fulfils. Check `ok` and throw yourself.",
        },
        {
          id: "b",
          text: "It throws a TypeError",
          explanation:
            "No. fetch rejects only when no answer arrives at all, such as a network failure.",
        },
        {
          id: "c",
          text: "It gives back `undefined`",
          explanation: "No. You always get a Response object when the server answers.",
        },
        {
          id: "d",
          text: "It retries until it gets 200",
          explanation: "No. fetch sends one request. Retrying is up to you.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "json-await",
      prompt: "Why does `response.json()` need its own `await`?",
      options: [
        {
          id: "a",
          text: "The body may still be arriving, so reading it returns a promise",
          explanation: "Right. The response can start before the whole body is there.",
        },
        {
          id: "b",
          text: "It does not; `response.json()` gives the data at once",
          explanation: "No. Without await you hold a promise, and `data.tides` is undefined.",
        },
        {
          id: "c",
          text: "Because JSON is slow to type",
          explanation: "No. It is about the body arriving over the network.",
        },
        {
          id: "d",
          text: "Because it sends a second request",
          explanation: "No. It reads the body of the same response; no new request is sent.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "ok-range",
      prompt: "For which status is `response.ok` true?",
      options: [
        {
          id: "a",
          text: "`201`",
          explanation:
            "Right. Every status from 200 to 299 counts as OK. 201 means something was created.",
        },
        {
          id: "b",
          text: "`404`",
          explanation: "No. 404 means the address was not found.",
        },
        {
          id: "c",
          text: "`500`",
          explanation: "No. 500 means the server ran into a problem.",
        },
        {
          id: "d",
          text: "`503`",
          explanation: "No. 503 means the server is busy or down for now.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "relative-path",
      prompt: 'In Hoist, where does `fetch("/stations")` send its request?',
      options: [
        {
          id: "a",
          text: "To the practice API at `https://api.hoist.test/stations`",
          explanation:
            "Right. Paths that start with / go to the practice API, which runs in your browser.",
        },
        {
          id: "b",
          text: "To a file called stations in your project",
          explanation: "No. fetch makes a web request; it does not read your project files.",
        },
        {
          id: "c",
          text: "To any website that has a stations page",
          explanation:
            "No. A request needs one exact address; the path is joined to the practice API's address.",
        },
        {
          id: "d",
          text: "Nowhere: paths without `https://` are not allowed",
          explanation: "No. A path is joined to a base address, here the practice API's.",
        },
      ],
      correct: ["a"],
    },
  ],
});
