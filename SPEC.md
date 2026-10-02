# Hoist — Build Specification

JavaScript learning platform. "Hoist" is a working name. This file is the single source of truth for every engineer and agent working on the repository. Read it fully before touching code.

---

## 1. Role and working rules

You are building **Hoist**, a web app that teaches JavaScript from zero to job-ready. Build the complete product described here, not a demo.

- Work through the milestones in section 9 in order. Finish and verify each one before starting the next.
- Keep a `PROGRESS.md` at the repo root. After every milestone, record what shipped, what was verified, and what is open.
- Run the type checker, linter, unit tests and content validator before you call any milestone done. Fix what fails.
- When the spec is silent, choose the simplest option that fits the section 3 principles and log the decision in `DECISIONS.md`. Do not stop to ask.
- Write all lesson content yourself, in original words. Do not copy text, code samples, names, artwork or branding from any existing site, including the reference product.
- No placeholder content. Every lesson, exercise, quiz question and project listed in section 6 must be fully written and must pass its own tests.
- No paid services, API keys or accounts are needed for the core app. It must run with `npm install && npm run dev`.

---

## 2. Reference research: what Codembark does

The reference product is Codembark (codembark.com), a Python-only site that teaches through guided projects running in the browser. Match its feature set, then exceed it as section 3 describes. Use these notes for feature parity only; do not reproduce its wording, projects or look.

Research limit: the site renders client-side, so only its public marketing, project-overview, pricing and legal pages could be read. Rows marked "inferred" are reasoned from the public pages.

| Area | What the reference does | Basis |
|---|---|---|
| Positioning | Learn by building. Visitors write real code within seconds, with no account. Aimed at students, professionals, hobbyists and AI-assisted coders. | Home |
| Language | Python only, executed in the browser with nothing to install. | Home |
| Content types | Lessons and guided projects, grouped under a course label such as "Python fundamentals". | Project page |
| Project overview page | Shows course label, free or Pro badge, estimated time (about 3 hours), step count (15 to 17), task count (6 to 10), concept tags, a one-paragraph pitch, a preview image, and a numbered "what you'll do" list with a summary per step. | Project pages |
| Step structure | Every project follows one arc: welcome, what you will learn, what you are building (run a finished example), then alternating concept steps and practice steps, then a recap and next-step ideas. | Project pages |
| Tasks | Practice steps hold 1 to 3 small tasks each. Learners write code and the site checks it in the browser. | Project pages |
| Visual preview | Code drives a live visual result. One project moves a character with a small drawing helper module; another renders a ticket from string variables. Each task visibly changes the preview. | Project pages |
| Guest progress | Progress saves on the device without an account. A free account can be created later to keep it. | Project page |
| Accounts | Email sign-up and log-in pages. Sign-up accepts a redirect parameter that returns the user to where they were. | Sign up, Log in |
| Pricing | One plan, billed yearly at $199. It unlocks every Pro lesson, project, task and workspace at once. 14-day refund window. Renewal is managed, paused or cancelled from settings. | Pricing |
| Payments | A third-party merchant of record handles checkout and refunds. | Refund policy |
| Legal pages | Privacy policy, terms and refund policy. | Privacy, Terms |
| URL scheme | `/projects/{id}/{slug}`, `/pricing`, `/login`, `/signup?redirect=`, `/privacy`, `/terms`, `/refund`. | Observed URLs |
| Workspace layout | Inferred: instructions, a code editor, and a preview pane side by side, with a run or check action and per-task pass or fail feedback. | Inferred |
| Per-user workspaces | Inferred: each project keeps the learner's own saved code. | Inferred from Pricing |

---

## 3. Product vision

Hoist teaches JavaScript by having learners build visible things in the browser, one small checked task at a time. It keeps the reference's strengths (instant start, guided projects, live preview) and adds a full curriculum, more practice modes and tools for understanding how code runs.

### Principles

- **Code within 30 seconds.** The landing page has a working editor. Nothing requires an account.
- **Every task has a visible result.** Code changes a canvas, a page, or console output the learner can see.
- **Small steps, checked automatically.** A task takes 1 to 5 minutes and gives specific feedback, never a bare "wrong".
- **Teach the mental model.** Learners can step through code and watch variables, the call stack and the event loop.
- **Local first.** Guest progress lives on the device and merges into an account on sign-up.
- **Original throughout.** All projects, helper libraries, copy and visuals are new.

### Where Hoist goes beyond the reference

| Area | Reference | Hoist |
|---|---|---|
| Scope | One fundamentals course visible | 11 tracks from first line of code to algorithms and capstones |
| Volume | A handful of projects visible | 91 lessons, 29 guided projects, 150 challenges, a quiz per lesson |
| Practice modes | Lessons and guided projects | Adds challenges, predict-the-output, fix-the-bug, code-ordering puzzles, quizzes and spaced review |
| Understanding | Preview only | Step-through visualizer for variables, call stack and event loop |
| Help | Not visible | Three-level hints, plain-language error explanations, solution reveal with walkthrough |
| Free coding | Not visible | Playground with console, DOM preview and shareable links |
| Reference | Not visible | Searchable glossary and cheat sheets linked from every lesson |
| Motivation | Not visible | Skill map, XP, streaks, daily goal, completion certificates |
| Reach | Not visible | Keyboard accessible, screen-reader labelled, mobile layout, light and dark themes, offline after first load |

### Out of scope

- **Payment processing.** Content carries a free or pro access flag and an entitlement check, but `BILLING_ENABLED` defaults to false and everything is open. Build the pricing page and the gate, not a checkout.
- **Server-side code execution.** All learner code runs in the browser.
- **Node.js, frameworks (React and others) and TypeScript lessons.** The content format must allow them later.
- **Social features, forums and comments.**
- **An AI tutor.** Leave a clearly named extension point in the hint panel, switched off.

---

## 4. Tech stack and architecture

One Next.js app holds the site, the API and the content. Learner code never reaches the server; it runs in a browser sandbox.

### Stack (use the current stable release of each)

| Concern | Choice |
|---|---|
| Framework | Next.js App Router, React, TypeScript in strict mode |
| Styling | Tailwind CSS with design tokens as CSS variables; Radix UI primitives for dialogs, tabs, tooltips and menus |
| Editor | CodeMirror 6 with JavaScript, HTML and CSS language packs |
| Parsing | acorn, acorn-walk, astring for structure checks, loop guards and tracing |
| Content | MDX for prose, TypeScript modules for metadata, Zod schemas for validation |
| Database | SQLite through Drizzle ORM and better-sqlite3; the file lives at `./data/hoist.db` |
| Auth | Email and password, argon2id hashing, server-side sessions in an httpOnly SameSite=Lax cookie |
| Client state | Zustand for the workspace; IndexedDB (through idb-keyval) for guest progress and saved code |
| Search | MiniSearch index generated at build time |
| Tests | Vitest and Testing Library for units; Playwright for end-to-end |
| Tooling | npm, ESLint, Prettier |
| Fonts | Self-hosted through @fontsource; no runtime calls to third-party hosts |

### Repository layout

```
hoist/
  app/                     Next.js routes (section 5)
  components/              UI components
    workspace/             editor, preview, console, instructions, task list
    visualizer/            step-through tracer UI
  content/
    tracks/<track>/track.ts
    tracks/<track>/lessons/<lesson>/      lesson.mdx, exercises.ts, quiz.ts
    tracks/<track>/projects/<project>/    project.ts, steps/*.mdx, files/, solution/
    tracks/<track>/challenges/<id>.ts
    glossary/*.mdx
    cheatsheets/*.mdx
  lib/
    runner/                sandbox, worker, module linker, loop guard
    checker/               check types and feedback
    tracer/                instrumentation and snapshot replay
    helpers/               learner-facing libraries (pen, grid, mock fetch)
    content/               loaders, schemas, validator
    progress/              local store, sync, XP, streaks, review scheduling
    auth/ db/
  scripts/                 validate-content.ts, build-search-index.ts
  tests/                   unit and e2e
  docs/                    engineering upskilling material (junior -> senior)
  PROGRESS.md  DECISIONS.md  README.md  SPEC.md
```

### Code runner

The runner takes a set of files and a mode, executes them, and streams back console output, errors and check results.

- `console` mode runs in a Web Worker. The host terminates the worker after 5 seconds and reports a timeout.
- `dom` and `canvas` modes run in an `<iframe sandbox="allow-scripts">` built from `srcdoc`, never with `allow-same-origin`. A strict Content-Security-Policy inside the frame blocks all network access.
- Before any run, pass the code through a loop guard: an AST transform that makes every loop throw a friendly error once it has run for 3 seconds.
- Support multi-file projects with `import` and `export`. Link modules by rewriting specifiers to blob URLs in dependency order. Expose helper libraries under bare names such as `hoist/pen`.
- Capture `console.log`, `warn`, `error` and `table`, with rich rendering of objects and arrays. Map error line numbers back to the learner's source.
- Replace `fetch` inside the sandbox with a mock that serves fixtures declared by the lesson, with configurable delay and failure. No real requests leave the sandbox.
- `prompt`, `alert` and `confirm` are not available. Early lessons use editable constants; later lessons use DOM inputs.
- Talk to the host only through `postMessage` with a typed, versioned message protocol. Validate every message.
- Debounce live preview by 400 ms in dom and canvas modes. console mode runs on demand with Ctrl or Cmd + Enter.

### Learner-facing helper libraries

Write these from scratch. Each records its calls so the checker can assert on them.

- `hoist/pen`: a small drawing tool on a canvas grid. Functions: `move`, `turn`, `penUp`, `penDown`, `color`, `width`, `goto`, `circle`, `fill`. Draws with a short animation and can replay.
- `hoist/grid`: a coloured cell grid for loop and array lessons. Functions: `setCell`, `getCell`, `clear`, `size`.
- `hoist/card`: renders a styled card from a plain object, for string and object lessons.
- `hoist/chart`: bar and line charts from arrays, for data lessons.
- `hoist/api`: fixture-backed endpoints for async lessons, reached through the mock fetch.

---

## 5. Feature specification

Build every route and system below. Guests can use everything that is marked free without signing in.

### 5.1 Routes

| Route | Purpose |
|---|---|
| `/` | Landing page with a live editor |
| `/learn` | Skill map of all tracks |
| `/tracks/[track]` | Track overview: lessons, projects, challenges, progress |
| `/lessons/[track]/[lesson]` | Lesson player |
| `/projects` | Project catalogue with filters |
| `/projects/[project]` | Project overview page |
| `/projects/[project]/build` | Project workspace |
| `/challenges` and `/challenges/[id]` | Challenge list and solver |
| `/playground` | Free-form editor with shareable links |
| `/review` | Spaced review session |
| `/reference` and `/reference/[term]` | Glossary and cheat sheets |
| `/dashboard` | Progress, streak, XP, continue-where-you-left-off |
| `/certificates/[id]` | Public, printable certificate |
| `/login`, `/signup`, `/settings` | Accounts; both auth pages honour `?redirect=` |
| `/pricing`, `/privacy`, `/terms` | Plan page and legal pages |

### 5.2 Landing page

- Headline, one-sentence pitch and a working `hoist/pen` editor above the fold. Editing the code redraws the canvas at once.
- A three-task mini tutorial runs in that editor, with real checks. Finishing it offers the first project.
- Below: how it works (three points), the track list with counts, three featured projects, a visualizer demo, and a final call to action.
- No sign-up wall anywhere on this page.

### 5.3 Skill map and track pages

- `/learn` shows tracks as a connected path in recommended order, each with a progress ring. Nothing is locked by order; learners may jump ahead.
- A short placement quiz (12 questions) recommends a starting track. It is optional and skippable.
- A track page lists lessons, projects and challenges in order, with time estimates, completion state and a "continue" button.

### 5.4 Lesson player

A lesson is a sequence of short sections. Each section pairs prose with one interactive element.

- Layout: prose on the left, editor and output on the right. On mobile these become tabs.
- Section types: explanation with a runnable example, coding exercise, predict-the-output, fix-the-bug, code-ordering puzzle, multiple-choice question.
- Runnable examples are editable and have a reset button. A "visualize" button opens the example in the tracer.
- A progress bar shows sections completed. Sections unlock in order within a lesson, but completed ones stay reachable.
- Glossary terms in prose show a definition on hover or focus and link to `/reference`.
- The lesson ends with a 5-question quiz, a recap card, and links to the next lesson and a matching project.

### 5.5 Project overview page

Mirror the reference's overview structure with original content.

- Track label, free or Pro badge, estimated time, step count, task count, concept tags.
- A one-paragraph pitch and an animated preview of the finished result, rendered live from the solution files.
- A numbered list of every step with its one-line summary and task count. Mark the learner's next step.
- Prerequisite lessons, with completion ticks.
- A start or continue button. A line stating that progress saves on this device and an account keeps it.
- Static generation and full metadata (title, description, Open Graph image) for each project.

### 5.6 Project workspace

Three resizable panes: instructions, editor, result.

- Instructions pane: the current step's prose, its tasks as a checklist, a hints control, and previous or next step buttons. A step drawer lists all steps with completion state.
- Editor pane: file tabs for multi-file projects, read-only regions for scaffold code where the step declares them, format-on-demand, undo history kept per file.
- Result pane: tabs for Preview, Console and Tests. Preview shows the canvas or page. Tests shows each check with pass or fail.
- Every project uses the same arc: welcome, what you will learn, what you are building (the finished version, runnable), alternating concept and practice steps, what you learned, next steps.
- Concept steps have no tasks. They carry a small runnable example that does not touch the learner's project files.
- "Check" runs the current task's checks. Passing ticks the task, awards XP and plays a brief, quiet animation. Passing the last task enables the next step.
- Code saves automatically on every change, per project and per file. "Reset step" restores the files to that step's starting point after a confirmation.
- "Compare with solution" opens a side-by-side diff. It unlocks after the step is passed or the solution is revealed.
- The finish screen shows the result full-size, XP earned, concepts practised, three extension ideas, and a link to share the result through the playground.

### 5.7 Checking and feedback

- A task passes only when all of its checks pass. Show the first failing check's message; keep the rest collapsed.
- Each check carries its own failure message that says what was expected and what was found, without giving the answer.
- Accept any correct solution. Prefer behaviour checks (output, return values, recorded helper calls, DOM state) over matching source text.
- Use structure checks only where the task is about structure, such as "use a for loop".
- Run checks in the sandbox against a fresh execution, never against the live preview's state.
- After three failed attempts on one task, surface the hint control more prominently.

### 5.8 Hints, error help and solutions

- Each task has three hints: a nudge, a concept reminder with a link to the lesson, and a near-solution with blanks. They reveal one at a time.
- Hints cost nothing. Revealing the full solution halves that task's XP and is recorded.
- Runtime and syntax errors show the original message plus a plain-language explanation, the likely cause, and the offending line highlighted in the editor.
- Ship explanations for at least 25 common errors. Include: undefined variable, calling a non-function, reading a property of undefined or null, reassigning a const, use before declaration, redeclaration, unexpected token, missing bracket or quote, unexpected end of input, not iterable, stack overflow, unhandled promise rejection, and loop timeout.
- The hint panel exposes an `AssistantProvider` interface with a no-op default. This is the off-by-default extension point for a future AI tutor.

### 5.9 Challenges

- Standalone problems, tagged by track, concept and difficulty (easy, medium, hard).
- Each has a statement, examples, a starter function, visible tests and hidden tests. Results list each test with input, expected and actual values.
- After passing, show the reference solution with a short explanation and one alternative approach.
- The list filters by track, concept, difficulty and status, and offers one "daily challenge" chosen deterministically from the date.

### 5.10 Exercise types

| Type | Learner action | Passing rule |
|---|---|---|
| Code | Write or complete code | All checks pass |
| Predict the output | Read code, type or choose what it logs, then run it | Answer matches the real output |
| Fix the bug | Repair broken code | All checks pass |
| Code ordering | Drag shuffled lines into order, with indentation where it matters | Order matches an accepted arrangement |
| Multiple choice | Pick one or several answers | Exact match; every option has its own explanation |
| Fill the blanks | Complete gaps in a snippet | Resulting code passes checks |

All types must work by keyboard alone, including code ordering.

### 5.11 Step-through visualizer

The visualizer runs code once with tracing, then replays the recording.

- Instrument synchronous code with an AST transform that records a snapshot per statement: line, variables per scope, call stack and console output so far. Cap at 2,000 steps with a clear message.
- Controls: step forward, step back, play, pause, speed, and a scrubber. The current line is highlighted in the editor.
- Panels: variables grouped by scope with changed values flashed; call stack as stacked frames; console.
- Memory view: draw objects and arrays as boxes with arrows from the variables that reference them, so shared references and mutation are visible.
- Event loop view for async lessons: patch `setTimeout`, `queueMicrotask` and promise callbacks in the sandbox to log scheduling and execution. Replay the log as animated call stack, microtask queue and task queue.
- Available from lesson examples, the playground, and challenges. Closures, recursion, references and async lessons embed it with prepared examples.

### 5.12 Playground

- Modes: console, page (HTML, CSS, JS tabs), and canvas with the helper libraries.
- Share by link. Encode the files compressed in the URL fragment so sharing needs no server and no account.
- Signed-in users can save named snippets; guests keep them on the device.
- Templates: blank, pen drawing, DOM starter, fetch with mock data.

### 5.13 Spaced review

- Completing a lesson adds its quiz questions and predict-the-output exercises to the learner's review deck.
- Schedule with five boxes at 1, 3, 7, 14 and 30 days. A correct answer moves a card up one box; a wrong answer returns it to the first.
- `/review` serves up to 15 due cards per session and ends with a summary and links to the lessons behind any misses.
- The dashboard shows the number of cards due today.

### 5.14 Reference and search

- Glossary: at least 150 terms, each with a definition, a runnable example, common mistakes, and links to lessons that teach it.
- Cheat sheets: one per track, printable.
- Global search opens with Ctrl or Cmd + K and covers lessons, projects, challenges, glossary terms and cheat sheets. Results are grouped by type and fully keyboard navigable.

### 5.15 Progress, XP, streaks and certificates

- XP: task 10, lesson completed 50, project completed 200, challenge 20, 40 or 80 by difficulty, quiz answer 5, review card 2.
- Levels follow a published curve; show level and progress to the next on the dashboard.
- A day counts toward the streak when the learner completes at least one task, exercise or review card, in their local time zone. A 7-day streak earns one streak freeze, to a maximum of two.
- Daily goal: the learner chooses 10, 20 or 40 minutes. Show it as a ring.
- Dashboard: continue card, streak, XP and level, daily goal, due reviews, track progress, a 12-week activity grid, recent achievements.
- Achievements: at least 20, tied to real milestones such as first project, first hard challenge and a 30-day streak.
- Certificate: issued when every lesson and project in a track is complete. It shows name, track, date and a unique id, and prints cleanly on one page. Signed-in users only.

### 5.16 Accounts and sync

- Sign up with email, password and display name. Enforce a 10-character minimum and check against a small common-password list.
- Log in, log out, change password, delete account with all data. Rate-limit auth routes and check the Origin header on mutations.
- Password reset: generate a single-use token and, in development, log the reset link to the server console. Put delivery behind a `Mailer` interface.
- On sign-up or log-in, merge guest progress into the account: union of completions, highest XP per item, most recently edited code per file.
- Signed-in progress and saved code sync to the server on change, debounced, with an offline queue that replays in order.
- Settings: profile, theme, editor font size, tab width, key bindings (default or Vim), reduced motion, daily goal, data export as JSON, plan status.

### 5.17 Access gating and pricing

- Every lesson, project and challenge has `access: "free" | "pro"`. Mark the whole first track and one project in each later track as free.
- With `BILLING_ENABLED=false` (the default), all content is open and Pro badges are hidden.
- With it true, Pro items show a badge and a lock screen pointing to `/pricing`. Entitlement reads a `plan` field on the user. Provide a seed script that grants Pro to a user.
- `/pricing` presents one plan that unlocks everything, with price and guarantee terms read from a config file. The checkout button calls a `BillingProvider` interface whose default shows "billing is not configured".

### 5.18 Accessibility, mobile and offline

- Meet WCAG 2.2 AA: visible focus, labelled controls, contrast, no keyboard traps. The editor must offer an escape from Tab capture and say so.
- Canvas previews carry a text description generated from the recorded helper calls. Console output is a live region.
- Honour `prefers-reduced-motion` and the in-app setting.
- Below 900 px, the workspace becomes tabs (Instructions, Code, Result) with a sticky Check button. Everything works down to 360 px wide.
- A service worker caches the app shell and any content already visited, so lessons in progress keep working offline.

### 5.19 Legal pages

Write short, original privacy and terms pages that describe what this app actually stores. Head each with a notice that it needs legal review before public launch.

---

## 6. Curriculum

Write 11 tracks: 91 lessons, 29 guided projects and 150 challenges. Tracks 1 to 10 each also get 15 challenges (5 easy, 6 medium, 4 hard) and one cheat sheet.

| # | Track | Lessons | Guided projects |
|---|---|---|---|
| 1 | First steps (all free) | 1. What a program is and how JavaScript runs; 2. Printing with console.log; 3. Values and types; 4. Variables with let and const; 5. Numbers and arithmetic; 6. Strings and template literals; 7. Calling functions and passing arguments; 8. Reading error messages | **Constellation map**: draw star patterns with hoist/pen (imports, calls, arguments, order). **Recipe card**: turn rough text into a tidy card (string methods, slicing, formatting) |
| 2 | Decisions and loops | 1. Booleans and comparisons; 2. if, else if, else; 3. Logical operators; 4. Truthy and falsy; 5. switch and the conditional operator; 6. while loops; 7. for loops; 8. break and continue; 9. Nested loops; 10. Tracing loops by hand | **Pixel quilt**: pattern a grid with loops and conditions. **Crossing signal**: drive a signal through its states. **Dice race**: simulate a race with while and random rolls |
| 3 | Functions | 1. Declaring and calling; 2. Parameters and return values; 3. Scope and the scope chain; 4. Function expressions and arrows; 5. Default and rest parameters; 6. Callbacks and higher-order functions; 7. Closures; 8. Recursion; 9. Pure functions and side effects | **Bill splitter**: small functions that compose. **Password strength meter**: rule functions and a score. **Fractal tree**: recursion drawn with the pen |
| 4 | Arrays and objects | 1. Creating and indexing arrays; 2. Adding, removing, changing items; 3. Looping with for...of; 4. map, filter, find; 5. reduce; 6. Sorting and searching; 7. Objects: properties and methods; 8. Nested data and references; 9. Destructuring, spread, rest; 10. Map and Set; 11. JSON | **Playlist manager**: queue, reorder, total durations. **Stock room report**: group, sum and sort records. **Rainfall chart**: shape data for hoist/chart |
| 5 | The DOM | 1. The page as a tree; 2. Selecting elements; 3. Text, attributes, classes; 4. Creating and removing elements; 5. Events and listeners; 6. Forms and validation; 7. Bubbling and delegation; 8. Timers and animation frames; 9. Saving data with localStorage; 10. Rendering from state | **Colour mixer**: sliders drive styles. **To-do list**: add, complete, delete, persist. **Flashcard quiz**: state, timer, score. **Memory match**: a full card game |
| 6 | Asynchronous JavaScript | 1. Call stack and event loop; 2. Timers and callbacks; 3. Promises; 4. Chaining and error handling; 5. async and await; 6. Fetching data; 7. Promise.all, allSettled, race; 8. Loading states, retries, cancellation | **Tide table**: load, show and handle failures from a mock API. **City type-ahead**: debounce and cancel stale requests |
| 7 | Objects in depth and classes | 1. this and how it is set; 2. Prototypes and the chain; 3. Classes and constructors; 4. Methods, getters, setters; 5. Inheritance and super; 6. Private fields and statics; 7. Composition over inheritance; 8. Immutability and copying | **Library desk**: model loans with classes. **Particle fountain**: animated objects on a canvas |
| 8 | Modern JavaScript and modules | 1. import and export; 2. Optional chaining and nullish coalescing; 3. Iterators and generators; 4. Symbols and protocols; 5. Regular expressions; 6. Dates, numbers and Intl; 7. Error types and custom errors; 8. Tagged templates; 9. Structuring a multi-file program | **Mini markdown renderer**: regular expressions across modules. **Expense tracker**: a multi-file app with formatting and storage |
| 9 | Debugging, testing and clean code | 1. A method for debugging; 2. Reading stack traces; 3. Writing first tests; 4. Test-driven development; 5. Naming and readability; 6. Refactoring safely; 7. Validation and defensive code; 8. Performance and big-O | **Test the cart**: write tests that catch planted bugs. **Rescue the script**: refactor messy code while tests stay green |
| 10 | Algorithms and data structures | 1. A problem-solving method; 2. String and array patterns; 3. Two pointers and sliding windows; 4. Hash maps for counting and lookup; 5. Stacks and queues; 6. Linked lists; 7. Recursion and backtracking; 8. Sorting algorithms; 9. Binary search; 10. Trees and graphs | **Sorting visualizer**: animate three sorts. **Maze solver**: breadth-first search on a grid |
| 11 | Capstones | No lessons | **Snake**, **Kanban board**, **Budget dashboard**, **Typing trainer** |

### Content standards

- **Lesson:** 5 to 8 sections, 600 to 1,000 words of prose, at least 3 coding exercises, 1 predict-the-output, 1 fix-the-bug, and a 5-question quiz. Target 20 to 30 minutes.
- **Guided project:** 12 to 20 steps and 6 to 14 tasks, following the arc in section 5.6. Target 2 to 4 hours. Every task changes something the learner can see.
- **Capstone:** 8 to 12 milestones that state requirements and acceptance checks, with scaffolding but no line-by-line instructions.
- A project uses only concepts from its own and earlier tracks. List its prerequisite lessons.
- **Voice:** second person, plain words, short sentences. Define each term on first use and add it to the glossary. No jokes that depend on culture or idiom.
- Teach modern JavaScript: `const` by default, `let` when needed, never `var` except in the lesson that explains it. Strict equality throughout.
- Every exercise, task and challenge ships with a reference solution that passes its checks, and at least one plausible wrong answer that fails with a helpful message.
- Where a task involves randomness or time, seed `Math.random` and fake the clock during checks so results are repeatable.
- In the sandbox, back `localStorage` with a per-project shim, since the frame has no origin of its own.
- "Test the cart" checks the learner's tests by running them against a correct implementation and several broken ones.

---

## 7. Content format and data model

Content lives in the repository as typed files, validated at build time. Adding a lesson or project must never require touching application code.

### Content types

Define these as Zod schemas in `lib/content/schemas.ts` and infer the TypeScript types from them.

```ts
type Access = "free" | "pro";
type RunMode = "console" | "dom" | "canvas";
type Files = Record<string, string>;          // path -> source

interface Track {
  slug: string; title: string; order: number;
  summary: string; outcomes: string[];
  lessons: string[]; projects: string[];      // ordered slugs
}

interface Lesson {
  slug: string; track: string; title: string; summary: string;
  minutes: number; access: Access; concepts: string[];
  glossary: string[];                          // term slugs introduced
  sections: Section[]; quiz: Question[];
}

type Section =
  | { kind: "explain"; body: MDX; example?: { files: Files; mode: RunMode; visualize?: boolean } }
  | { kind: "exercise"; exercise: Exercise };

interface Exercise {
  id: string;
  type: "code" | "predict" | "fix" | "order" | "choice" | "blanks";
  prompt: MDX; mode: RunMode;
  starter: Files; solution: Files;
  wrongExample?: Files;                        // must fail with a useful message
  checks: Check[]; hints: [string, string, string];
  fixtures?: Fixture[];                        // mock fetch responses
  seed?: number;                               // for Math.random
}

interface Project {
  slug: string; track: string; title: string; pitch: string;
  minutes: number; access: Access; concepts: string[];
  prerequisites: string[];                     // lesson slugs
  mode: RunMode; helpers: string[];            // e.g. ["hoist/pen"]
  initialFiles: Files; solutionFiles: Files;
  steps: Step[]; extensions: [string, string, string];
}

interface Step {
  id: string; title: string; summary: string;
  kind: "intro" | "concept" | "practice" | "recap";
  body: MDX;
  example?: { files: Files; mode: RunMode };   // concept steps only
  tasks: Task[];                               // empty unless practice
  filesAfter: Files;                           // solution state after this step
  readOnly?: { file: string; fromLine: number; toLine: number }[];
}

interface Task { id: string; text: string; checks: Check[]; hints: [string, string, string]; }

interface Challenge {
  id: string; track: string; title: string;
  difficulty: "easy" | "medium" | "hard"; concepts: string[];
  statement: MDX; functionName: string; starter: string;
  visibleTests: Case[]; hiddenTests: Case[];
  solution: string; explanation: MDX; alternative: { code: string; note: string };
}

interface Case { args: unknown[]; expected: unknown; label?: string; }
```

### Check types

Every check has a message shown on failure. Implement each as a pure function over a run result.

| Check | Passes when |
|---|---|
| `output` | Console output equals, contains or matches a pattern; option to ignore whitespace and case |
| `value` | A named top-level variable or export deep-equals an expected value |
| `call` | Calling a learner function with given arguments returns the expected value or throws the expected error |
| `helperCalls` | The recorded calls to a helper library match a sequence or satisfy a predicate (for example, four move calls) |
| `dom` | A selector exists, has given text, attribute, class or computed style, optionally after scripted events (click, input, key) |
| `structure` | The AST contains or lacks a construct: a declaration by name and kind, a loop, a method call, a recursive call |
| `noHardcode` | A value is derived from named variables instead of typed as a literal |
| `tests` | Learner-written tests pass against a correct implementation and fail against each listed broken one |
| `custom` | A named function in `lib/checker/custom/` returns pass; use sparingly |

### Content validator

`npm run validate:content` must fail the build on any of these.

- A file fails its schema, or a slug, prerequisite, glossary term or internal link does not resolve.
- A reference solution fails any of its own checks, or a `wrongExample` passes.
- A project step's `filesAfter` fails that step's tasks, or the final `filesAfter` differs from `solutionFiles`.
- A challenge solution fails a visible or hidden test.
- A lesson, project or track falls short of the counts in section 6.
- Any runnable example throws or times out.

Run the solutions in a headless browser through Playwright so validation uses the same sandbox as learners do.

### Database tables

| Table | Columns |
|---|---|
| `users` | id, email (unique), password_hash, display_name, plan, settings (JSON), created_at |
| `sessions` | id, user_id, expires_at, created_at |
| `password_resets` | token_hash, user_id, expires_at, used_at |
| `completions` | user_id, item_type, item_id, xp, solution_revealed, completed_at; unique on user, type, item |
| `saved_code` | user_id, scope (project, exercise, challenge, snippet), scope_id, files (JSON), step_id, updated_at |
| `review_cards` | user_id, card_id, box, due_on, last_result |
| `activity_days` | user_id, day, minutes, xp; drives streaks and the activity grid |
| `achievements` | user_id, achievement_id, earned_at |
| `certificates` | id (public), user_id, track, issued_at |

The guest store in IndexedDB holds the same shapes under a local user id, so the merge on sign-up is a row-by-row union.

### API

Use Next.js route handlers under `/api`. Validate every body with Zod and return typed JSON errors.

- `POST /api/auth/signup`, `login`, `logout`, `reset-request`, `reset-confirm`; `DELETE /api/account`.
- `GET /api/progress` returns the full progress snapshot. `POST /api/progress/sync` accepts a batch of events and returns the merged state.
- `PUT /api/code/[scope]/[id]` saves files. `GET` returns them.
- `GET /api/certificates/[id]` is public.

---

## 8. UI and UX design direction

The look is a calm workshop: quiet surfaces, one confident accent, and the learner's own output as the most colourful thing on screen. Give it its own identity; do not imitate the reference or any other learning site.

### Tokens

Define all colours, spacing, radii and type sizes as CSS variables, with light and dark values. Follow the system theme by default.

| Token | Light | Dark |
|---|---|---|
| Background | `#FAF7F2` | `#0F1B2D` |
| Surface | `#FFFFFF` | `#16263D` |
| Text | `#17202E` | `#E8EDF4` |
| Muted text | `#5B6675` | `#9AA8BB` |
| Accent (signal yellow) | `#E0A800` | `#F7C948` |
| Success | `#1F8A5B` | `#4CC38A` |
| Error | `#C4412F` | `#F0796A` |
| Border | `#E4DED4` | `#243650` |

- Type: Space Grotesk for headings, IBM Plex Sans for body, JetBrains Mono for code. Body 16 px, code 14 px by default.
- Spacing on a 4 px scale. Radius 8 px for cards, 6 px for controls.
- Syntax theme built from the same tokens, tested for AA contrast in both themes.
- Check every text and background pair for AA contrast in a unit test.

### Behaviour

- The primary action on any screen is singular and obvious: Run, Check, or Continue.
- Success feedback is brief and quiet: a tick, a colour shift, an XP count. No confetti, no sound by default.
- Failure feedback is neutral in tone and specific in content. Never use red for anything but real errors.
- Motion stays under 200 ms, except the pen's drawing animation, which the learner can speed up or skip.
- Panes resize by drag and by keyboard, and remember their sizes per device.
- Empty states teach: an empty dashboard shows the first step to take, not a blank grid.
- Loading states use skeletons shaped like the content. The editor must be interactive within 2 seconds on a mid-range laptop.

### Keyboard shortcuts

| Keys | Action |
|---|---|
| Ctrl or Cmd + Enter | Run |
| Ctrl or Cmd + Shift + Enter | Check current task |
| Ctrl or Cmd + K | Search |
| Alt + Right, Alt + Left | Next or previous step |
| Ctrl or Cmd + / | Toggle comment |
| Esc, then Tab | Leave the editor |
| ? | Show the shortcut list |

---

## 9. Build plan

Build in 12 milestones, engine first and content track by track. Each ends with a "done when" test; do not move on until it holds.

1. **Foundation.** Scaffold the app, tokens, themes, layout shell, lint, test and CI scripts, content schemas and an empty validator.
   - Done when: `npm run dev`, `npm run lint`, `npm run typecheck` and `npm test` all succeed on a clean clone.
2. **Runner and helpers.** Worker and iframe sandboxes, loop guard, module linking, console capture, mock fetch, storage shim, and the five helper libraries.
   - Done when: unit and Playwright tests cover an infinite loop, a syntax error, a runtime error, a two-file import, a pen drawing and a mocked request.
3. **Checker and validator.** All nine check types, feedback messages, and the full content validator running in a headless browser.
   - Done when: a sample lesson and project pass validation, and deliberately broken copies fail with clear reasons.
4. **Lesson player and workspace.** Editor, panes, all six exercise types, task checking, hints, error explanations, solution diff, autosave, step navigation.
   - Done when: a guest can finish the sample lesson and sample project end to end, by mouse and by keyboard alone.
5. **Track 1 content, landing page, catalogue.** All 8 lessons, both projects, 15 challenges, glossary terms and the cheat sheet; landing page with its mini tutorial; `/learn`, track and project overview pages.
   - Done when: validation passes for track 1 and an end-to-end test completes the first project from the landing page.
6. **Progress and accounts.** Local store, XP, streaks, daily goal, dashboard, achievements, auth, sync, guest merge, settings.
   - Done when: tests prove guest progress survives sign-up and appears on a second browser after log-in.
7. **Visualizer.** Tracer, replay controls, variables, call stack, memory view, event loop view.
   - Done when: prepared examples for a loop, a closure, a recursive call, a shared reference and a promise chain replay correctly in tests.
8. **Challenges, playground, review, reference, search.** Complete each system and wire it into lessons and the dashboard.
   - Done when: each has end-to-end coverage, and a shared playground link reproduces its code in a fresh browser.
9. **Tracks 2 to 5 content.** Lessons, projects, challenges, glossary and cheat sheets, one track at a time.
   - Done when: validation passes after each track and `PROGRESS.md` records the counts.
10. **Tracks 6 to 10 content.** As above, including the test-writing and refactoring projects.
    - Done when: validation passes after each track.
11. **Capstones, certificates, gating, pricing, legal.** Track 11 projects, certificates, the access flag, `/pricing`, privacy and terms.
    - Done when: completing a track issues a certificate, and toggling `BILLING_ENABLED` locks and unlocks Pro items in tests.
12. **Hardening.** Accessibility audit with axe in Playwright, mobile pass at 360 px, offline cache, performance budget, security review of the sandbox, README.
    - Done when: every item in section 10 is ticked in `PROGRESS.md`.

If a session ends mid-build, the next one starts by reading `PROGRESS.md` and `DECISIONS.md`, running the full check suite, and resuming at the first unfinished milestone.

---

## 10. Acceptance criteria

The build is done when every item below is true and verified by an automated test or a recorded manual check.

### Product

- [ ] A first-time visitor writes and runs code on the landing page within 30 seconds, with no account.
- [ ] A guest completes any free lesson and project, closes the browser, returns, and resumes at the same step with code intact.
- [ ] Signing up merges guest progress; logging in on a second browser shows the same progress and code.
- [ ] Every route in section 5.1 renders, has a title and description, and has no console errors.
- [ ] All six exercise types, all nine check types and all three run modes are used by real content.
- [ ] The visualizer replays loops, closures, recursion, shared references and promise chains correctly.
- [ ] A playground share link reproduces its files in a clean browser profile.
- [ ] Completing a track issues a certificate that prints on one page.

### Content

- [ ] `npm run validate:content` passes with 11 tracks, 91 lessons, 29 projects, 150 challenges, 150 or more glossary terms and 10 cheat sheets.
- [ ] Every reference solution passes its checks and every wrong example fails with a specific message.
- [ ] No lesson uses a concept before the curriculum has taught it.
- [ ] No text, project idea, helper library or artwork is taken from the reference site or any other course.

### Quality

- [ ] `npm run lint`, `npm run typecheck`, `npm test` and `npm run test:e2e` pass with no skipped tests.
- [ ] Unit coverage of `lib/runner`, `lib/checker`, `lib/tracer` and `lib/progress` is at least 85% of lines.
- [ ] axe reports no serious or critical issues on any route; the full first project is completable by keyboard and with a screen reader.
- [ ] The workspace is usable at 360 px wide.
- [ ] An infinite loop, a huge console flood and a deep recursion each end with a friendly message and a responsive page.
- [ ] Learner code cannot read cookies, storage or the parent page, and cannot make network requests. Tests attempt each and confirm failure.
- [ ] Lighthouse scores at least 90 for performance and 95 for accessibility on the landing page and a lesson page.
- [ ] A lesson already opened still runs with the network disconnected.

### Handover

- [ ] `README.md` covers setup, scripts, environment variables, architecture, how to add a lesson, project, challenge and check type, and how to enable billing later.
- [ ] `PROGRESS.md` shows every milestone complete with its verification; `DECISIONS.md` lists each choice made where this spec was silent.
- [ ] A fresh clone runs with `npm install && npm run dev` and no other setup.

---

## 11. Addendum: `docs/` upskilling folder

In addition to the product, the repository ships a `docs/` folder of original engineering material aimed at taking a junior software engineer to a senior level. It is written for engineers, not learners of the product, and uses this codebase as its worked example wherever possible (sandboxing, AST transforms, content validation, local-first sync, accessibility, testing strategy, performance budgets). It is not part of the product build and is not validated by `validate:content`.
