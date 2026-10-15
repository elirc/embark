import { defineProject, files, mdx } from "@/lib/content/define";

/**
 * Eight learner files. index.html and services.js are given whole and locked; every module
 * keeps its title comment locked (main.js: lines 1 and 2; timetable.js: the title and its
 * import). `call` checks reach module exports with `file`, so index.html needs no extra script.
 *
 * Determinism. `fakeClock: true`: the board's clock is `now` (minutes after midnight, starting
 * at 09:00) and, from the live-board step, a `setInterval` adds one minute every second. Under
 * the fake clock a settling run never fires intervals, so the board only moves inside `wait`
 * events (1000 ms = one board minute). The preview runs on the real clock, so the learner sees
 * it tick. Board at 09:00 with every service merged (ties: the service listed first):
 *   09:00 R1, 09:10 R4, 09:20 R3, 09:25 R2, 09:40 R1, 09:45 R3, 10:10 R3, 10:20 R1, 10:25 R2,
 *   10:35 R3, 10:40 R4, 11:00 R1, 11:00 R3, 11:25 R2, 11:25 R3
 * R1 alone: 22 departures, 07:00 to 21:00; from 09:00: 09:00, 09:40, ... 11:40 (5), 15:00 (10).
 * Castle Hill (R2): 09:25 ... 13:25. Lake Shore (R4, no platform): six departures, 09:10 to 16:40.
 */
const scaffold = [
  { file: "index.html", fromLine: 1, toLine: 47 },
  { file: "services.js", fromLine: 1, toLine: 17 },
  { file: "main.js", fromLine: 1, toLine: 2 },
  { file: "times.js", fromLine: 1, toLine: 1 },
  { file: "sequences.js", fromLine: 1, toLine: 1 },
  { file: "timetable.js", fromLine: 1, toLine: 2 },
  { file: "html.js", fromLine: 1, toLine: 1 },
  { file: "board.js", fromLine: 1, toLine: 1 },
];

type PageEvent =
  | { type: "click"; selector: string }
  | { type: "change"; selector: string; value: string }
  | { type: "wait"; ms: number };

const MORE: PageEvent = { type: "click", selector: "#more" };
const destination = (value: string): PageEvent => ({
  type: "change",
  selector: "#destination",
  value,
});
const wait = (ms: number): PageEvent => ({ type: "wait", ms });

/** The cell `cell` (time, line, to, note, platform, due) of row `n` on the board. */
const cellOf = (n: number, cell: string) => `#board tr:nth-child(${n}) .${cell}`;

/** A dom check on the text of `selector`, optionally after `events`. */
const text = (selector: string, expected: string, message: string, events?: PageEvent[]) => ({
  type: "dom" as const,
  selector,
  text: expected,
  ...(events ? { events } : {}),
  message,
});

/** A dom check on how many rows the board shows, optionally after `events`. */
const rows = (n: number, message: string, events?: PageEvent[]) => ({
  type: "dom" as const,
  selector: "#board tr",
  count: n,
  ...(events ? { events } : {}),
  message,
});

/** Call an export of a learner module. */
const call = (file: string, fn: string, args: unknown[], expected: unknown, message: string) => ({
  type: "call" as const,
  fn,
  args,
  expected,
  file,
  message,
});

/** `file` contains the keyword `name` (optionally inside the function `within`). */
const hasKeyword = (file: string, name: string, message: string, within?: string) => ({
  type: "structure" as const,
  rule: "contains" as const,
  construct: { is: "keyword" as const, name },
  file,
  ...(within ? { within } : {}),
  message,
});

const TEST_SERVICE = { line: "X9", to: "Test Town", first: "10:00", last: "10:30", every: 15 };
const testDeparture = (time: number, extra: Record<string, string> = {}) => ({
  time,
  line: "X9",
  to: "Test Town",
  platform: "TBA",
  note: "",
  ...extra,
});

export default defineProject({
  slug: "departure-board",
  track: "modern-javascript",
  title: "Departure board",
  pitch:
    "Build the departures board of a small railway station from seven modules. Four services run all day, each from a first train to a last one at a fixed interval, and the board shows the next trains to leave. You will write a generator that produces every departure of a service, small lazy tools that take only what the board needs, and a Timetable class that plugs into for...of through Symbol.iterator and merges all four services into one stream in time order. A tag function keeps the railway's notes from turning into page code, Intl writes clock times and \"in 5 minutes\", and finally the board's clock starts to run, one minute every second.",
  minutes: 180,
  access: "pro",
  concepts: [
    "generators",
    "iterators",
    "symbols",
    "lazy-evaluation",
    "tagged-templates",
    "intl",
    "nullish-coalescing",
    "modules",
  ],
  prerequisites: [
    "modern-javascript/import-and-export",
    "modern-javascript/optional-chaining-and-nullish",
    "modern-javascript/iterators-and-generators",
    "modern-javascript/symbols-and-protocols",
    "modern-javascript/dates-numbers-intl",
    "modern-javascript/tagged-templates",
    "modern-javascript/structuring-programs",
    "objects-and-classes/classes",
    "the-dom/events",
    "the-dom/timers-and-animation",
    "the-dom/rendering-from-state",
  ],
  mode: "dom",
  entry: "index.html",
  helpers: [],
  fakeClock: true,
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      summary: "Meet the project: a station board built from modules.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "what-you-will-learn",
      title: "What you will learn",
      summary: "Generators, iterables, Symbol.iterator, tag functions and Intl.",
      kind: "intro",
      body: mdx("steps/02-what-you-will-learn.mdx"),
    },
    {
      id: "what-you-are-building",
      title: "What you are building",
      summary: "Run the finished board and watch the trains leave.",
      kind: "concept",
      body: mdx("steps/03-what-you-are-building.mdx"),
      example: { files: files("solution"), mode: "dom", entry: "index.html" },
    },
    {
      id: "clock-times",
      title: "Times as numbers",
      summary: "Keep times as minutes after midnight, and show them with Intl.DateTimeFormat.",
      kind: "concept",
      body: mdx("steps/04-clock-times.mdx"),
      example: { files: files("examples/clock-times"), mode: "console", entry: "main.js" },
    },
    {
      id: "the-clock",
      title: "The clock",
      summary: "Write formatClock so the board's clock reads 09:00.",
      kind: "practice",
      body: mdx("steps/05-the-clock.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "format-clock",
          text: 'In `times.js`, make `formatClock(minutes)` return the time on a 24-hour clock, such as `"09:05"` for 545. Use an `Intl.DateTimeFormat` for `"en-GB"` with `hour: "2-digit"`, `minute: "2-digit"` and `timeZone: "UTC"`, created once above the function, and format `new Date(minutes * 60_000)` with it.',
          checks: [
            call("times.js", "formatClock", [545], "09:05", '`formatClock(545)` should give `"09:05"`.'),
            call(
              "times.js",
              "formatClock",
              [0],
              "00:00",
              '`formatClock(0)` should give `"00:00"`: midnight, in every time zone.',
            ),
            call(
              "times.js",
              "formatClock",
              [1439],
              "23:59",
              '`formatClock(1439)` should give `"23:59"`, the last minute of the day.',
            ),
            text("#clock", "09:00", "The board's clock should show 09:00 when the page opens."),
          ],
          hints: [
            "Make the formatter at the top level of `times.js` with `new Intl.DateTimeFormat(...)`, then call its `format` method inside `formatClock`.",
            "`new Date(ms)` is a moment that many milliseconds after midnight UTC on 1 January 1970, and a minute is 60,000 milliseconds. With `timeZone: \"UTC\"`, the formatter shows exactly that clock time on every computer. See [Dates, numbers and Intl](/lessons/modern-javascript/dates-numbers-intl).",
            'const clockFormat = new Intl.______________("en-GB", {\n  hour: "2-digit",\n  minute: "______",\n  timeZone: "___",\n});\n\nexport function formatClock(minutes) {\n  return clockFormat.______(new Date(minutes * ______));\n}',
          ],
        },
      ],
      filesAfter: files("after/the-clock"),
    },
    {
      id: "generators",
      title: "Generators",
      summary: "A function* hands out values one at a time with yield, and pauses in between.",
      kind: "concept",
      body: mdx("steps/06-generators.mdx"),
      example: { files: files("examples/generators"), mode: "console", entry: "main.js" },
    },
    {
      id: "every-departure",
      title: "Every departure",
      summary: "Write the generator that yields each train of a service.",
      kind: "practice",
      body: mdx("steps/07-every-departure.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "departures-generator",
          text: 'In `times.js`, fill in the generator `departures(service)`. It yields one object per train, `{ time, line, to, platform, note }`, starting at the service\'s `first` time and adding `every` minutes each time, up to and including `last`. A service with no `platform` gets `"TBA"`, and one with no `note` gets `""`.',
          checks: [
            hasKeyword(
              "times.js",
              "yield",
              "`departures` should hand out each train with `yield`.",
              "departures",
            ),
            call(
              "times.js",
              "listDepartures",
              [TEST_SERVICE],
              [testDeparture(600), testDeparture(615), testDeparture(630)],
              "A service from 10:00 to 10:30 every 15 minutes should give three trains, the last one at 10:30, with platform `TBA` and an empty note.",
            ),
            call(
              "times.js",
              "listDepartures",
              [{ ...TEST_SERVICE, last: "10:20", platform: "4", note: "Bikes welcome" }],
              [
                testDeparture(600, { platform: "4", note: "Bikes welcome" }),
                testDeparture(615, { platform: "4", note: "Bikes welcome" }),
              ],
              "A train should keep its service's platform and note, and no train should leave after `last`.",
            ),
            rows(22, "The board should list all 22 trains of the first service, R1."),
            text(cellOf(1, "time"), "07:00", "The first row should be R1's first train, at 07:00."),
            text(
              "#board tr:last-child .time",
              "21:00",
              "The last row should be R1's last train, at 21:00.",
            ),
          ],
          hints: [
            "Use a `for` loop whose counter is the time: start at `toMinutes(service.first)`, keep going while it is not past `toMinutes(service.last)`, and add `service.every` each time. Yield an object inside the loop.",
            "`yield value` hands one value to whoever is looping and pauses the [generator](/reference/generator) until the next one is asked for. `??` gives its right side only when the left is `null` or `undefined`. See the Generators step and the [nullish coalescing](/reference/nullish-coalescing) entry.",
            'export function* departures(service) {\n  const last = toMinutes(service.____);\n  for (let time = toMinutes(service.first); time __ last; time += service._____) {\n    _____ {\n      time,\n      line: service.line,\n      to: service.to,\n      platform: service.platform __ "TBA",\n      note: service.note ?? "",\n    };\n  }\n}',
          ],
        },
      ],
      filesAfter: files("after/every-departure"),
    },
    {
      id: "lazy-sequences",
      title: "Lazy sequences",
      summary: "Filter with a generator, and take only as many items as you need.",
      kind: "concept",
      body: mdx("steps/08-lazy-sequences.mdx"),
      example: { files: files("examples/lazy-sequences"), mode: "console", entry: "main.js" },
    },
    {
      id: "next-five",
      title: "The next five",
      summary: "Show only the next five trains, and five more on request.",
      kind: "practice",
      body: mdx("steps/09-next-five.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "take-and-start",
          text: "In `sequences.js`, export a generator `startingAt(time, departures)` that yields only the departures whose `time` is `time` or later, and a function `take(count, items)` that returns the first `count` items of any iterable as an array, and stops looping once it has them. In `main.js`, import both and make `shownDepartures()` return `take(count, startingAt(now, departures(SERVICES[0])))`, with `let count = 5;` below `now`.",
          checks: [
            call(
              "sequences.js",
              "take",
              [2, [10, 20, 30]],
              [10, 20],
              "`take(2, [10, 20, 30])` should give the first two items, `[10, 20]`.",
            ),
            call(
              "sequences.js",
              "take",
              [5, ["a", "b"]],
              ["a", "b"],
              "`take` should give every item when there are fewer than `count`.",
            ),
            call("sequences.js", "take", [0, [1, 2]], [], "`take(0, ...)` should give an empty array."),
            hasKeyword(
              "sequences.js",
              "yield",
              "`startingAt` should be a generator that hands out each departure with `yield`.",
              "startingAt",
            ),
            rows(5, "The board should show five trains."),
            text(cellOf(1, "time"), "09:00", "The first row should be the 09:00 train: the board's time is 09:00."),
            text(cellOf(5, "time"), "11:40", "The fifth row should be R1's fifth train from 09:00, at 11:40."),
          ],
          hints: [
            "`startingAt` loops over `departures` with `for...of` and yields only the ones that are not too early. `take` pushes items into an array and leaves the loop with `break` as soon as the array is long enough.",
            "Leaving a `for...of` loop early with `break` also stops the generator it was reading, so nothing after the last needed item is ever made: that is [lazy evaluation](/reference/lazy-evaluation). Handle `count` of 0 before the loop. See the Lazy sequences step.",
            'export function* startingAt(time, departures) {\n  for (const departure of departures) {\n    if (departure.time __ time) {\n      _____ departure;\n    }\n  }\n}\n\nexport function take(count, items) {\n  const taken = [];\n  if (count <= 0) {\n    return taken;\n  }\n  for (const item of items) {\n    taken.push(item);\n    if (taken.length === _____) {\n      _____;\n    }\n  }\n  return taken;\n}',
          ],
        },
        {
          id: "show-more",
          text: "In `main.js`, when `moreButton` is clicked, add 5 to `count` and draw the board again.",
          checks: [
            rows(10, "One click on Show more should show ten trains.", [MORE]),
            text(
              cellOf(10, "time"),
              "15:00",
              "After one click, the tenth row should be R1's tenth train from 09:00, at 15:00.",
              [MORE],
            ),
            rows(15, "Two clicks on Show more should show fifteen trains.", [MORE, MORE]),
          ],
          hints: [
            "Add a click listener to `moreButton`. Change `count`, then call `draw()`.",
            "`draw()` asks `shownDepartures()` again, which takes `count` items, so changing `count` is all it takes. This is rendering from state: change the data, then draw. See [Rendering from state](/lessons/the-dom/rendering-from-state).",
            'moreButton.addEventListener("_____", () => {\n  count __ 5;\n  ______();\n});',
          ],
        },
      ],
      filesAfter: files("after/next-five"),
    },
    {
      id: "iterators-by-hand",
      title: "Iterators by hand",
      summary: "Symbol.iterator makes any object iterable, and next() steps through by hand.",
      kind: "concept",
      body: mdx("steps/10-iterators-by-hand.mdx"),
      example: { files: files("examples/iterators-by-hand"), mode: "console", entry: "main.js" },
    },
    {
      id: "all-services",
      title: "All four services",
      summary: "Merge every service into one iterable Timetable, and filter by destination.",
      kind: "practice",
      body: mdx("steps/11-all-services.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "timetable-class",
          text: "In `timetable.js`, export a class `Timetable`. Its constructor keeps the services it is given. Its `*[Symbol.iterator]()` method yields every departure of every service, earliest first, by keeping one `departures` iterator per service and each time yielding the earliest front item. When two trains leave in the same minute, the service listed first comes first. In `main.js`, create `const timetable = new Timetable(SERVICES);` and use it in place of `departures(SERVICES[0])`.",
          checks: [
            {
              type: "structure",
              rule: "contains",
              construct: { is: "declaration", name: "Timetable", kind: "class" },
              file: "timetable.js",
              message: "`timetable.js` should declare a class called `Timetable`.",
            },
            rows(5, "The board should still show five trains."),
            text(cellOf(2, "line"), "R4", "The second row should be R4, which leaves at 09:10."),
            text(cellOf(3, "line"), "R3", "The third row should be R3, at 09:20."),
            text(cellOf(4, "time"), "09:25", "The fourth row should be R2's train at 09:25."),
            text(
              cellOf(12, "line"),
              "R1",
              "R1 and R3 both leave at 11:00, and R1 is listed first, so it should come first (row 12 after two clicks on Show more).",
              [MORE, MORE],
            ),
            text(
              cellOf(15, "line"),
              "R3",
              "Row 15, after two clicks on Show more, should be R3 at 11:25, just after R2 in the same minute.",
              [MORE, MORE],
            ),
          ],
          hints: [
            "Make an array of iterators, one `departures(service)` per service, and an array of their front items with `next()`. Loop while any front item is not `done`: find the earliest one, yield its `value`, and replace it with that iterator's next item.",
            "A method named `*[Symbol.iterator]()` makes a class work with `for...of`, spread and anything else that takes an [iterable](/reference/iterable). Each `next()` gives `{ value, done }`. Use `<`, not `<=`, so a tie keeps the earlier service. See the Iterators by hand step.",
            'export class Timetable {\n  constructor(services) {\n    this.services = services;\n  }\n\n  *[Symbol.________]() {\n    const iterators = this.services.map((service) => departures(service));\n    const heads = iterators.map((iterator) => iterator.____());\n    while (heads.some((head) => !head.____)) {\n      let earliest = -1;\n      for (let i = 0; i < heads.length; i++) {\n        if (heads[i].done) continue;\n        if (earliest === -1 || heads[i].value.time _ heads[earliest].value.time) {\n          earliest = i;\n        }\n      }\n      _____ heads[earliest].value;\n      heads[earliest] = iterators[earliest].next();\n    }\n  }\n}',
          ],
        },
        {
          id: "pick-destination",
          text: 'In `sequences.js`, export a generator `goingTo(destination, departures)` that yields only the departures whose `to` is `destination`, or every departure when it is `"all"`. In `main.js`, pass the departures through `goingTo(destinationSelect.value, ...)` before `take`, and draw again when the destination menu changes.',
          checks: [
            text(
              cellOf(1, "time"),
              "09:25",
              "Choosing Castle Hill should show its first train from 09:00, at 09:25, in the first row.",
              [destination("Castle Hill")],
            ),
            text(
              cellOf(5, "time"),
              "13:25",
              "Choosing Castle Hill should fill all five rows with its trains, the fifth at 13:25.",
              [destination("Castle Hill")],
            ),
            text(
              cellOf(1, "platform"),
              "TBA",
              "Lake Shore has no platform yet, so its rows should say TBA.",
              [destination("Lake Shore")],
            ),
            rows(
              6,
              "Lake Shore has only six trains left today, so after Show more the board should show those six and stop.",
              [destination("Lake Shore"), MORE],
            ),
            text(
              cellOf(2, "line"),
              "R4",
              'Choosing "All destinations" again should bring every service back.',
              [destination("Castle Hill"), destination("all")],
            ),
          ],
          hints: [
            "`goingTo` looks like `startingAt` with a different test. Put it between `startingAt` and `take`: `take(count, goingTo(destinationSelect.value, upcoming))`.",
            "Each generator in the chain asks the one inside it for items only when it needs one, so filtering by destination still makes only as many departures as the board shows. The `change` event fires when a `<select>` gets a new value. See the Lazy sequences step and [Events](/lessons/the-dom/events).",
            'export function* goingTo(destination, departures) {\n  for (const departure of departures) {\n    if (destination === "___" || departure.to === destination) {\n      yield departure;\n    }\n  }\n}\n\n// main.js\ndestinationSelect.addEventListener("______", draw);',
          ],
        },
      ],
      filesAfter: files("after/all-services"),
    },
    {
      id: "tag-functions",
      title: "Tag functions",
      summary: "A tag sees the written pieces and the values apart, so it can escape the values.",
      kind: "concept",
      body: mdx("steps/12-tag-functions.mdx"),
      example: { files: files("examples/tag-functions"), mode: "console", entry: "main.js" },
    },
    {
      id: "safe-rows",
      title: "Safe rows",
      summary: "Write an html tag, so the railway's notes show as plain text.",
      kind: "practice",
      body: mdx("steps/13-safe-rows.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "html-tag",
          text: "In `html.js`, export a tag function `html(strings, ...values)` that keeps every string as it is and puts each value between them through `escapeHtml`. In `board.js`, import it and put `html` in front of the row's template literal.",
          checks: [
            call(
              "html.js",
              "html",
              [["<td>", "</td>"], "<b>"],
              "<td>&lt;b&gt;</td>",
              "`html` should keep the written tags and escape the value between them.",
            ),
            call(
              "html.js",
              "html",
              [["", " and ", ""], "Tom & Jo", 5],
              "Tom &amp; Jo and 5",
              "`html` should escape every value, turn numbers into text, and keep every string, including empty ones.",
            ),
            call("html.js", "html", [["plain"]], "plain", "With no values, `html` should give back the one string."),
            {
              type: "dom",
              selector: "#board card",
              exists: false,
              message: "Text from the timetable should never turn into elements on the page.",
            },
            text(
              cellOf(4, "note"),
              "Cash only <card readers down>",
              "R2's note should show in full on the board, angle brackets and all.",
            ),
          ],
          hints: [
            "Start the result with `strings[0]`. Then, for each value, add the escaped value and the string after it, `strings[i + 1]`.",
            "A [tag function](/reference/tag-function) gets an array of the written pieces and then the values as separate arguments; a rest parameter, `...values`, gathers them into an array. There is always one more string than values. See the Tag functions step.",
            'export function html(strings, ...values) {\n  let result = strings[_];\n  values.forEach((value, i) => {\n    result += __________(value) + strings[i + _];\n  });\n  return result;\n}\n\n// board.js\nimport { ____ } from "./html.js";\n// ...\nreturn ____`<tr>',
          ],
        },
      ],
      filesAfter: files("after/safe-rows"),
    },
    {
      id: "time-that-moves",
      title: "Time that moves",
      summary: "Write waits with Intl.RelativeTimeFormat, and redraw on a timer.",
      kind: "concept",
      body: mdx("steps/14-time-that-moves.mdx"),
      example: { files: files("examples/time-that-moves"), mode: "dom", entry: "index.html" },
    },
    {
      id: "live-board",
      title: "A live board",
      summary: "Show how long each train has to wait, then start the clock.",
      kind: "practice",
      body: mdx("steps/15-live-board.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "format-due",
          text: 'In `times.js`, make `formatDue(minutes)` return `"Boarding"` for 0 and otherwise a phrase such as `"in 25 minutes"`, written by an `Intl.RelativeTimeFormat` for `"en"` with `numeric: "always"`, created once above the function.',
          checks: [
            call("times.js", "formatDue", [0], "Boarding", '`formatDue(0)` should give `"Boarding"`.'),
            call("times.js", "formatDue", [1], "in 1 minute", '`formatDue(1)` should give `"in 1 minute"`, with no s.'),
            call("times.js", "formatDue", [25], "in 25 minutes", '`formatDue(25)` should give `"in 25 minutes"`.'),
            text(cellOf(1, "due"), "Boarding", "The 09:00 train should say Boarding at 09:00."),
            text(cellOf(2, "due"), "in 10 minutes", "The 09:10 train should be due in 10 minutes."),
          ],
          hints: [
            'Make the formatter with `new Intl.RelativeTimeFormat(...)` above the function. Inside, handle 0 first, then call its `format` method with the minutes and the unit `"minute"`.',
            'A relative time formatter writes amounts of time from now in words, choosing "minute" or "minutes" itself. `numeric: "always"` keeps numbers; `"auto"` would say "this minute" for 0. See [Dates, numbers and Intl](/lessons/modern-javascript/dates-numbers-intl).',
            'const relative = new Intl.__________________("en", { numeric: "______" });\n\nexport function formatDue(minutes) {\n  if (minutes === 0) {\n    return "________";\n  }\n  return relative.format(minutes, "______");\n}',
          ],
        },
        {
          id: "start-the-clock",
          text: "In `main.js`, start the clock: every 1000 milliseconds, add 1 to `now` and draw the board again.",
          checks: [
            text("#clock", "09:01", "One second after the page opens, the clock should say 09:01.", [wait(1000)]),
            text(
              cellOf(1, "time"),
              "09:10",
              "Once the clock passes 09:00, the 09:00 train has left, so the first row should be the 09:10 train.",
              [wait(1000)],
            ),
            text(cellOf(1, "due"), "in 9 minutes", "At 09:01, the 09:10 train should be due in 9 minutes.", [wait(1000)]),
            text("#clock", "10:00", "After a minute of real time, the board should be an hour later, at 10:00.", [
              wait(60000),
            ]),
          ],
          hints: [
            "`setInterval(callback, 1000)` calls the callback every second. Inside it, change `now`, then call `draw()`.",
            "`draw` works everything out from `now` again: the clock, which trains are still to come, and how long each one has to wait. So changing `now` is all the clock has to do. See [Timers and animation](/lessons/the-dom/timers-and-animation).",
            "setInterval(() => {\n  now __ 1;\n  ____();\n}, ____);",
          ],
        },
      ],
      filesAfter: files("after/live-board"),
    },
    {
      id: "what-you-learned",
      title: "What you learned",
      summary: "Generators, iterables, tags and Intl, working together across modules.",
      kind: "recap",
      body: mdx("steps/16-what-you-learned.mdx"),
    },
    {
      id: "next-steps",
      title: "Next steps",
      summary: "Ideas for taking the board further.",
      kind: "recap",
      body: mdx("steps/17-next-steps.mdx"),
    },
  ],
  extensions: [
    "Show the next three train times of each destination in one line under the board, written by an Intl.ListFormat, such as `09:25, 10:25 and 11:25`.",
    "Add a Pause button that stops and starts the clock with clearInterval and setInterval, and say on the button which one it will do.",
    "Write a generator `everyDay(service)` that runs past midnight into the next day's trains, and use take to show tomorrow's first trains once today's have gone.",
  ],
});
