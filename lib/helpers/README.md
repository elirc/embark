# Hoist helper libraries

The six modules learner code can import by bare name. They are written from scratch for Hoist
(SPEC 4, "Learner-facing helper libraries") and run inside the sandbox. This file is the
reference for content authors: what each function does, what it returns, which errors it throws
and exactly what it records for checks.

```js
import { move, turn, color } from "hoist/pen";
import pen from "hoist/pen"; // the default export is the whole API object
```

- Every helper can be imported in every run mode. Drawing helpers (`pen`, `grid`, `chart`) need a
  canvas: in `canvas` mode they draw on the stage; in `dom` mode a 400 x 400 canvas is added to
  the page the first time one is used; in `console` mode they only record their calls.
  `hoist/card` renders in `dom` and `canvas` modes and only records in `console` mode.
- Only names listed below can be imported. `import { draw } from "hoist/pen"` fails before the
  code runs with `"hoist/pen" does not export anything called "draw". It exports: ...`.
  An unknown module (`hoist/paint`) fails with the list of real helpers.
- Bad arguments throw a `TypeError` or `RangeError` whose message says what was expected and
  what was passed, for example
  `move(distance) needs a number of pixels, like move(100). It got the text "50".` The error
  points at the learner's line.

## What gets recorded

Each call becomes one entry in `RunResult.helperCalls`, in call order:

```ts
{ helper: "hoist/pen", fn: "move", args: [{ type: "number", value: 100 }], at: 12 }
```

- `args` are exactly the arguments the learner passed, serialized (`lib/runner/serialize.ts`).
  Omitted optional arguments are not recorded: `fill()` records `args: []`, `fill("red")`
  records one argument.
- A call that throws because of a bad argument is not recorded.
- `at` is milliseconds since the run started (fake time when the fake clock is on).
- Calls made while the checker calls a learner function (`evalRequest` `call`) come back in that
  call's `helperCalls`, not in the run's.
- At most 10,000 calls are kept per run; after that `RunResult.truncated` is set.
- The mock `fetch` also records every request as `{ helper: "hoist/api", fn: "fetch", args:
[method, path] }`, whether or not `hoist/api` is imported (see below).

## The stage (pen, grid, chart)

- The canvas fills the preview. Positions are in stage pixels: CSS pixels, except that a
  preview smaller than 400 x 400 is scaled down so that a 400 x 400 square always fits. The pen's
  `-200..200` on both axes is therefore always visible.
- Layers are drawn in a fixed order: grid at the back, then the chart, then the pen.
- Canvas runs get a plain-language description (`RunResult.canvasDescription`, SPEC 5.18) built
  from the recorded calls, for example
  `Pen drew 4 lines forming a square, 100 px per side, in blue.` See "Descriptions" below.

---

## hoist/pen

A turtle-style pen. The pen starts at `(0, 0)` (the centre of the stage), facing **up**, with
the pen down, colour `"black"`, width `2` and speed `6`. `x` grows to the right and `y` grows
upward.

| Function            | What it does                                                                                                                                                                                   | Returns     |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| `move(distance)`    | Moves `distance` pixels in the direction the pen faces, drawing a line when the pen is down. Negative distances move backwards.                                                                | `undefined` |
| `turn(degrees)`     | Turns clockwise (to the right) by `degrees`. Negative degrees turn left.                                                                                                                       | `undefined` |
| `penUp()`           | Lifts the pen: later moves do not draw.                                                                                                                                                        | `undefined` |
| `penDown()`         | Lowers the pen: later moves draw. Starts a new path for `fill()`.                                                                                                                              | `undefined` |
| `color(name)`       | Sets the colour of later lines, circles and fills. Any CSS colour string: `"blue"`, `"#e63946"`, `"rgb(0 128 0)"`.                                                                             | `undefined` |
| `width(pixels)`     | Sets the line width (a number above 0).                                                                                                                                                        | `undefined` |
| `goto(x, y)`        | Moves straight to the point `(x, y)`, drawing when the pen is down. The heading does not change.                                                                                               | `undefined` |
| `circle(radius)`    | Draws a circle of `radius` (above 0) centred on the pen. The pen does not move. Nothing is drawn while the pen is up.                                                                          | `undefined` |
| `fill(color?)`      | Fills the shape traced since the pen last went down (or since the previous `fill`) with `color`, or the current colour when omitted. Needs at least three points; otherwise nothing is filled. | `undefined` |
| `home()`            | Goes back to `(0, 0)` (drawing when the pen is down) and faces up again.                                                                                                                       | `undefined` |
| `hide()` / `show()` | Hides or shows the pen's arrow marker.                                                                                                                                                         | `undefined` |
| `speed(n)`          | Animation speed from `0` (instant) to `10` (fastest animated). Default `6`.                                                                                                                    | `undefined` |
| `position()`        | The pen's position, rounded to remove floating-point noise.                                                                                                                                    | `{ x, y }`  |
| `heading()`         | The direction in degrees clockwise from up, from `0` up to (not including) `360`.                                                                                                              | number      |
| `replay()`          | Draws the whole picture again from the start, animated.                                                                                                                                        | `undefined` |

Drawing is animated: lines appear at about 0.36 px per millisecond at the default speed, and a
drawing that would take longer than 3 seconds is sped up to fit. The animation only affects what
the learner sees; the recorded calls and the description are the same. Checks and validation
run with `animate: false`, and the workspace passes `false` when the learner prefers reduced
motion.

```js
import { move, turn, color, width, penUp, goto, penDown, circle, fill } from "hoist/pen";

color("blue");
width(3);
for (let side = 0; side < 4; side++) {
  move(100);
  turn(90);
}
fill("lightblue");

penUp();
goto(-120, 80);
penDown();
color("gold");
circle(30);
```

Describes as: `Pen drew 4 lines and 1 circle: a square (100 px per side, blue) and a circle
(radius 30 px, gold). 1 shape is filled with lightblue.`

## hoist/grid

A grid of coloured cells for loop and array lessons. Cell `(x, y)` is column `x` counted from the
left and row `y` counted from the top, both starting at `0`. The grid starts 10 x 10 and empty.

| Function               | What it does                                                                                           | Returns             |
| ---------------------- | ------------------------------------------------------------------------------------------------------ | ------------------- |
| `size(columns, rows?)` | Sets the grid size (whole numbers from 1 to 100; `rows` defaults to `columns`) and empties every cell. | `{ columns, rows }` |
| `setCell(x, y, color)` | Colours one cell. `x` and `y` must be whole numbers inside the grid; `color` is a CSS colour string.   | `undefined`         |
| `getCell(x, y)`        | The colour of a cell exactly as it was set (trimmed), or `null` for an empty cell.                     | string or `null`    |
| `clear()`              | Empties every cell (the size stays).                                                                   | `undefined`         |

Errors explain the range: `setCell(x, y, color): (10, 0) is outside the grid. Columns go from 0 to
9 and rows from 0 to 9.`

```js
import { size, setCell } from "hoist/grid";

size(8, 8);
for (let y = 0; y < 8; y++) {
  for (let x = 0; x < 8; x++) {
    if ((x + y) % 2 === 0) setCell(x, y, "black");
  }
}
```

Describes as: `Grid of 8 × 8 cells with 32 coloured: 32 black.`

## hoist/chart

Bar and line charts for data lessons. One chart is shown at a time: each `bar()` or `line()`
replaces the previous chart.

| Function               | What it does                                         |
| ---------------------- | ---------------------------------------------------- |
| `bar(data, options?)`  | Draws a bar chart. The value axis always includes 0. |
| `line(data, options?)` | Draws a line chart with a dot at each value.         |
| `clear()`              | Removes the chart.                                   |

`data` is one of:

- an array of numbers, `[3, 5, 2]` (labelled `1`, `2`, `3`);
- an array of objects, `[{ label: "Mon", value: 3 }, ...]` (`name` works instead of `label`);
- an object of label to number, `{ Mon: 3, Tue: 5 }`.

Every value must be a finite number; there must be 1 to 200 of them. `options` (all optional):
`title`, `color` (bars and line), `labels` (array of strings that replaces the labels in order),
`xLabel`, `yLabel`, `min` and `max` (force the axis range). Unknown option keys are ignored.
Both functions return `undefined`. The axis uses "nice" steps (1, 2, 2.5 or 5 times a power of
ten).

```js
import { bar } from "hoist/chart";

const rainfall = { Mon: 3, Tue: 12, Wed: 0, Thu: 7, Fri: 4 };
bar(rainfall, { title: "Rainfall (mm)", color: "#2f6fdf" });
```

Describes as: `Bar chart "Rainfall (mm)" with 5 bars: Mon 3, Tue 12, Wed 0, Thu 7, Fri 4 (lowest
0, highest 12).`

### Several series

`options.series` draws several series over the same labels: an array of 1 to 8
`{ label, values, color? }` objects. A bar chart then draws grouped bars (one bar per series in
each label's slot) and a line chart one line per series; both add a legend (swatch and series
label) at the top right. With `series`, `data` only gives the labels:

- an array of text or numbers is the labels themselves, `["Q1", "Q2"]` or `[2023, 2024]`;
- any other data form above (`[{ label, value }]`, `{ Mon: 3, Tue: 5 }`) gives its labels, and
  its values are ignored.

`options.labels` still replaces the labels in order. Each series needs `values`, an array of
finite numbers with exactly one value per label. `label` (text or number) defaults to
`Series 1`, `Series 2`, ...; `color` defaults to the palette `#2f6fdf`, `#e8743b`, `#19a979`,
`#945ecf`, `#d64550`, `#c9a227`, `#13a4b4`, `#6c757d` (by position); `options.color` is not used.
The axis covers every series' values (bars still include 0). Errors name the series, for example
`bar(data, options) needs series 2 (South) to have one value per label: there are 4 labels, but
it has 3 values.` or `... Value 2 (Q2) of series 1 (North) is the text "5".` An empty `series`
array, more than 8 series, or a `series` that is not an array throws. The recorded call is
unchanged: `args` are the labels and the options object as passed, `series` included.

```js
import { bar } from "hoist/chart";

bar(["Q1", "Q2", "Q3", "Q4"], {
  title: "Sales",
  series: [
    { label: "North", values: [3, 5, 2, 1] },
    { label: "South", values: [4, 4, 6, 2], color: "teal" },
  ],
});
```

Describes as: `Bar chart "Sales" with 2 series over 4 labels (Q1, Q2, Q3, Q4): North 3, 5, 2, 1;
South 4, 4, 6, 2 (lowest 1, highest 6).` (first 8 labels and values of each series).

## hoist/card

Renders a plain object as a styled card, for string and object lessons.

| Function                   | What it does                                                                                  | Returns                                                                      |
| -------------------------- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `render(object, options?)` | Adds a card for `object`. `options.accent` sets the colour of the top border (default amber). | the card element (`<article class="hoist-card">`), or `null` in console mode |
| `clear()`                  | Removes every card this run rendered.                                                         | `undefined`                                                                  |

How the card is built:

- The heading is `object.title`, or `object.name` when there is no `title`.
- `object.image` is shown above the heading only when it is a `data:image/...` URL (the preview
  cannot load images from anywhere else).
- Every other own property becomes a row in order: the key turned into words (`prepTime` ->
  "Prep time", `total_cost` -> "Total cost") and the value as text. Arrays are joined with
  `", "`, booleans become "yes"/"no", `null`/`undefined` become "—", other objects become JSON.
- In `dom` mode cards are appended to `<body>`; in `canvas` mode they sit in an overlay above the
  canvas. Text is set with `textContent`, so HTML in values is shown as text.
- The heading and the values use `white-space: pre-wrap`: spaces at the start of a value and
  line breaks (`\n`) show on the card, so `"  Soup"` and `"Soup"` look different and trimming
  has a visible effect. Spaces at the end of a value still do not show (they hang past the
  text), so check trimmed values with a `value` check or the `cardShows` predicate rather than
  by eye. The recorded `render` call is the object exactly as passed.
- Checks: `helperCalls` with `helper: "hoist/card"` and the predicates `cardShows`,
  `cardFieldMatches` and `cardRendered` (see lib/checker/README.md and content/README.md).

```js
import { render } from "hoist/card";

const recipe = { title: "Pancakes", serves: 4, prepTime: "15 min", tags: ["sweet", "quick"] };
render(recipe);
```

The card shows "Pancakes" with the rows Serves 4, Prep time 15 min, Tags sweet, quick.

## hoist/api

A practice web API for async lessons. Everything goes through the sandbox's mock `fetch`;
nothing leaves the browser.

### The mock fetch (always on, with or without hoist/api)

- Request URLs are resolved against `https://api.hoist.test/`, so `fetch("/tides?station=harbor")`
  and `fetch("https://api.hoist.test/tides?station=harbor")` are the same request.
- The lesson's `fixtures` are tried first, in order (`lib/content/schemas.ts`, `FixtureSchema`):
  `url` is matched against `pathname + search` with `*` matching anything; `method` defaults to
  GET; `times` limits how often a fixture answers; `delayMs` waits (instant under the fake clock);
  `fail: true` rejects with a `TypeError` like a network failure; string bodies are sent as
  `text/plain`, anything else as JSON; `headers` are added.
- Then the hoist/api built-in endpoints answer (only when the program imports `hoist/api`).
- Anything else answers `404` with `{ "error": "No practice data for GET /path" }`.
- A request to any other host (`https://example.com/...`) rejects with a `TypeError` explaining
  that only the practice API is available.
- `AbortController` works: an aborted request rejects with an `AbortError`.
- Responses are real `Response` objects (`res.ok`, `res.status`, `res.json()`, `res.text()`) and
  carry the header `x-hoist-mock: 1`.

### Built-in endpoints

Served after `BUILTIN_LATENCY_MS` (120 ms; instant under the fake clock):

| Request                                                   | Answer                                                                                                                                                                  |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /stations`                                           | `[{ id, name }]` for `harbor`, `north-point`, `river-mouth`                                                                                                             |
| `GET /tides?station=<id>`                                 | `{ station, name, date: "2025-01-06", tides: [{ time: "03:12", type: "low", heightM: 0.4 }, ...] }` (four tides); `400` without `station`, `404` for an unknown station |
| `GET /cities?q=<prefix>`                                  | Up to 10 city names starting with the prefix (case-insensitive); `[]` for an empty query                                                                                |
| `GET /items`                                              | `[{ id, name, done }]`, three items to start with                                                                                                                       |
| `POST /items` with JSON `{ name, done? }`                 | `201` and the new item (ids count up from 4); `400` without a name                                                                                                      |
| `GET /items/<id>`                                         | The item, or `404`                                                                                                                                                      |
| `PATCH` or `PUT /items/<id>` with JSON `{ name?, done? }` | The updated item                                                                                                                                                        |
| `DELETE /items/<id>`                                      | `204`                                                                                                                                                                   |

Items live for the run only. A lesson fixture with the same URL wins over a built-in endpoint,
so authors can add delays or failures to any of them.

### Functions

| Function                                         | What it does                                                                                                                                                      | Resolves with                                       |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| `request(path, { method?, body?, signal? })`     | Sends a request to the practice API. `path` must start with `/`. A non-string `body` is sent as JSON.                                                             | the parsed JSON body (or text, or `null` for `204`) |
| `getJSON(path, { signal? })`                     | `GET path`                                                                                                                                                        | as above                                            |
| `postJSON(path, data, { signal? })`              | `POST path` with `data` as JSON                                                                                                                                   | as above                                            |
| `getStations()`                                  | `GET /stations`                                                                                                                                                   | the stations                                        |
| `getTides(station, { signal? })`                 | `GET /tides?station=...`                                                                                                                                          | the tide table                                      |
| `searchCities(query, { signal? })`               | `GET /cities?q=...`                                                                                                                                               | an array of names                                   |
| `getItems()`                                     | `GET /items`                                                                                                                                                      | the items                                           |
| `addItem({ name, done? })`                       | `POST /items`                                                                                                                                                     | the new item                                        |
| `deleteItem(id)`                                 | `DELETE /items/<id>`                                                                                                                                              | `null`                                              |
| `simulate({ delayMs?, fail?, status?, times? })` | Changes the next `times` built-in responses (all of them when `times` is omitted): a different delay, a network failure, or an error status. Returns `undefined`. | —                                                   |
| `resetSimulation()`                              | Turns `simulate` off.                                                                                                                                             | —                                                   |

Constants and classes: `BASE_URL` (`"https://api.hoist.test"`) and `ApiError`. Every function
rejects with an `ApiError` (`name: "ApiError"`, `status`, `body`, and a message such as
`Request failed with status 404: No station called "moon".`) when the response is not OK, and
with the fetch's own `TypeError` or `AbortError` for failures and cancellations.

```js
import { getTides, simulate, ApiError } from "hoist/api";

simulate({ status: 503, times: 1 }); // the first request fails
for (let attempt = 1; attempt <= 3; attempt++) {
  try {
    const table = await getTides("harbor");
    console.log(table.name, table.tides.length);
    break;
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    console.log("Attempt", attempt, "failed with", error.status);
  }
}
```

Recorded calls: each function records its own name with the arguments passed (`getTides`
records `[station]`; `request` records `[path]` or `[path, options]`; `postJSON` records
`[path, data]`), and the underlying request is recorded as `fetch` `[method, path]`.

## hoist/test

A tiny test harness for track 9 and the `tests` check.

| Function                          | What it does                                                                                             |
| --------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `test(name, fn)` / `it(name, fn)` | Registers a test. `fn` may be `async`.                                                                   |
| `describe(name, fn)`              | Groups tests: the names inside become `"<group> > <test>"`. `fn` runs immediately and must not be async. |
| `expect(value)`                   | Starts an assertion (below).                                                                             |

Tests run one at a time, in the order they were registered, **after the module body (and every
module it imports) has finished**. Each async test is awaited; one that has not settled after
2 seconds fails with "The test took longer than 2 seconds...". Calling `test()` while tests are
running fails that test. Results print to the console (`✓ name`, `✗ name: message`, then
`2 passed, 1 failed`).

Matchers (each also works after `.not`):

| Matcher                                                                                        | Passes when                                                                                                                                                   |
| ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `toBe(expected)`                                                                               | `Object.is(value, expected)`                                                                                                                                  |
| `toEqual(expected)`                                                                            | deep equality: same array items, same object keys and values (keys whose value is `undefined` are ignored), Maps, Sets, Dates and RegExps compared by content |
| `toBeTruthy()` / `toBeFalsy()`                                                                 | the value is truthy / falsy                                                                                                                                   |
| `toBeNull()` / `toBeUndefined()` / `toBeDefined()`                                             | as named                                                                                                                                                      |
| `toBeGreaterThan(n)`, `toBeGreaterThanOrEqual(n)`, `toBeLessThan(n)`, `toBeLessThanOrEqual(n)` | numeric comparison (both sides must be numbers)                                                                                                               |
| `toBeCloseTo(n, digits = 2)`                                                                   | `Math.abs(value - n) < 10 ** -digits / 2`                                                                                                                     |
| `toContain(item)`                                                                              | an array or Set contains `item` (`===`), or a string contains the substring                                                                                   |
| `toHaveLength(n)`                                                                              | `value.length === n`                                                                                                                                          |
| `toMatch(pattern)`                                                                             | a string matches a RegExp, or contains a string                                                                                                               |
| `toThrow(expected?)`                                                                           | `value` is a function that throws; `expected` may be a substring of the message, a RegExp, or an error class                                                  |

Async: `await expect(promise).resolves.toBe(4)` and
`await expect(promise).rejects.toThrow("message")`.

Failure messages say what happened without jargon: `Expected 5 to be 4.`,
`Expected [1] to be the same value as [1]. They look equal but are different objects; use toEqual
to compare contents.`, `Expected the function to throw an error, but it did not throw.`

**Recorded calls (the `tests` check depends on this exact shape):** for every test, in order,

```ts
{ helper: "hoist/test", fn: "testResult", args: [name: string, pass: boolean, message: string] }
```

with `message` `""` when the test passed, and after the last test

```ts
{ helper: "hoist/test", fn: "summary", args: [passed: number, failed: number] }
```

Registering tests, `describe` and `expect` are not recorded. A program that imports `hoist/test`
but registers nothing still records `summary` `[0, 0]`.

```js
// cart.test.js
import { test, describe, expect } from "hoist/test";
import { total } from "./cart.js";

describe("total", () => {
  test("adds prices", () => {
    expect(total([{ price: 2 }, { price: 3 }])).toBe(5);
  });
  test("is 0 for an empty cart", () => {
    expect(total([])).toBe(0);
  });
});
```

## Descriptions

`describeCanvas` (`lib/runner/describe.ts`) turns the recorded calls into one or more sentences,
grid first, then chart, pen and cards:

- Pen: connected lines are grouped into paths; straight continuations (`move(50); move(50)`) are
  merged. A closed path is named: `an equilateral triangle`, `a square`, `a rectangle` (`40 × 80
px`), `a regular pentagon` (hexagon, heptagon, octagon, decagon, dodecagon, or `a regular
9-sided shape`), otherwise `a triangle` (with its sides) or `a closed shape with 5 sides`.
  Open paths are `a line` (`N px long`) or `a path of N lines` (`N px in total`). Circles give
  their radius. Fills are summarised at the end. Colours are named when they are common hex
  values (`#ff0000` -> red), otherwise shown as written. More than six shapes end with `and N
more`. A pen that only moved with the pen up gives `The pen moved but drew nothing.`
- Grid: `Grid of C × R cells with N coloured: 8 red and 4 blue.` or `..., all empty.`
- Chart: `Bar chart "Title" with 5 bars: Mon 3, ... (lowest 0, highest 12).` (first 8 values).
  With `series`: `Bar chart "Title" with 2 series over 4 labels (Q1, ...): North 3, ...; South
4, ... (lowest 1, highest 6).`
- Cards: `Shows a card "Pancakes" with 3 fields.`
- Nothing drawn: `The canvas is empty.`

## The rest of the sandbox (for lesson authors)

Not helpers, but authors rely on them:

- `localStorage` and `sessionStorage` work (an in-memory store per run). `localStorage` starts
  from `RunRequest.storage` and its contents come back in `RunResult.storage`, so projects keep
  data between runs. Property access (`localStorage.theme = "dark"`) works too.
- `alert`, `prompt` and `confirm` throw `alert() is not available in Hoist. ...`. Early lessons
  use constants; later ones use page inputs.
- With `fakeClock: true`, timers, `Date` and `performance.now` use a fake clock that starts at
  Monday 6 January 2025, 09:00:00 UTC and jumps instantly; `wait` DOM events move it forward.
  With `seed`, `Math.random` is repeatable.
- In `dom` mode, page scripts (`<script src>` and inline) run as modules, in order, after the
  page has loaded. Their top-level functions and variables are also reachable from inline
  handlers such as `onclick="start()"`.
