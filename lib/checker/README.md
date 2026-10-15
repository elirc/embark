# lib/checker

The checker decides whether a learner's code does what a task asks, and says what it found when
it does not (SPEC 5.7, 5.8, 7). It is isomorphic TypeScript: the lesson player and workspace run
it in the browser next to the sandbox, the validator runs it in headless Chromium through the
`/dev/check` harness, and unit tests run it in Node.

## How a check runs

```
runTask(sandbox, request, checks)
  1. sandbox.run(request)           a FRESH run, never the live preview
  2. createCheckContext(...)        result, files, ast, parse(), callFn(), runDomEvents(), run()
  3. for each check, in order       checkers[check.type](check, ctx) -> CheckResult
  4. TaskResult { pass, results, firstFailure }
```

- `index.ts` exports everything: `runTask`, `runExercise`, `runChallenge`, `run`, `checkers`,
  `explainError`, `explainOutputHints`, request builders and equality helpers.
- `run.ts` holds the registry (`checkers`, typed `CheckerRegistry`) and `runTask`. Every check
  is evaluated so the Tests tab can list them all; the UI expands only `firstFailure`. A checker
  that throws becomes a failed result.
- `context.ts` builds the `CheckContext`. A sandbox keeps only its latest run, so the context
  re-runs the base files when needed: `callFn` after a `ctx.run`, and every `runDomEvents` call
  (each dom check with events starts from a clean page).
- `request.ts` builds `RunRequest`s from content (`exerciseRequest`, `projectRequest`,
  `exampleRequest`, `challengeRequest`): entry defaults, helpers inferred from imports, seed,
  fake clock, fixtures, and `animate: false`.
- `exercise.ts` applies the six exercise passing rules; `challenge.ts` runs challenge tests.
- `explain-error.ts` turns runtime and syntax errors into plain-language explanations.
- `lib/runner/format.ts` renders values and console output exactly as the console panel does;
  the `output` check compares that text.

## The ten check types

| type          | file                     | what it looks at                                                                               |
| ------------- | ------------------------ | ---------------------------------------------------------------------------------------------- |
| `output`      | `checks/output.ts`       | console text (equals / contains / matches, whitespace, case)                                   |
| `value`       | `checks/value.ts`        | a binding or export (of the entry, or of `file`), or a path into it, optionally after `events` |
| `call`        | `checks/call.ts`         | the return value or thrown error of a learner function (of the entry, or exported by `file`)   |
| `helperCalls` | `checks/helper-calls.ts` | recorded helper calls: sequence, count, or a named predicate, optionally after `events`        |
| `dom`         | `checks/dom.ts`          | the page after optional events: exists, count, text, attr, class, style, prop                  |
| `structure`   | `checks/structure.ts`    | the AST: declarations, loops, method/function calls, recursion, keywords                       |
| `noHardcode`  | `checks/no-hardcode.ts`  | re-runs with changed source values; the result must change                                     |
| `tests`       | `checks/tests.ts`        | learner tests (hoist/test) vs a correct and several broken versions                            |
| `custom`      | `checks/custom.ts`       | a named function in `custom/`                                                                  |
| `storage`     | `checks/storage.ts`      | a `localStorage` key after the run or after `events` (text or JSON)                            |

## Writing good messages

A failure shows `"<authored message> Found: <what the run produced>."` The checker writes the
"Found" part; the author writes the first sentence. Good authored messages:

- **Say what should be true, in the learner's terms**, not how the check works:
  "The countdown should print 3, 2 and 1, then the lift-off line." rather than "Output mismatch."
- **Never contain the answer.** "The console should show the launch message exactly as written."
  is fine; "Print `Ready for launch`" in the message would hand it over when the prompt only
  describes it. If the prompt already states the exact text, repeating it is harmless.
- **One idea per check.** Two checks with two messages ("the stars should be gold", "the lines
  should be blue") point at the problem better than one combined check.
- **Order checks from broad to specific.** The first failing check is the one the learner sees,
  so put "something was printed" style checks before exact-format checks.
- **End with a full stop**; the checker adds one if you forget, then appends "Found:".

The "Found" clause describes the learner's own result: their output (with neutral hints such as
"the letters match but some capitals differ"), their value with a type hint ("(text, not a
number)"), the call and what it returned, the pen calls they made, or the element and its text.
Runtime errors are appended in plain words. It never prints the expected value.

## Adding a predicate

Predicates answer questions about recorded helper calls that a plain sequence cannot, such as
"is the shape closed?".

1. Create `predicates/<name>.ts` exporting a `HelperCallPredicate`:
   `(calls, args) => { pass: boolean; actual?: string }`. `calls` holds only the check's helper.
   `actual` becomes the "Found" clause, so describe what was drawn, not what was wanted.
2. Register it by name in `predicates/index.ts`. The validator rejects unknown names.
3. For pen geometry use `simulatePen(calls)` from `predicates/pen-sim.ts`; it replays the calls
   through the pen helper's own model, so it always agrees with the canvas.
4. Add unit tests in `tests/unit/checker-predicates.test.ts` with realistic calls.

Shipped: `drawsClosedShape [minLines]`, `usesAtLeastNColors [n]`, `circlesAt [points, radius?]`,
`linesConnect [points]`, `travelsWithPenUp [x, y]`, `gridHasPattern [rows, legend?]`, and for
hoist/card (`predicates/card.ts`, use with `helper: "hoist/card"`):

- `cardShows [fields, { any: true }?]`: the LAST `render` call's object has every listed field
  with a deep-equal value; other fields are ignored. With `{ any: true }` any render call may
  match. Numbers compare with a 1e-9 tolerance.
- `cardFieldMatches [field, pattern, flags?]`: the last card's `field`, as the card shows it
  (arrays joined with ", ", booleans as yes/no), matches the regular expression `pattern`.
- `cardRendered [min?]`: `render` was called at least `min` times (default 1).

```ts
{ type: "helperCalls", helper: "hoist/card", predicate: "cardShows",
  args: [{ title: "Red lentil soup", serves: 4 }],
  message: "The card should show the tidy title and how many people it serves." }
// Found: the card `serves` is "4" (text, not a number).
// Found: the card `title` is " Red lentil soup " (check the spaces at the start and end).
```

The validator checks the card predicates' args and that `helper` is `"hoist/card"`
(`checkCheckDefinitions` in lib/content/standards.ts).

For hoist/chart (`predicates/chart.ts`, use with `helper: "hoist/chart"`). Both read the chart
on screen at the end of the run: the LAST `bar`/`line` call, unless `clear()` came after it
("no chart was drawn" / "the chart was cleared"):

- `chartShows [data?, options?]`: the last chart's data (first argument) deep-equals `data`, and
  every key of `options` deep-equals the same option of the chart; other option keys are
  ignored. Pass `null` for `data` to check only options. Numbers compare with a 1e-9 tolerance.
- `chartSeries [kind, min?]`: the last chart is a `"bar"` / `"line"` chart (`"any"` for either)
  that draws at least `min` series (default 1; a chart without the `series` option has 1).

```ts
{ type: "helperCalls", helper: "hoist/chart", predicate: "chartShows",
  args: [{ Mon: 3, Tue: 12 }, { title: "Rainfall (mm)" }],
  message: "Chart the rainfall object with the title Rainfall (mm)." }
// Found: the chart's `title` option is "Rain" (the last chart is a bar chart of 2 values with title "Rain").
```

Chart predicate args are checked up front by the validator (`checkCheckDefinitions`, content
tooling pass 4) and again when the check runs ("the check's args are not valid: …").

## Checks that reach other modules, replayed helper calls, and `settle: false`

Content tooling pass 4 (DECISIONS.md):

- **`call` and `value` with `file`**: by default both see only the entry modules' exports and
  top-level names (dom mode: the page's scripts). `file: "utils.js"` (or `"./utils.js"`) looks the
  function or binding up in that linked module's exports instead; an entry named this way also
  offers its top-level bindings. The context sends `evalRequest {op: "call" | "read", file}`;
  the executor imports the already-evaluated module to read its namespace (a module nothing has
  imported yet is evaluated at that point). With `file`, `from` is ignored. "Found" clauses name
  the module: "there is no function called `triple` exported from utils.js", "no export called
  `MAX` in utils.js", "there is no file called nope.js" (decided on the host, from the request's
  files, before anything is sent).
- **`helperCalls` with `events`** (dom mode): replays the events on a clean run (the dom check
  path) and reads the `helperCalls` the domSnapshot reply now carries: every call since the run
  started, the run's own first, then those made during the events. Sequences, counts and
  predicates all work on that list. A runtime that does not report them fails the check with "the
  page did not report its helper calls after the events" rather than silently counting the base
  run. `CheckContext.runDomEvents` exposes the list as `helperCallsAfterEvents` (and replaces
  `helperCalls`).
- **`settle: false`** on `dom`, `storage`, `value` and `helperCalls` checks with `events`: the
  snapshot (or storage, binding read, helper-call list) is taken right after the last event is
  dispatched. Each event still flushes two macrotasks, so synchronous handlers and promise jobs
  that are already resolved have run; but pending timers do not fire, the fake clock does not
  advance, and in-flight mock requests stay unanswered. That makes "Loading…" states
  observable: a click that starts a fetch with `delayMs` shows its loading text under
  `settle: false` and its result with the default. Use `fakeClock: true` for repeatable results
  (on the real clock a 0 ms timer may or may not have fired); a `wait` event still advances time
  explicitly. The schema rejects `settle: false` without `events` (the base run has already
  settled). Protocol: `domEvents.settle` (additive, default true).
- `CheckContext.read(name, { file? })` reads a binding or export of the base run through
  `evalRequest {op: "read"}` without changing the run; `callFn` takes `{ file? }` as a third
  argument; `DomEventsOptions` gained `file` (for `reads`) and `settle`.

## `dom` live properties, `storage`, and checks after events

Content tooling pass 3 (DECISIONS.md):

- **Snapshots reflect live form state.** Before serializing, the sandbox copies `value`
  (inputs, textareas, selects; only when it differs from the authored attribute), `checked`,
  `selected`, `disabled` and `open` from the live elements onto a clone, so
  `#name[value="Ada"]`, `input[checked]` and `attribute` checks see what code set through
  properties. The live page is never changed.
- **`dom` `prop: { name, equals }`**: `element[name]` of the first match, read in the page
  through `domEvents.props` (always a fresh replay, like `style`), deep-compared with `equals`
  (`{ name: "value", equals: "" }`, `{ name: "checked", equals: true }`). Without a reply (a
  sandbox that does not report properties) `value`, `checked`, `selected`, `disabled`, `open`,
  `hidden`, `id` and `className` fall back to the reflected attributes.
- **`storage`** (`checks/storage.ts`): `{ key, equals? | contains? | exists?, json?, events? }`.
  Without `events` it reads `RunResult.storage` (the shim when the run settled); with `events` it
  replays them through `ctx.runDomEvents` and reads the `storage` the domEvents reply now
  carries. `json: true` parses the text first: `equals` is a deep compare, `contains` matches an
  array item (objects on the keys given) or an object's given keys. "Found" says what is stored.
- **`value` with `events`**: replays the events (same path), then reads the path's root binding
  with `evalRequest {op: "read"}` on the same run (`runDomEvents(events, { reads })`).
- **Seeds**: exercises and projects take `storage` (initial `localStorage` for every check run)
  and `storageKey` (preview persistence); `exerciseRequest` and `projectRequest` pass both on.
- **Previews**: `forPreview(request)` (request.ts) is the rule for visible runs: dom and canvas
  previews use the real clock (`fakeClock: false`) and keep `seed`; console runs keep the fake
  clock so what the learner sees matches the checks. `usePreviewRunner` applies it to every run.

## `value` paths

`name` is a path into a top-level binding or export (`parseValuePath` in `checks/value.ts`):

```
path = name step*
name = identifier                   a top-level variable, function or export
step = .identifier                  a property; also .length (strings, arrays), .size (Map, Set)
     | .digits                      an index (the older spelling, list.0)
     | [digits]                     an index into an array or a string
     | ["any text"] or ['any text']   a property whose name is not an identifier
```

Examples: `title.length`, `name[0]`, `items.length`, `user.address.city`, `list[2].name`,
`settings["dark mode"]`, `tags.size`. Shared references and cycles are followed. A path that
stops early is explained ("`count` is 5, which has no `.length`"); a path that does not parse is
an authoring error the validator reports. `noHardcode` uses the same lookup. Strings over the
serializer's 10,000-character limit are cut, so `.length` is exact only below that.

## `structure` constructs

`construct` is discriminated by `is` (`ConstructSchema` in lib/content/schemas.ts); every one
honours `rule` (`contains` / `lacks`), `file` and `within`:

- `{ is: "declaration", name, kind? }`, `{ is: "loop", kind? }`;
- `{ is: "keyword", name }`: a syntax feature by its spelling (`matchesKeyword`). The validator
  rejects names outside this list (`KEYWORD_NAMES` plus operators, `isKnownKeyword`):
  - declarations and functions: `var`, `let`, `const`, `function`, `=>`, `async`, `await` (also
    `for await`), `function*` / `generator`, `yield`, `yield*`, `return`;
  - classes: `class` (declarations and expressions), `extends`, `super`, `constructor`, `static`
    (members and static blocks), `#private` / `private` (a `#name` member, `obj.#name`, or
    `#name in obj`), `get` / `set` (class and object-literal accessors), `this`, `new`;
  - control flow: `if`, `else`, `?` / `?:`, `switch`, `case`, `default`, `break`, `continue`,
    `for` (all three), `of`, `in` (`for...in` and the `in` operator), `while`, `do`, `try`,
    `catch`, `finally`, `throw`;
  - modules and operators: `import` (static and dynamic), `export` (named, default, `export *`),
    `?.`, `??`, `...`, `` ` `` / `template`, `typeof`, `instanceof`, `delete`, `void`, and any
    binary, logical, assignment, update or unary operator by its spelling (`===`, `+=`, `++`,
    `!`, `**`, `??=`, …).
- `{ is: "methodCall", name, object? }`: `x.name(...)`, with `object` narrowing `x`;
- `{ is: "functionCall", name, minCount? }`: a plain call `name(...)` (also `name?.(...)`),
  never `x.name(...)`. `contains` needs at least `minCount` calls (default 1); `lacks` passes
  with fewer than `minCount`. With `minCount` above 1 the "Found" clause gives the count
  ("Found: 1 call to `greet()` inside `shout`.");
- `{ is: "recursiveCall", name }`: function `name` calls itself inside its own body.

## Output hints

An `equals` failure adds a neutral hint (`closenessHint` in `checks/output.ts`) that never shows
the expected text, checked in this order: capitals only; blank lines only; line breaks only
("the text matches but the line breaks differ: expected 3 lines, found 1"), also with capitals or
punctuation; lines missing at the end or the start ("the first 2 lines match, but 2 lines are
missing at the end"); extra lines after or before the expected ones; otherwise the line counts.
With the same number of lines: indentation only, spacing only, capitals and spacing, punctuation
only. Trailing spaces and trailing blank lines are always ignored, so they never fail a check.

## Error explanations

Syntax errors carry the browser's own wording ("missing ) after argument list", "Unexpected
identifier 'x'", "Invalid or unexpected token") at the runner's line and column; the sandbox
falls back to acorn's wording ("Unexpected token", "Unterminated string constant") when the
engine gives none. Patterns accept acorn, V8, SpiderMonkey and JavaScriptCore wordings; when V8
only says "Invalid or unexpected token", the highlighted line decides between curly quotes, an
unclosed comment, a name that starts with a digit and an unclosed quote.

"Did you mean" suggestions (`closestName`: the same letters in other capitals, or up to two
typos, one for names of three letters or fewer; swapping two neighbouring letters is one typo):

- `x is not defined`: names declared in the learner's files (from the AST) and common globals.
- `x is not a function`: for `console.x`, `Math.x`, `JSON.x`, `document.x` and similar, only
  that object's members. For `value.x`, the members that suit the value when the code shows its
  kind (`const name = "Ada"` offers string methods), otherwise the learner's own property names
  plus string, array, number, Map and object methods. Console methods are never offered for
  anything but `console`. A plain value called like a function (`word()`) is explained as one.
- `Cannot read properties of undefined (reading 'y')` (and the Firefox and Safari wordings):
  when the undefined value is a misspelled property (`recipe.titel.length`), the closest property
  name the learner wrote.

## Adding a custom check

Use sparingly: prefer the built-in types, which authors and reviewers already understand.

1. Create `custom/<name>.ts` exporting a `CustomCheckFn`: `(args, ctx) => Promise<{ pass,
message?, expected?, actual? }>`. `message` becomes the "Found" clause.
2. Register it in `custom/index.ts`.
3. Test it in `tests/unit/checker-checks.test.ts`.

Shipped: `logsTypes [types]` (the console received a value of each listed type).

## Adding a check type

1. Add its Zod schema to `CheckSchema` in `lib/content/schemas.ts` (with a `message`).
2. Write `checks/<type>.ts` exporting a `Checker<CheckOf<"type">>`; use `fail(message, found)` and
   `pass(text)` from `feedback.ts`.
3. Register it in `checkers` in `run.ts` (the `CheckerRegistry` type makes this mandatory).
4. Document it in `content/README.md` and add unit tests with a `FakeSandbox`
   (`tests/fixtures/sandbox/fake-sandbox.ts`).

## Testing

- `tests/fixtures/sandbox/fake-sandbox.ts`: a `Sandbox` over canned `RunResult`s for checker unit
  tests.
- `tests/fixtures/sandbox/vm-sandbox.ts`: a Node `vm` sandbox that really runs console and canvas
  code (helper calls are recorded, hoist/test is emulated) so exercises, challenges and the
  validator can be tested without a browser. It is test-only and not secure.
- `tests/e2e/check-harness.spec.ts` runs the checker against the real runner in Chromium.
