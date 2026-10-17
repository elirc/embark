# Writing Hoist content

Everything a learner reads or runs lives in this folder as typed files. Adding a lesson, project,
challenge or glossary term never needs a change to application code. The schemas in
`lib/content/schemas.ts` are the source of truth for every field; this guide shows how to use them.

Run `npm run validate:content` after every change. It checks schemas, references, internal links
and the SPEC section 6 standards, then runs every solution, wrong answer and example in the real
sandbox in headless Chromium, and tells you the file, field and failing check of every problem.
`--no-exec` skips the run (no browser needed); see "What the validator runs" below.

The first real curriculum lives in `content/tracks/first-steps/` (the `printing` lesson, the
`constellation-map` project, the `greet-name` challenge) with its glossary terms and cheat sheet.
Copy their patterns when you write new content.

## Layout

```
content/
  tracks/<track>/track.ts                       defineTrack
  tracks/<track>/lessons/<lesson>/lesson.ts     defineLesson
  tracks/<track>/lessons/<lesson>/sections/*.mdx
  tracks/<track>/projects/<project>/project.ts  defineProject
  tracks/<track>/projects/<project>/files/      starting files (initialFiles)
  tracks/<track>/projects/<project>/solution/   finished files (solutionFiles)
  tracks/<track>/projects/<project>/steps/*.mdx step prose
  tracks/<track>/projects/<project>/after/<step>/  files after a practice step (filesAfter)
  tracks/<track>/challenges/<id>.ts             defineChallenge
  glossary/<slug>.ts                            defineTerm
  cheatsheets/<slug>.ts                         defineCheatSheet
```

Rules the validator enforces:

- Slugs are kebab-case and match their folder or file name (`lessons/printing/lesson.ts` has
  `slug: "printing"`; `challenges/sum-pair.ts` has `id: "sum-pair"`).
- A lesson's or project's `track` matches the track folder it sits in.
- Every lesson and project is listed, in order, in its `track.ts`.
- Lesson slugs are unique within a track. Anywhere else, refer to a lesson as `"<track>/<lesson>"`
  (project `prerequisites`, glossary `lessons`).
- Project slugs, challenge ids, glossary slugs and cheat sheet slugs are unique across the site.
  Glossary terms and cheat sheets share `/reference/[slug]`, so their slugs must not collide.
- Internal links in prose (`[text](/lessons/first-steps/printing)`) must point at real routes.

## Modules and file references

Every module default-exports one `defineX(...)` call. The helpers are typed, so your editor
autocompletes fields and flags typos while you write. Long prose and code live in their own
files and are pulled in by reference, relative to the module's folder:

| Helper                         | Gives                                   | Use for                                                      |
| ------------------------------ | --------------------------------------- | ------------------------------------------------------------ |
| `mdx("sections/01-intro.mdx")` | the file's text                         | section bodies, step bodies, long prompts                    |
| `text("solution.js")`          | the file's text                         | a challenge solution or starter kept as a real `.js` file    |
| `files("solution")`            | every file under the folder, as `Files` | `initialFiles`, `solutionFiles`, `filesAfter`, example files |

Short text can always be written inline instead. `files()` can be spread and extended:
`{ ...files("after/04"), "extra.js": "// added inline" }`.

Line endings are normalised to `\n`, and dotfiles are skipped. Files used as learner code
(`.js`, `.html`, `.css`) are not linted or reformatted, so a fix-the-bug starter keeps its bug.

New folders are picked up by `npm run content:index`, which `npm run dev`, `npm run build` and
`npm run validate:content` run for you. It writes `lib/content/registry.generated.ts`; commit
that file with your content.

## A track

`content/tracks/first-steps/track.ts`

```ts
import { defineTrack } from "@/lib/content/define";

export default defineTrack({
  slug: "first-steps",
  title: "First steps",
  order: 1,
  summary: "Write your first lines of JavaScript and see them run.",
  outcomes: ["Print values to the console", "Store values in variables"],
  lessons: ["printing"],
  projects: ["star-trail"],
});
```

While a track is being written, add `draft: true`: the track-level counts (8 lessons, 3 projects,
30 challenges, one cheat sheet) are then reported as warnings instead of errors. Every lesson and
project in the track is still held to its own standards, and `--strict-totals` rejects draft
tracks. Remove the flag when the track is complete.

## A lesson

A lesson is a list of sections. Each section is either prose with an optional runnable example
(`kind: "explain"`) or one exercise (`kind: "exercise"`). Lessons end with a quiz.

`content/tracks/first-steps/lessons/printing/lesson.ts`

```ts
import { defineLesson, mdx } from "@/lib/content/define";

export default defineLesson({
  slug: "printing",
  track: "first-steps",
  title: "Printing with console.log",
  summary: "Show text and numbers in the console.",
  minutes: 20,
  access: "free",
  concepts: ["console-log"],
  glossary: ["console"], // term slugs this lesson introduces
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-intro.mdx"),
      example: { files: { "main.js": 'console.log("Hello");\n' }, mode: "console" },
    },
    {
      kind: "exercise",
      exercise: {
        id: "say-hello",
        type: "code",
        prompt: "Print `Hello, Ada` to the console.",
        mode: "console",
        starter: { "main.js": "// your code here\n" },
        solution: { "main.js": 'console.log("Hello, Ada");\n' },
        wrongExample: { "main.js": 'console.log("hello ada");\n' },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Hello, Ada",
            message: 'The console should show exactly "Hello, Ada".',
          },
        ],
        hints: [
          "Which function prints a line?",
          "console.log prints whatever you pass it. Text goes in quotes.",
          'console.log("____, Ada");',
        ],
      },
    },
  ],
  quiz: [
    {
      id: "what-log-does",
      prompt: "What does `console.log` do?",
      options: [
        { id: "a", text: "Prints a line in the console", explanation: "Right." },
        { id: "b", text: "Saves a file", explanation: "It only prints; nothing is saved." },
      ],
      correct: ["a"],
    },
  ],
});
```

A finished lesson has 5 to 8 sections, 600 to 1,000 words of prose, at least 3 coding exercises
(`code` or `blanks`), 1 `predict`, 1 `fix`, and exactly 5 quiz questions. You may keep exercises
or the quiz in sibling files (`exercises.ts`, `quiz.ts`) using `defineExercise` and `defineQuiz`,
and import them into `lesson.ts`.

### Exercise types

All exercises have `id`, `type`, `prompt` and three `hints` (a nudge, a concept reminder, a
near-solution with blanks). Exercises that run code also have `mode`, `starter`, `solution`,
optional `wrongExample`, `fixtures`, `seed`, `fakeClock`, `entry`, `storage` and `storageKey`
(see "Fixtures, randomness, time and storage").

| `type`    | Extra fields                                                                                          | Passes when                               |
| --------- | ----------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| `code`    | `checks` (1+)                                                                                         | every check passes                        |
| `fix`     | `checks` (1+); `starter` holds the bug                                                                | every check passes                        |
| `predict` | `answer`, `answerMode` (`"type"` or `"choose"` with `options`), `wrongAnswer`                         | the answer matches the real output        |
| `order`   | `lines`, `accepted` (index arrays), `checkIndent`, `wrongOrder`, `file`, `files`, `seed`, `fakeClock` | the order matches an accepted arrangement |
| `choice`  | `question` (`options` each with an `explanation`, `correct` ids, `multi`)                             | exact match of selected ids               |
| `blanks`  | `blanks` (`id`, `answer`, `accept`), `checks`; `starter` has `{{id}}` markers                         | the filled-in code passes the checks      |

Every runnable exercise needs a `wrongExample` (predict: `wrongAnswer`; order: `wrongOrder`): a
plausible mistake that must fail. A missing one is a standards error; the validator runs it and
rejects the exercise if it passes. A fix exercise's buggy starter already counts as one.

#### Fill the blanks

`solution` must be exactly the starter with every `{{id}}` replaced by its `answer`. Each
`accept` spelling is filled in and must pass the checks too.

```ts
{
  id: "moons-of-mars",
  type: "blanks",
  prompt: "Fill in the blanks so the program prints `Moons of Mars: 2`.",
  mode: "console",
  starter: { "main.js": 'console.{{method}}("Moons of Mars:", {{moons}});\n' },
  solution: { "main.js": 'console.log("Moons of Mars:", 2);\n' },
  blanks: [
    { id: "method", answer: "log" },
    { id: "moons", answer: "2" },
  ],
  wrongExample: { "main.js": 'console.log("Moons of Mars:", "2");\n' },
  checks: [
    { type: "output", mode: "equals", expected: "Moons of Mars: 2",
      message: "The console should show the label followed by the number of moons." },
    { type: "custom", name: "logsTypes", args: [["string", "number"]],
      message: "Pass the moons as a number, without quotes, after the label text." },
  ],
  hints: ["…", "…", "…"],
}
```

#### Predict the output

The learner's answer is compared with what `starter` really prints (each line trimmed, runs of
spaces collapsed, blank lines ignored, capitals significant). An uncaught error adds a line
`Name: message`. The validator checks that `answer` matches the real output and that
`wrongAnswer` (and every other `options` entry in `"choose"` mode) does not.

```ts
{
  id: "quotes-or-not",
  type: "predict",
  prompt: "Read the program and decide what it prints.",
  mode: "console",
  starter: { "main.js": 'console.log("10 + 5");\nconsole.log(10 + 5);\n' },
  solution: { "main.js": 'console.log("10 + 5");\nconsole.log(10 + 5);\n' },
  answer: "10 + 5\n15",
  wrongAnswer: "15\n15",
  // or: answerMode: "choose", options: ["10 + 5\n15", "15\n15", "10 + 5\n10 + 5"],
  hints: ["…", "…", "…"],
}
```

#### Code ordering

`accepted` lists every arrangement that works, as indices into `lines`; lines no arrangement
uses are distractors. With `checkIndent: true` the learner must also indent each line by its
leading spaces. Optional `checks` run against the assembled program, with the optional `seed`
and `fakeClock` (same meaning and defaults as on a code exercise: no seed, real clock). Set
`fakeClock: true` on any puzzle whose program uses timers or `Date`, so its checks do not depend
on how fast the sandbox is.

```ts
{
  id: "order-the-check",
  type: "order",
  prompt: "Put the lines in an order that prints `big`.",
  lines: ["const n = 5;", "if (n > 3) {", '  console.log("big");', "}", "console.log(m);"],
  accepted: [[0, 1, 2, 3]],
  checkIndent: true,
  wrongOrder: [1, 0, 2, 3],
  hints: ["…", "…", "…"],
}
```

The arranged lines are written to `file` (default: the entry, which is `index.html` in dom
mode) and run together with the optional `files`. So a dom-mode puzzle of script lines sets
`file: "main.js"` and gives the page that loads it:

```ts
{
  type: "order",
  mode: "dom",
  file: "main.js",
  files: { "index.html": '<ul id="guests"></ul>\n<script type="module" src="main.js"></script>\n' },
  lines: ['const list = document.querySelector("#guests");', "…"],
  checks: [{ type: "dom", selector: "#guests li", count: 1, message: "…" }],
  // …
}
```

Without `files["index.html"]`, a minimal empty page that loads `file` is used.

#### Multiple choice

The selected ids must equal `correct` exactly. Every option's `explanation` is shown after
answering, and the first wrong pick's explanation is the feedback, so make each one teach.

```ts
{
  id: "which-prints",
  type: "choice",
  prompt: "Choose the line that prints in the console.",
  question: {
    id: "which-prints",
    prompt: "Which line prints `Hi`?",
    options: [
      { id: "a", text: '`console.log("Hi");`', explanation: "Right: console.log writes a line." },
      { id: "b", text: '`print("Hi");`', explanation: "JavaScript has no built-in print function." },
    ],
    correct: ["a"],
  },
  hints: ["…", "…", "…"],
}
```

### Checks

Every check has a `message` shown when it fails. Say what was expected and what was found,
without giving the answer away. Prefer behaviour checks; use `structure` only when the task is
about structure.

| `type`        | Key fields                                                                                                                                                                                                    |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `output`      | `mode` (`equals`, `contains`, `matches`), `expected`, `ignoreWhitespace`, `ignoreCase`                                                                                                                        |
| `value`       | `name` (a path: `title.length`, `list[2].name`), `expected`, `from` (`any`, `export`, `global`), `tolerance`, `file` (read an export of that module), `events` (dom mode: read after these actions), `settle` |
| `call`        | `fn`, `args`, `expected` or `throws` (`name`, `messageIncludes`), `file` (call an export of that module)                                                                                                      |
| `helperCalls` | `helper` plus one of: `sequence` + `order`; `countOf` + `min`/`max`/`exactly`; `predicate` + `args`; optional `events` (dom mode) and `settle`                                                                |
| `dom`         | `selector`, `exists`, `count`, `text` + `textMatch`, `attribute`, `class`, `style`, `prop` (`{ name, equals }`), `events`, `settle`                                                                           |
| `structure`   | `rule` (`contains`, `lacks`), `construct` (`{ is: "loop", kind: "for" }`, `{ is: "declaration", name, kind }`, `methodCall`, `functionCall`, `recursiveCall`, `keyword`), `file`, `within`                    |
| `noHardcode`  | `name`, `mustDeriveFrom`                                                                                                                                                                                      |
| `tests`       | `implementation` (Files), `broken` (Files[]), `brokenLabels` (one per broken entry)                                                                                                                           |
| `custom`      | `name` (registered in `lib/checker/custom/index.ts`), `args`                                                                                                                                                  |
| `storage`     | `key`, one of `equals` / `contains` / `exists`, `json`, `events`, `settle`                                                                                                                                    |

Details worth knowing:

- Declaration kinds are `const`, `let`, `var`, `function` (also `const f = function () {}`),
  `arrow` (`const f = () => …`), `class` and `any`.
- `{ is: "keyword", name }` finds a syntax feature by its spelling. The names the checker knows
  (the validator rejects any other): `var`, `let`, `const`, `function`, `=>`, `async`, `await`
  (also `for await`), `function*` / `generator`, `yield`, `yield*`, `return`; `class`,
  `extends`, `super`, `constructor`, `static` (members and static blocks), `#private` /
  `private` (a `#name` field or method, `obj.#name`, `#name in obj`), `get` / `set` (class and
  object-literal accessors), `this`, `new`; `if`, `else`, `?` / `?:`, `switch`, `case`,
  `default`, `break`, `continue`, `for`, `of`, `in` (`for...in` and the `in` operator), `while`,
  `do`, `try`, `catch`, `finally`, `throw`; `import` (static and dynamic), `export` (named,
  default and `export *`), `?.`, `??`, `...`, `` ` `` / `template`, `typeof`, `instanceof`,
  `delete`, `void`, and any operator by its spelling (`===`, `!==`, `+=`, `++`, `!`, `**`, `??=`).
- `{ is: "functionCall", name: "greet", minCount: 2 }` matches plain calls `greet(...)`, never
  method calls such as `user.greet()` (use `methodCall` for those). `contains` needs at least
  `minCount` calls (default 1); `lacks` passes with fewer than `minCount`. Combine with `within`
  for "call `greet` inside `welcomeAll`" and with `file` to look at one file.
- `helperCalls` predicates: `drawsClosedShape [minLines]`, `usesAtLeastNColors [n]`,
  `circlesAt [[[x, y], ...], radius?]`, `linesConnect [[[x, y], ...]]` (repeat the first point to
  require a closed outline), `travelsWithPenUp [x, y]`, and for `hoist/grid`
  `gridHasPattern [["#.#", ".#."], { "#": "navy" }?]`. Sequence `args` are compared exactly (with
  a tiny tolerance for decimals); leave `args` out to match any arguments.
- `hoist/card` predicates (with `helper: "hoist/card"`): `cardShows [fields, options?]` (the
  last card has these fields with these values, other fields ignored; `{ any: true }` accepts
  any card), `cardFieldMatches ["field", "regex", flags?]` (the text the card shows for that
  field) and `cardRendered [min?]`. See "Patterns" below.
- `value` paths: `title.length`, `name[0]`, `items.length`, `user.address.city`,
  `list[2].name`, `settings["dark mode"]`, `tags.size` (Map and Set). See "Patterns" below.
- Custom checks: `logsTypes [["number", "string"]]` (the console received values of each type,
  as values, so `console.log("2")` is not a number).
- `noHardcode` changes the plain values of `mustDeriveFrom` (`const price = 4;`) and re-runs;
  `name` must change with them. Keep those sources as typed-in numbers or strings.
- `tests` needs `brokenLabels` to say which bug slipped through: "Your tests all passed against
  a cart that never applies discounts." Write each label to complete that sentence.
- `hoist/chart` predicates (with `helper: "hoist/chart"`): `chartShows [data?, options?]` (the
  last chart's data deep-equals `data`, and the options given match; other options are ignored;
  `null` skips the data) and `chartSeries ["bar" | "line" | "any", min?]` (the last chart draws at
  least `min` series). For several series learners write
  `bar(labels, { series: [{ label, values }, …] })` (lib/helpers/README.md, hoist/chart).
- **Form state is visible to `dom` checks.** The page snapshot shows what code set through
  properties: `input.value = "Ada"` appears as `value="Ada"`, `box.checked = true` as `checked`,
  and `selected`, `disabled` and `open` likewise, so `#name[value=""]`, `input[checked]` and
  `attribute: { name: "value", value: "" }` work. For an exact property use `prop`:
  `{ type: "dom", selector: "#name", prop: { name: "value", equals: "" }, events: [...] }`
  reads `element.value` in the page (`equals` may be any JSON value: `true`, `0`, `""`).
- **`storage`** checks a `localStorage` key, after `events` if given (each check starts from a
  fresh run seeded with the exercise's or project's `storage`):
  `{ type: "storage", key: "todos", json: true, contains: { text: "Milk" }, events: [...] }`.
  `exists: false` checks a key is gone; `equals` compares the stored text (or, with `json: true`,
  the parsed value); `contains` is a substring (or, with `json: true`, an array item or object
  keys that match). Without `json`, `equals`/`contains` must be text, since storage holds strings.
- **`value` after events**: `{ type: "value", name: "state.score", expected: 1, events: [{ type:
"click", selector: "#right" }] }` reads the binding after the clicks (dom mode).
- **`call` and `value` in another module** (`file`): by default both see only the entry's
  exports and top-level names (in dom mode, the page's scripts). `{ type: "call", fn: "double",
args: [4], expected: 8, file: "utils.js" }` calls the function `utils.js` exports, and
  `{ type: "value", name: "LIMIT", expected: 10, file: "utils.js" }` reads its export (paths work
  too: `settings.limit`). The module must be one the program loads (imported from the entry,
  directly or indirectly); `./utils.js` and `utils.js` both name it. With `file`, `from` is
  ignored and only exports are visible, so there is no need for a `export * from "./x.js"` script
  in `index.html` or for a reader function in `main.js`. Failures say "there is no function called
  `triple` exported from utils.js", "no export called `MAX` in utils.js" or "there is no file
  called nope.js".
- **`helperCalls` after events** (dom mode): `{ type: "helperCalls", helper: "hoist/api",
countOf: "fetch", exactly: 1, events: [{ type: "click", selector: "#load" }] }` replays the
  clicks on a fresh run and counts every call since the run started (the run's own first, then
  the clicks'). Sequences and predicates work the same way, so a chart redrawn by a click or a
  request sent by a button is checkable without a counter on the page.
- **`settle: false`** (with `events`, on `dom`, `storage`, `value` and `helperCalls`): take the
  snapshot right after the last event instead of letting the page settle. Synchronous handlers
  and already-resolved promise jobs have run; pending timers have not fired, the fake clock has
  not moved and in-flight mock requests are still unanswered. So a click that starts a fetch with
  `delayMs` shows its "Loading…" text under `settle: false` and its result with the default:
  `{ type: "dom", selector: "#status", text: "Loading…", events: [click], settle: false }`. Use it
  with `fakeClock: true` (on the real clock a 0 ms timer may or may not have fired); a `wait`
  event still moves time forward explicitly. `settle: false` without `events` is a schema error.

## Writing checks that give good feedback

A learner who fails a check sees one sentence you wrote, then a "Found:" clause the checker
writes from their own run, for example:

```
The console should show the launch message exactly as written. Found: "ready for launch" (the letters match but some capitals differ).
Every star in the table needs a circle of radius 6 at its position. Found: 2 circles at (0, 110) radius 6, (70, 40) radius 6.
Work total out from price and count. Found: `total` stayed 12 even when `price` changed from 4 to 9 and `count` changed from 3 to 7.
```

So write the first sentence to say **what should be true**, in the learner's words, and let the
checker say what is wrong:

- **Describe the goal, not the check.** "The countdown should print 3, 2 and 1, then the lift-off
  line, each on its own line." beats "Output does not match."
- **Do not give the answer away** beyond what the prompt already says. "Call `width(2)` before the
  first line" is fine when the task text says so; inventing new specifics in the message is not.
- **One idea per check, ordered broad to specific.** The learner sees only the first failing
  check. Put "draw five lines" before "the star should close", and "the stars should be gold"
  and "the lines should be blue" in separate checks.
- **Prefer behaviour over source text** (SPEC 5.7): `output`, `value`, `call`, `helperCalls` and
  `dom` accept any correct solution. Use `structure` only when the task is about structure ("use
  a for loop"), and `noHardcode` when a value must be computed.
- **Use predicates for shapes.** "Draw a closed star" is `drawsClosedShape`, not a list of exact
  calls, so a learner who starts the star elsewhere or adds a stray line still gets a precise
  message. Use exact `sequence` checks when the task names the calls ("call `turn(144)`, then
  `move(40)`"), with `order: "inOrder"` (the default) so unrelated calls in between are allowed.
- **Make the wrong example realistic.** Use the mistake a beginner actually makes (lower-case
  letters, a number in quotes, the lines in the wrong order), and read the message the
  validator prints for it: if it would not help you, rewrite the check's message.
- **Each project task must fail before the step's work is done.** The validator runs every task
  against the step's starting files and rejects a task that already passes there.

## What the validator runs

`npm run validate:content` runs the execution pass in headless Chromium through the `/dev/check`
page of the app, using the same sandbox learners use. It reuses the dev server that is already
running for this folder (or `HOIST_VALIDATE_URL`), or starts one on port 3977 and stops it
afterwards. It verifies, and names the file, item, task or test and failing check of anything
that does not hold:

- every exercise `solution` passes its checks and every `wrongExample` fails;
- a fix exercise's buggy `starter` fails its checks;
- blanks filled with each `answer` give `solution`, and every `accept` spelling passes;
- a predict `answer` equals the real output, and `wrongAnswer` and other options do not;
- every accepted order passes and `wrongOrder` does not;
- each practice step's `filesAfter` passes that step's tasks, the starting files do not, and the
  last step's files equal `solutionFiles`;
- a challenge `solution` and `alternative.code` pass every visible and hidden test, and the
  `starter` does not;
- every runnable example (explain sections, concept steps, choice exercises, glossary terms) runs
  without errors or timeouts.

Before running anything it also checks, without a browser:

- hints, task text, check messages and quiz/choice option text and explanations compile as the
  player's inline Markdown (`code`, **bold**, _emphasis_, `[text](/path)`): every internal link
  resolves, every link starts with `/` or `http(s)://` (anything else shows as plain text), no
  link is broken by a space between `]` and `(` or a missing `)`, and every backtick has its
  partner. Hints that look like code (several lines, ending in `;`, or a single call) are shown
  as code blocks and are skipped. A code-shaped `[a.b](c)` such as `[Symbol.toPrimitive](hint)`
  or `handlers[0](event)` (a target with no `/` or `http`, and a text with a `.` or a `(`) is
  text, not a link, for both the player and the validator; a plain-text link that is not code
  is still reported, with the fix (wrap it in backticks). Issues name the field, e.g.
  `@ sections.3.exercise.hints.1` or `@ quiz.2.options.1.explanation`;
- `value` and `noHardcode` names are valid paths, `structure` keywords are ones the checker
  knows, and hoist/card and hoist/chart predicate args are well formed;
- glossary coverage (a **warning**, not an error): a lesson whose prose uses a glossary term's
  title when neither its `glossary` list nor an earlier lesson's list includes the term. Add the
  slug to `glossary`, or ignore the warning when the word is used in its everyday sense ("type
  the value", "a number of"). Code-like titles (`let`, `length`, `Math`) count only when written
  as code. A term whose title is an everyday word ("Set", "Key") can opt out of this check
  with `commonWord: true` (see "A glossary term");
- internal links (`[text](/path)`, `href="/path"`) in MDX resolve. Links inside inline code
  (`` `<a href="/about">` ``) and fenced code blocks are examples, not links, and are skipped.

### Validating only your part: `--only`

```sh
npm run validate:content -- --only tracks/the-dom/lessons,glossary
npm run validate:content -- --no-exec --only tracks/the-dom/lessons/events
```

`--only` takes comma-separated path prefixes relative to `content/` (a leading `content/` is
accepted). The whole tree is still loaded, so references to other people's work resolve, but:

- errors and warnings are shown only for files whose path starts with one of the prefixes (the
  last lines say how many issues outside the scope were hidden);
- the execution pass runs only for those items, so it is much faster;
- a reference from your files to something that does not exist yet **outside** the prefixes (a
  glossary term, lesson, project, track, or an internal link such as `/reference/closure`) is a
  warning ending in "(outside --only scope)" instead of an error, because someone else may be
  writing it. Inside the prefixes it stays an error, so add `glossary` to `--only` when you
  are writing the terms too;
- the summary table still covers the whole tree, and the exit code counts only errors in scope.

Matching is a plain prefix: `tracks/the-dom` covers the track file, lessons, projects and
challenges; `tracks/the-dom/lessons/events` covers one lesson. A prefix that matches no file is
reported (usually a typo). Run the full `npm run validate:content` before you hand work in.

`npm run glossary:check` is a read-only report of glossary problems across the whole tree:
glossary slugs referenced from lesson `glossary` lists, hints and prose (`/reference/<slug>`
links) that have no term file, and terms whose `lessons` point at lessons that do not exist.

## Patterns

Answers to questions the track 1 authors ran into.

### Two tasks in one step that change the same variable

A step's `filesAfter` must pass every task of that step, so two tasks cannot both use a `value`
check on the same variable: the first task's expected value no longer holds once the second
task is done. Give the first task its own intermediate variable and let the second build on it:

```js
// task 1: "Split the rough note into a list"  -> value check on `list`
const list = roughIngredients.split(",");
// task 2: "Tidy every item"                    -> value check on `ingredients`
const ingredients = list.map((item) => item.trim());
```

The intermediate name is worth teaching anyway: one step, one name. (The recipe-card project's
ingredient step does this.)

### Checking a card on any task

`cardShows` compares only the fields you list, against the **last** `render` call, so every
task can check its own field on the card, not just the step's last task:

```ts
{ type: "helperCalls", helper: "hoist/card", predicate: "cardShows",
  args: [{ serves: 4 }],
  message: "The card should show how many people the soup serves, as a number." }
```

Values are compared deeply (arrays and objects too) with a tiny tolerance for decimals; a
number in quotes fails with "(text, not a number)", and a value that differs only by spaces at
its ends says "(check the spaces at the start and end)". Use `{ any: true }` as a second
argument when the program renders several cards and any of them may match, `cardFieldMatches`
for "starts with a capital"-style rules, and `cardRendered` for "show at least 3 cards".

The card shows leading spaces and line breaks (`white-space: pre-wrap`), so a learner sees the
effect of `trim()` at the start of a value. Spaces at the end of a value still do not show, so
check trimming with `cardShows` or `value`, not by asking the learner to look.

### Checking part of a value

`value` takes a path, so a check can look at exactly what the task is about:

| path                      | what it reads                              |
| ------------------------- | ------------------------------------------ |
| `title.length`            | the length of a string                     |
| `name[0]`                 | the first character of a string            |
| `items.length`            | the length of an array                     |
| `items[2]` (or `items.2`) | an array item                              |
| `user.address.city`       | a nested property                          |
| `list[2].name`            | a property of an array item                |
| `settings["dark mode"]`   | a property whose name is not an identifier |
| `tags.size`               | the size of a Map or Set                   |

If the path stops early, the learner reads what is there instead ("`count` is 5, which has no
`.length`"). Paths only read data: there are no method calls such as `.get(...)` or
`.toUpperCase()`; add a variable in the scaffold if you need one.

### Blanks with alternative answers

The validator fills each `accept` spelling into its blank **with every other blank at its
`answer`**, and that program must pass the checks. So each alternative must work on its own.
Alternatives that only work together (swapping `trim` and `toUpperCase` across two blanks of a
chain) cannot be expressed: list neither, or split the exercise. The player still grades a
learner's blanks by running the checks on the filled-in code, so a learner who writes such a
pair still passes; `accept` only documents and tests spellings you expect.

### Lessons about errors

- Quote error messages exactly as Hoist shows them. Syntax errors use the browser's own
  wording, so Chrome shows `SyntaxError: missing ) after argument list`,
  `SyntaxError: Unexpected identifier 'x'`, `SyntaxError: Invalid or unexpected token` (an
  unclosed quote or a curly quote) and `SyntaxError: Unexpected end of input`. Runtime errors
  read `ReferenceError: x is not defined`, `TypeError: x.y is not a function`,
  `TypeError: Assignment to constant variable.`
- Say that other browsers word the same problem differently (Firefox: `unterminated string
literal`), and teach learners to read the error name, the line and the place rather than the
  exact words.
- A predict exercise compares the `Name: message` line exactly. Prefer runtime errors there
  (their wording is the same in every engine you are likely to validate with); if you predict a
  syntax error, run the validator, which uses Chromium, and quote what it reports.
- Explain examples must run without errors. Show errors in prose, in fix exercises, and in code
  exercises whose starters stop with an error.

### Lock headers, not footers

`readOnly` ranges are line numbers. While a learner types, a locked region moves with the text,
but the editor re-applies the authored line numbers when the learner switches files, changes an
editor setting or reloads the page. A footer below the learner's code would then lock the wrong
lines. Lock only lines above everything the learner writes (a title comment, imports, given
data) and leave scaffold calls at the bottom editable, as the recipe-card project does.

### Order puzzles

- Make every line unique: two identical `}` lines cannot be distinguished, so the learner cannot
  tell which one goes where. Add a short comment (`} // end if`, `} // end for`) or merge the
  closing braces with the line before when that reads naturally.
- Use distractor lines (lines no `accepted` arrangement uses) sparingly: one plausible mistake
  teaches; several turn the puzzle into guessing.
- With `checkIndent: true` the leading spaces of each line in `lines` are the expected
  indentation, so write them exactly as the finished program is indented (two spaces per level).

## A project

`content/tracks/first-steps/projects/star-trail/project.ts`

```ts
import { defineProject, files, mdx } from "@/lib/content/define";

export default defineProject({
  slug: "star-trail",
  track: "first-steps",
  title: "Star trail",
  pitch: "Draw a star with the pen, one line at a time.",
  minutes: 150,
  access: "free",
  concepts: ["function-calls"],
  prerequisites: ["first-steps/printing"],
  mode: "canvas",
  helpers: ["hoist/pen"],
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      summary: "What you will build.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "the-pen",
      title: "The pen",
      summary: "How move and turn work.",
      kind: "concept",
      body: mdx("steps/02-the-pen.mdx"),
      example: {
        files: { "main.js": 'import { move } from "hoist/pen";\nmove(40);\n' },
        mode: "canvas",
      },
    },
    {
      id: "first-line",
      title: "First line",
      summary: "Draw the first line of the star.",
      kind: "practice",
      body: mdx("steps/03-first-line.mdx"),
      tasks: [
        {
          id: "move-and-turn",
          text: "Move the pen forward 50 steps, then turn 144 degrees.",
          checks: [
            {
              type: "helperCalls",
              helper: "hoist/pen",
              sequence: [
                { fn: "move", args: [50] },
                { fn: "turn", args: [144] },
              ],
              message: "The pen should move 50 and then turn 144.",
            },
          ],
          hints: [
            "Import move and turn.",
            "move(distance) then turn(degrees).",
            "move(__); turn(___);",
          ],
        },
      ],
      filesAfter: files("after/03-first-line"),
    },
    {
      id: "recap",
      title: "What you learned",
      summary: "Recap and next steps.",
      kind: "recap",
      body: mdx("steps/04-recap.mdx"),
    },
  ],
  extensions: ["Draw five stars.", "Colour each star.", "Make the star size a parameter."],
});
```

- `filesAfter` is the solution state after a step. Practice steps must declare it; other steps
  inherit it from the step before (or from `initialFiles`). The last step's state must equal
  `solutionFiles`.
- Only concept steps carry an `example`. Only practice steps have `tasks`. A step's example runs
  with the project's `fixtures`, `seed`, `fakeClock`, `helpers` and `storage`, both in the
  validator and in the workspace preview (which, as every visible page, uses the real clock), so
  what the step text describes is what the learner sees.
- `readOnly: [{ file, fromLine, toLine }]` locks scaffold lines in the editor. Lock only lines
  at the top of a file (a header, imports, given data): see "Lock headers, not footers" below.
- `kind: "capstone"` marks a track 11 project: 8 to 12 practice steps (milestones).
- A finished guided project has 12 to 20 steps and 6 to 14 tasks, starts with an intro step and
  ends with a recap step.

## A challenge

`content/tracks/first-steps/challenges/sum-pair.ts`

```ts
import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "sum-pair",
  track: "first-steps",
  title: "Sum a pair",
  difficulty: "easy",
  access: "free",
  concepts: ["functions"],
  statement: "Write `sumPair(a, b)` that returns the sum of two numbers.",
  functionName: "sumPair",
  starter: "function sumPair(a, b) {\n  // your code\n}\n",
  visibleTests: [{ args: [1, 2], expected: 3 }],
  hiddenTests: [{ args: [-1, 1], expected: 0, label: "negatives" }],
  solution: "function sumPair(a, b) {\n  return a + b;\n}\n",
  explanation: "The `+` operator adds two numbers.",
  alternative: {
    code: "const sumPair = (a, b) => a + b;\n",
    note: "An arrow function returns its expression.",
  },
});
```

Tracks 1 to 10 each have 30 challenges: 10 easy, 12 medium, 8 hard (SPEC section 6 asked for 15;
the curriculum expansion of 2026-10-15 doubled every track with the same mix, and gave each track
a third guided project). `lib/content/standards.ts` holds the per-track and site-wide counts.

## A glossary term

`content/glossary/variable.ts`

```ts
import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "variable",
  title: "Variable",
  definition: "A named box that holds a value so you can use it later.",
  example: {
    files: { "main.js": 'const greeting = "Hi";\nconsole.log(greeting);\n' },
    mode: "console",
  },
  mistakes: ["Reading a variable before the line that declares it."],
  lessons: ["first-steps/variables"],
});
```

Optional `commonWord: true` marks a title that is also an everyday word ("Set", "Value"): the
glossary coverage warning then never looks for it in prose. Listing the term in a lesson's
`glossary` still links its first mention as usual.

## A cheat sheet

`content/cheatsheets/first-steps-sheet.ts`

```ts
import { defineCheatSheet, mdx } from "@/lib/content/define";

export default defineCheatSheet({
  slug: "first-steps-sheet",
  track: "first-steps",
  title: "First steps cheat sheet",
  body: mdx("first-steps-sheet.mdx"),
});
```

## Helper libraries in canvas content

Import helpers by name: `import { move, turn, penUp, penDown, goto, circle, color, width } from
"hoist/pen";`. The pen starts in the middle of a 400 x 400 stage at `(0, 0)`, facing up, pen
down, black and 2 px wide; `turn` turns clockwise; `x` grows to the right and `y` upward;
`circle(r)` draws around the pen (only while it is down). The helper sources in `lib/helpers/`
are the reference for every function and its error messages. Checks see each call as
`{ helper, fn, args }` with the arguments the learner passed.

## Fixtures, randomness, time and storage

- `fixtures` declare mock `fetch` responses: `{ method, url, status, body, delayMs, fail, times }`.
  `url` is a path pattern such as `/tides/*`; requests resolve against `https://api.hoist.test/`.
- `seed` fixes `Math.random` during checks and in the preview (the learner sees the same
  shuffle the checks use). `fakeClock: true` makes timers and `Date` controllable in **checks**
  (a `wait` event advances time instantly), so checks are repeatable. The visible preview of a
  dom or canvas exercise or project always runs on the real clock, so countdowns tick and
  flipped cards turn back while the learner watches; console output keeps the fake clock so it
  matches the checks.
- `storage` (exercises and projects): what `localStorage` holds when every check run starts, as
  if an earlier visit had saved it, e.g. `storage: { todos: '[{"text":"Milk","done":false}]' }`.
  Use it to check restore-on-load without "uncomment this line to play an earlier visit".
  The first preview run starts from it too.
- `storageKey`: the preview keeps `localStorage` between runs under this key, per learner, so
  pressing Run again shows what the code saved (no need to reload the tab). Projects always do
  this (default key: the project slug); exercises only when they set `storageKey`. Checks never
  see the learner's saved storage: they always start from `storage`.

A working example of each kind (track, lesson, project, challenge, term, cheat sheet) lives in
`tests/fixtures/content/` and is loaded by `tests/unit/content-loader.test.ts`. Validate it with
`npx tsx scripts/validate-content.ts --root tests/fixtures/content --skip-standards`.
