# Writing Hoist content

Everything a learner reads or runs lives in this folder as typed files. Adding a lesson, project,
challenge or glossary term never needs a change to application code. The schemas in
`lib/content/schemas.ts` are the source of truth for every field; this guide shows how to use them.

Run `npm run validate:content` after every change. It checks schemas, references, internal links
and the SPEC section 6 standards, and tells you the file and field of every problem.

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
optional `wrongExample`, `fixtures`, `seed`, `fakeClock` and `entry`.

| `type`    | Extra fields                                                                  | Passes when                               |
| --------- | ----------------------------------------------------------------------------- | ----------------------------------------- |
| `code`    | `checks` (1+)                                                                 | every check passes                        |
| `fix`     | `checks` (1+); `starter` holds the bug                                        | every check passes                        |
| `predict` | `answer`, `answerMode` (`"type"` or `"choose"` with `options`), `wrongAnswer` | the answer matches the real output        |
| `order`   | `lines`, `accepted` (index arrays), `checkIndent`, `wrongOrder`               | the order matches an accepted arrangement |
| `choice`  | `question` (`options` each with an `explanation`, `correct` ids, `multi`)     | exact match of selected ids               |
| `blanks`  | `blanks` (`id`, `answer`, `accept`), `checks`; `starter` has `{{id}}` markers | the filled-in code passes the checks      |

### Checks

Every check has a `message` shown when it fails. Say what was expected and what was found,
without giving the answer away. Prefer behaviour checks; use `structure` only when the task is
about structure.

| `type`        | Key fields                                                                                                                                                                 |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `output`      | `mode` (`equals`, `contains`, `matches`), `expected`, `ignoreWhitespace`, `ignoreCase`                                                                                     |
| `value`       | `name`, `expected`, `from` (`any`, `export`, `global`), `tolerance`                                                                                                        |
| `call`        | `fn`, `args`, `expected` or `throws` (`name`, `messageIncludes`)                                                                                                           |
| `helperCalls` | `helper` plus one of: `sequence` + `order`; `countOf` + `min`/`max`/`exactly`; `predicate` + `args`                                                                        |
| `dom`         | `selector`, `exists`, `count`, `text` + `textMatch`, `attribute`, `class`, `style`, `events`                                                                               |
| `structure`   | `rule` (`contains`, `lacks`), `construct` (`{ is: "loop", kind: "for" }`, `{ is: "declaration", name, kind }`, `methodCall`, `recursiveCall`, `keyword`), `file`, `within` |
| `noHardcode`  | `name`, `mustDeriveFrom`                                                                                                                                                   |
| `tests`       | `implementation` (Files), `broken` (Files[])                                                                                                                               |
| `custom`      | `name` (registered in `lib/checker/custom/index.ts`), `args`                                                                                                               |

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
- Only concept steps carry an `example`. Only practice steps have `tasks`.
- `readOnly: [{ file, fromLine, toLine }]` locks scaffold lines in the editor.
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

Tracks 1 to 10 each have 15 challenges: 5 easy, 6 medium, 4 hard.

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

## Fixtures, randomness and time

- `fixtures` declare mock `fetch` responses: `{ method, url, status, body, delayMs, fail, times }`.
  `url` is a path pattern such as `/tides/*`; requests resolve against `https://api.hoist.test/`.
- `seed` fixes `Math.random` during checks. `fakeClock: true` makes timers and `Date` controllable
  so checks are repeatable.

A working example of each kind (track, lesson, project, challenge, term, cheat sheet) lives in
`tests/fixtures/content/` and is loaded by `tests/unit/content-loader.test.ts`. Validate it with
`npx tsx scripts/validate-content.ts --root tests/fixtures/content --skip-standards`.
