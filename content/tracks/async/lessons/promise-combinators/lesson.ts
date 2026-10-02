import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const FRUIT = js(
  "async function load(name) {",
  "  const response = await fetch(`/fruit/${name}`);",
  "  const fruit = await response.json();",
  '  console.log("arrived:", fruit.name);',
  "  return fruit.name;",
  "}",
  "",
  'const names = await Promise.all([load("fig"), load("kiwi"), load("pear")]);',
  'console.log(names.join(", "));',
);

const loadNames = (...body: string[]) =>
  js(
    "async function loadStation(id) {",
    "  const response = await fetch(`/stations/${id}`);",
    "  return response.json();",
    "}",
    "",
    "// Give back the names of the stations with these ids, in the same order.",
    "// Fetch them all at the same time with Promise.all.",
    "async function loadNames(ids) {",
    ...body,
    "}",
    "",
    "const start = Date.now();",
    'const names = await loadNames(["lighthouse", "pier", "old-mill"]);',
    "const elapsed = Date.now() - start;",
    "console.log(names, `after ${elapsed} ms`);",
  );

const GET_JSON = [
  "async function getJSON(path) {",
  "  const response = await fetch(path);",
  "  if (!response.ok) {",
  "    throw new Error(`Status ${response.status}`);",
  "  }",
  "  return response.json();",
  "}",
  "",
];

const dashboard = (...body: string[]) =>
  js(
    ...GET_JSON,
    'const panels = ["/panels/news", "/panels/weather", "/panels/scores"];',
    "",
    "// Show every panel that loaded, and the path plus ': unavailable' for any that failed.",
    ...body,
  );

const quote = (combinator: string, ms: string) =>
  js(
    "function timeout(ms) {",
    "  return new Promise((resolve, reject) => {",
    "    setTimeout(() => reject(new Error(`No answer after ${ms} ms`)), ms);",
    "  });",
    "}",
    "",
    "async function showQuote(path) {",
    "  try {",
    `    const response = await Promise.${combinator}([fetch(path), timeout(${ms})]);`,
    "    const quote = await response.json();",
    "    console.log(quote.text);",
    "  } catch (error) {",
    "    console.log(`Gave up: ${error.message}`);",
    "  }",
    "}",
    "",
    'await showQuote("/quotes/today"); // answers after 200 ms',
    'await showQuote("/quotes/archive"); // answers after 5000 ms',
  );

const countResults = (...body: string[]) =>
  js(
    ...GET_JSON,
    "// Load every path at the same time and count how many worked.",
    "// Give back an object like { loaded: 3, failed: 1 }.",
    "async function countResults(paths) {",
    ...body,
    "}",
    "",
    'console.log(await countResults(["/photos/1", "/photos/2", "/photos/3", "/photos/4"]));',
  );

export default defineLesson({
  slug: "promise-combinators",
  track: "async",
  title: "Promise.all, allSettled, race",
  summary:
    "Run many requests at once with Promise.all and map, keep partial results with Promise.allSettled, put a time limit on a request with Promise.race, and take the first success with Promise.any.",
  minutes: 30,
  access: "pro",
  concepts: [
    "promise-combinators",
    "promise-all",
    "promise-all-settled",
    "promise-race",
    "timeouts",
  ],
  glossary: ["promise-all", "promise-all-settled", "promise-race", "promise-any"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-promise-all.mdx"),
      example: {
        files: {
          "main.js": js(
            'import { getTides } from "hoist/api";',
            "",
            'const ids = ["harbor", "north-point", "river-mouth"];',
            "const tables = await Promise.all(ids.map((id) => getTides(id)));",
            "for (const table of tables) {",
            '  const highs = table.tides.filter((tide) => tide.type === "high");',
            "  console.log(`${table.name}: ${highs.length} high tides`);",
            "}",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "fruit-arrivals",
        type: "predict",
        prompt:
          "The practice API answers `/fruit/fig` after 300 ms, `/fruit/kiwi` after 100 ms and `/fruit/pear` after 200 ms. Type the four lines this program prints, in order, then run it to check.",
        mode: "console",
        fakeClock: true,
        fixtures: [
          { url: "/fruit/fig", body: { name: "fig" }, delayMs: 300 },
          { url: "/fruit/kiwi", body: { name: "kiwi" }, delayMs: 100 },
          { url: "/fruit/pear", body: { name: "pear" }, delayMs: 200 },
        ],
        starter: { "main.js": FRUIT },
        solution: { "main.js": FRUIT },
        answer: "arrived: kiwi\narrived: pear\narrived: fig\nfig, kiwi, pear",
        wrongAnswer: "arrived: kiwi\narrived: pear\narrived: fig\nkiwi, pear, fig",
        hints: [
          "Two different orders are at play: when each answer arrives, and the order of the array you passed in.",
          "The `arrived:` lines print as each request finishes. `Promise.all` keeps its results in the order of the promises you gave it. See the section on Promise.all and [Promise.all](/reference/promise-all).",
          "arrived: ____\narrived: ____\narrived: ___\nfig, ____, ____",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "load-names",
        type: "code",
        prompt:
          "Finish `loadNames(ids)`. It should fetch every station with `loadStation` at the same time, using `Promise.all` and `map`, and give back an array of their `name`s in the same order as `ids`. The three stations answer after 300, 100 and 200 ms, so loading all three together should take 300 ms.",
        mode: "console",
        fakeClock: true,
        fixtures: [
          {
            url: "/stations/lighthouse",
            body: { id: "lighthouse", name: "Lighthouse Rock" },
            delayMs: 300,
          },
          { url: "/stations/pier", body: { id: "pier", name: "Fishing Pier" }, delayMs: 100 },
          {
            url: "/stations/old-mill",
            body: { id: "old-mill", name: "Old Mill Quay" },
            delayMs: 200,
          },
        ],
        starter: { "main.js": loadNames("  // your code here") },
        solution: {
          "main.js": loadNames(
            "  const stations = await Promise.all(ids.map((id) => loadStation(id)));",
            "  return stations.map((station) => station.name);",
          ),
        },
        wrongExample: {
          "main.js": loadNames(
            "  const names = [];",
            "  for (const id of ids) {",
            "    const station = await loadStation(id);",
            "    names.push(station.name);",
            "  }",
            "  return names;",
          ),
        },
        checks: [
          {
            type: "call",
            fn: "loadNames",
            args: [["pier", "lighthouse"]],
            expected: ["Fishing Pier", "Lighthouse Rock"],
            message:
              "loadNames should give back the stations' names in the same order as the ids it was given.",
          },
          {
            type: "value",
            name: "elapsed",
            expected: 300,
            message:
              "Loading the three stations should take as long as the slowest one, because all the requests run at the same time.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "methodCall", name: "all", object: "Promise" },
            within: "loadNames",
            message: "Use Promise.all inside loadNames to wait for all the stations at once.",
          },
        ],
        hints: [
          "Turn the ids into an array of promises first, then wait for the whole array.",
          "`ids.map((id) => loadStation(id))` starts every request and gives an array of promises; `await Promise.all(array)` gives their values in order. Then `map` the stations to their names. See the section on Promise.all and [Promise.all](/reference/promise-all).",
          "const stations = await Promise.___(ids.map((id) => ___________(id)));\nreturn stations.map((station) => station.____);",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-allsettled-race-any.mdx"),
      example: {
        files: {
          "main.js": js(
            'import { getTides, simulate } from "hoist/api";',
            "",
            "// allSettled: one report per request, in order",
            'const ids = ["harbor", "moon", "north-point"];',
            "const results = await Promise.allSettled(ids.map((id) => getTides(id)));",
            "results.forEach((result, i) => {",
            '  if (result.status === "fulfilled") {',
            "    console.log(`${ids[i]}: ${result.value.name}`);",
            "  } else {",
            "    console.log(`${ids[i]}: failed with status ${result.reason.status}`);",
            "  }",
            "});",
            "",
            "// race: a time limit",
            "function timeout(ms) {",
            "  return new Promise((resolve, reject) => {",
            "    setTimeout(() => reject(new Error(`No answer after ${ms} ms`)), ms);",
            "  });",
            "}",
            "simulate({ delayMs: 900, times: 1 }); // make the next answer slow",
            "try {",
            '  await Promise.race([getTides("harbor"), timeout(300)]);',
            "} catch (error) {",
            '  console.log("race:", error.message);',
            "}",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "combinator-facts",
        type: "choice",
        prompt: "Choose every statement that is true. More than one is.",
        question: {
          id: "combinator-facts",
          prompt: "Which statements about the promise combinators are true?",
          multi: true,
          options: [
            {
              id: "a",
              text: "`Promise.all` gives its values in the order of the promises you passed, whatever order they finish in.",
              explanation:
                "True. The results line up with the input array, not with arrival times.",
            },
            {
              id: "b",
              text: "`Promise.allSettled` rejects as soon as one of its promises rejects.",
              explanation:
                'False. allSettled never rejects; a failure becomes a report with status "rejected".',
            },
            {
              id: "c",
              text: "`Promise.race` settles with the first promise to settle, whether it fulfilled or rejected.",
              explanation:
                "True. That is why a rejecting timer can win the race and act as a time limit.",
            },
            {
              id: "d",
              text: "`Promise.all` waits for every promise to finish before it reports a failure.",
              explanation:
                "False. It rejects as soon as one promise rejects; the others keep running but their values are lost.",
            },
            {
              id: "e",
              text: "`Promise.any` skips rejections and fulfils with the first promise that fulfils.",
              explanation:
                "True. It only rejects, with an AggregateError, when every promise has rejected.",
            },
          ],
          correct: ["a", "c", "e"],
        },
        hints: [
          "Go through the combinators one by one: which ever reject early, and which never reject?",
          "`all` fails fast, `allSettled` never fails, `race` copies the first to settle, `any` waits for the first success. See the section on allSettled, race and any and [Promise.allSettled](/reference/promise-all-settled).",
          "Three statements are true: the ones about all's order, race and any.",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "dashboard-panels",
        type: "fix",
        prompt:
          "The weather panel's server is down, and because of it the whole dashboard fails. Change the program so that every panel that loads is shown as `Title: text`, and a panel that fails is shown as its path followed by `: unavailable`, in the order of `panels`.",
        mode: "console",
        fixtures: [
          { url: "/panels/news", body: { title: "News", text: "Library opens late" } },
          { url: "/panels/weather", status: 500, body: { error: "Sensor offline" } },
          { url: "/panels/scores", body: { title: "Scores", text: "Harbor 3, Pier 1" } },
        ],
        starter: {
          "main.js": dashboard(
            "try {",
            "  const results = await Promise.all(panels.map((path) => getJSON(path)));",
            "  for (const panel of results) {",
            "    console.log(`${panel.title}: ${panel.text}`);",
            "  }",
            "} catch (error) {",
            '  console.log("Dashboard failed:", error.message);',
            "}",
          ),
        },
        solution: {
          "main.js": dashboard(
            "const results = await Promise.allSettled(panels.map((path) => getJSON(path)));",
            "results.forEach((result, i) => {",
            '  if (result.status === "fulfilled") {',
            "    console.log(`${result.value.title}: ${result.value.text}`);",
            "  } else {",
            "    console.log(`${panels[i]}: unavailable`);",
            "  }",
            "});",
          ),
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected:
              "News: Library opens late\n/panels/weather: unavailable\nScores: Harbor 3, Pier 1",
            message:
              "The console should show one line per panel, in order: the two that loaded and the unavailable one between them.",
          },
        ],
        hints: [
          "`Promise.all` gives up at the first failure. Which combinator reports on every promise instead?",
          '`Promise.allSettled` gives one report per promise: `status` is `"fulfilled"` with a `value`, or `"rejected"` with a `reason`. The report at index `i` belongs to `panels[i]`. See the section on allSettled and [Promise.allSettled](/reference/promise-all-settled).',
          'const results = await Promise.__________(panels.map((path) => getJSON(path)));\nresults.forEach((result, i) => {\n  if (result.status === "_________") {\n    console.log(`${result.value.title}: ${result.value.text}`);\n  } else {\n    console.log(`${panels[i]}: unavailable`);\n  }\n});',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "quote-time-limit",
        type: "blanks",
        prompt:
          "The quote archive is very slow today. Fill in the blanks so that `showQuote` waits at most 1000 ms: today's quote, which answers in 200 ms, is printed, and the archive gives up with `Gave up: No answer after 1000 ms`.",
        mode: "console",
        fakeClock: true,
        fixtures: [
          { url: "/quotes/today", body: { text: "Fresh bread every morning" }, delayMs: 200 },
          { url: "/quotes/archive", body: { text: "Old news" }, delayMs: 5000 },
        ],
        starter: { "main.js": quote("{{combinator}}", "{{ms}}") },
        solution: { "main.js": quote("race", "1000") },
        blanks: [
          { id: "combinator", answer: "race" },
          { id: "ms", answer: "1000" },
        ],
        wrongExample: { "main.js": quote("all", "1000") },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Fresh bread every morning\nGave up: No answer after 1000 ms",
            message:
              "The console should show today's quote, then the give-up message for the slow archive.",
          },
        ],
        hints: [
          "You want whichever comes first: the answer, or the timer's rejection.",
          "`Promise.race` copies the outcome of the first promise to settle. `Promise.all` would wait for the timer even when the answer is quick, and the timer always rejects. See the section on race and [Promise.race](/reference/promise-race).",
          "const response = await Promise.____([fetch(path), timeout(____)]);",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "count-results",
        type: "code",
        prompt:
          "Finish `countResults(paths)`. Load every path at the same time with `getJSON` and `Promise.allSettled`, and give back an object with two counts: `loaded` (requests that worked) and `failed` (requests that did not). For the four photos, two work, one hits a network failure and one gets status 500, so the answer is `{ loaded: 2, failed: 2 }`.",
        mode: "console",
        fixtures: [
          { url: "/photos/1", body: { id: 1, title: "Pier at dawn" } },
          { url: "/photos/2", fail: true },
          { url: "/photos/3", status: 500, body: { error: "Disk full" } },
          { url: "/photos/4", body: { id: 4, title: "Gulls" } },
        ],
        starter: { "main.js": countResults("  // your code here") },
        solution: {
          "main.js": countResults(
            "  const results = await Promise.allSettled(paths.map((path) => getJSON(path)));",
            '  const loaded = results.filter((result) => result.status === "fulfilled").length;',
            "  return { loaded: loaded, failed: results.length - loaded };",
          ),
        },
        wrongExample: {
          "main.js": countResults(
            "  const results = await Promise.all(paths.map((path) => getJSON(path)));",
            "  return { loaded: results.length, failed: 0 };",
          ),
        },
        checks: [
          {
            type: "call",
            fn: "countResults",
            args: [["/photos/1", "/photos/2", "/photos/3", "/photos/4"]],
            expected: { loaded: 2, failed: 2 },
            message:
              "countResults should count both kinds of failure, a network error and a bad status, without rejecting.",
          },
          {
            type: "call",
            fn: "countResults",
            args: [["/photos/1", "/photos/4"]],
            expected: { loaded: 2, failed: 0 },
            message: "When every request works, failed should be 0.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "methodCall", name: "allSettled", object: "Promise" },
            within: "countResults",
            message:
              "Use Promise.allSettled inside countResults so that one failure does not stop the count.",
          },
        ],
        hints: [
          "Get one report per request, then count the reports whose status says they worked.",
          '`await Promise.allSettled(promises)` never rejects. Each report has `status` `"fulfilled"` or `"rejected"`; `filter` and `.length` count them. See the section on allSettled and [Promise.allSettled](/reference/promise-all-settled).',
          'const results = await Promise.allSettled(paths.___((path) => getJSON(path)));\nconst loaded = results.filter((result) => result.status === "_________").length;\nreturn { loaded: loaded, failed: results.______ - loaded };',
        ],
      },
    },
  ],
  quiz: [
    {
      id: "all-order",
      prompt:
        "`Promise.all([a, b, c])`: `c` fulfils first, then `a`, then `b`. In what order are the values in the result?",
      options: [
        {
          id: "a",
          text: "a, b, c",
          explanation: "Right. The results follow the order of the array you passed in.",
        },
        {
          id: "b",
          text: "c, a, b",
          explanation:
            "No. That is the arrival order; Promise.all puts each value back in its slot.",
        },
        {
          id: "c",
          text: "It changes from run to run",
          explanation: "No. The order is always the input order, which is why it is safe to use.",
        },
        {
          id: "d",
          text: "Only c, because it was first",
          explanation: "No. That is closer to Promise.race. Promise.all waits for all of them.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "all-rejects",
      prompt: "One of five promises given to `Promise.all` rejects. What happens?",
      options: [
        {
          id: "a",
          text: "The combined promise rejects with that error at once",
          explanation: "Right. Promise.all fails fast; the values that did arrive are lost.",
        },
        {
          id: "b",
          text: "It fulfils with the four values that worked",
          explanation: "No. For partial results, use Promise.allSettled.",
        },
        {
          id: "c",
          text: "It fulfils with undefined in the failed slot",
          explanation: "No. A rejection is never turned into undefined.",
        },
        {
          id: "d",
          text: "It retries the failed promise",
          explanation: "No. Promises never retry. A promise settles once.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "settled-shape",
      prompt: "What does `Promise.allSettled` put in the result for a promise that rejected?",
      options: [
        {
          id: "a",
          text: '`{ status: "rejected", reason: error }`',
          explanation: 'Right. Fulfilled ones look like { status: "fulfilled", value }.',
        },
        {
          id: "b",
          text: "`null`",
          explanation: "No. You get a report object, so you can see why it failed.",
        },
        {
          id: "c",
          text: "The error object on its own",
          explanation: "No. The error is inside the report, in reason.",
        },
        {
          id: "d",
          text: "Nothing: failed promises are left out",
          explanation: "No. There is always one report per promise, in order.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "race-loser",
      prompt:
        "You race a request against a 1-second timeout and the timeout wins. What happens to the request?",
      options: [
        {
          id: "a",
          text: "It keeps going, but its answer is ignored",
          explanation:
            "Right. race only decides which outcome you see. To really stop a request, cancel it (next lesson).",
        },
        {
          id: "b",
          text: "It is cancelled automatically",
          explanation: "No. Promise.race cannot stop the work behind a promise.",
        },
        {
          id: "c",
          text: "It is sent again",
          explanation: "No. Nothing is resent unless your code does it.",
        },
        {
          id: "d",
          text: "Its answer replaces the timeout error later",
          explanation: "No. The race promise has already settled, and a promise settles only once.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "any-all-fail",
      prompt: "Every promise given to `Promise.any` rejects. What does it do?",
      options: [
        {
          id: "a",
          text: "It rejects with an AggregateError holding all the errors",
          explanation: "Right. Promise.any only gives up when there is no success at all.",
        },
        {
          id: "b",
          text: "It fulfils with undefined",
          explanation: "No. With no success there is no value to give.",
        },
        {
          id: "c",
          text: "It rejects with the first error only",
          explanation: "No. That is what Promise.all or Promise.race would show.",
        },
        {
          id: "d",
          text: "It waits forever",
          explanation: "No. Once every promise has rejected, it settles.",
        },
      ],
      correct: ["a"],
    },
  ],
});
