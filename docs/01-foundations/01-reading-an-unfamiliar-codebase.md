# Reading an unfamiliar codebase

> **Reading time:** 14 minutes
> **Prerequisites:** [How to use this material](../00-how-to-use-this.md)
> **Summary:** A repeatable way to build an accurate mental model of code you did not write, by tracing one real action end to end and testing your guesses as you go.

Most of your working life as an engineer is spent in code you did not write. New jobs, new teams, an open-source library that misbehaves, a service someone left behind. Juniors often treat this as a reading problem: open files, scroll, hope it sinks in. It rarely does. Seniors treat it as an investigation with a goal, a method and a stopping point.

This chapter gives you that method. The worked example is Hoist, the JavaScript learning platform described in `SPEC.md`. The codebase is still being built, so we read the design in the spec the same way you would read a real repository: from the outside in, following one action through the layers.

## Start with intent, not code

Before you open a single source file, find out what the system is *for* and how it is *built*. Two kinds of file answer those questions fastest.

**The spec, README or design docs.** These tell you the intent: what the product does, which parts are hard, and what the authors were worried about. In Hoist, `SPEC.md` is declared the single source of truth. Section 3 gives the principles ("code within 30 seconds", "local first"). Section 4 gives the stack and repository layout. Section 10 gives the acceptance criteria, which are the best summary of what the authors think can go wrong. A line like "learner code cannot read cookies, storage or the parent page" tells you the sandbox is the security-critical part before you have seen any sandbox code.

**The build scripts.** `package.json` scripts are a table of contents for how the project lives day to day. From the spec you can predict Hoist's:

```
npm run dev               # start Next.js locally
npm run lint              # ESLint
npm run typecheck         # tsc in strict mode
npm test                  # Vitest unit tests
npm run test:e2e          # Playwright end-to-end tests
npm run validate:content  # scripts/validate-content.ts
```

Each script names a tool and, by implication, a convention. A `validate:content` script tells you content is data that can be wrong, and that someone thought it was worth a build step to catch. When you find a script you do not understand, read it first. Scripts are short and they show you what the team actually runs, which can differ from what the README says.

Also look for decision logs. Hoist keeps `DECISIONS.md` for choices made where the spec was silent, and `PROGRESS.md` for what shipped. Decision records answer the question you will ask most often: "why is it like this?" The chapter [Writing design docs and ADRs](../02-design/06-design-docs-and-adrs.md) covers how to write them; here you only need to know to read them early.

## Find the entry points

An entry point is any place where control enters the code from outside: a URL, a command, an event, a scheduled job. Entry points are where you start tracing, because everything else is reached from them.

For a Next.js App Router project like Hoist, the entry points are:

| Kind | Where in Hoist | What it tells you |
|---|---|---|
| Page routes | `app/**/page.tsx`, matching the table in SPEC section 5.1 | What users can reach |
| API routes | `app/api/**/route.ts` (auth, progress, code, certificates) | What the server accepts |
| Scripts | `scripts/validate-content.ts`, `scripts/build-search-index.ts` | What runs at build time |
| Package scripts | `package.json` | How the team runs everything |
| Workers and frames | `lib/runner/` (worker entry, iframe `srcdoc`) | Code that runs in a different context |

That last row matters. In most web apps, all code runs in one place. In Hoist, learner code runs in a Web Worker or a sandboxed iframe, and talks to the host only through `postMessage`. Any code that crosses a thread or frame boundary is a separate entry point, and you cannot follow it with "go to definition". You have to find the message handler on the other side.

## Follow one action end to end

Reading folders top to bottom gives you a list of names. Following one user action gives you a story, and stories stick. Pick an action that matters to the product and trace it from the click to the visible result.

For Hoist, the best choice is the learner pressing **Check**. It touches the UI, the state store, the runner, the sandbox, the checker, progress and feedback. Here is that path as the spec describes it, written as the notes you would take:

1. **The trigger.** `components/workspace/` renders the Check button, with the shortcut Ctrl or Cmd + Shift + Enter (SPEC section 8). Below 900 px it is a sticky button. Either way, the handler reads the current files and the current task from the workspace store (Zustand).
2. **The run request.** The handler asks `lib/runner/` to execute the files in the project's mode (`console`, `dom` or `canvas`). The spec says checks run against a fresh execution, never the live preview's state, so this must be a new run, not a reuse of the preview frame.
3. **Preparing the code.** The runner passes each file through the loop guard (an AST transform using acorn and astring), then links modules by rewriting import specifiers to blob URLs in dependency order. Helpers like `hoist/pen` resolve to built-in modules.
4. **The sandbox.** `console` mode runs in a Web Worker that the host terminates after 5 seconds. `dom` and `canvas` modes run in an `<iframe sandbox="allow-scripts">` built from `srcdoc`. The host and sandbox exchange typed, versioned messages, and every message is validated.
5. **The run result.** The sandbox sends back console output, errors (with line numbers mapped to the learner's source), recorded helper calls and DOM state.
6. **Checking.** `lib/checker/` applies the task's checks, each a pure function over the run result. The task passes only if all pass. Only the first failing check's message is shown.
7. **Feedback and progress.** On a pass, the task is ticked, XP is awarded through `lib/progress/`, and saved locally (IndexedDB for guests). On a fail, the message appears in the Tests tab, and after three failed attempts the hint control becomes more prominent.

Writing it this way exposes questions. Step 2 and step 6 hide one: the spec says "run checks in the sandbox", yet also calls checks pure functions over a run result. Do the check functions execute inside the frame (needed for `dom` checks that script clicks and read computed styles) or in the host over data the frame returns? Probably both, split by check type. That is exactly the kind of question you write down and confirm, rather than assume.

## Map the dependency direction

Once you have one path, step back and ask which modules know about which. A dependency arrow from A to B means A imports B. Healthy codebases have arrows that mostly point one way: from things that change often (UI) toward things that change rarely (core logic and data shapes).

For Hoist the intended direction looks like this:

```
app/ routes
   |
   v
components/workspace, components/visualizer
   |
   v
lib/progress   lib/checker   lib/tracer
        \          |          /
         v         v         v
              lib/runner
                   |
                   v
        lib/content/schemas.ts (types)
```

A few things to check when you meet the real code:

- Does anything in `lib/` import from `components/`? It should not. That would mean core logic depends on React.
- Does `lib/checker` depend on how the runner is implemented, or only on the shape of the run result? Only the shape is better, because then checks can be unit tested with hand-built results.
- Does `scripts/validate-content.ts` reuse the same runner and checker as the product? The spec says it should, through Playwright, so that validation uses the same sandbox as learners.

Arrows that point the wrong way are not just style issues. They tell you where changes will be expensive. The chapter [Designing for change](../02-design/01-designing-for-change.md) goes deeper on why direction matters.

## Read tests as documentation

Tests are the only documentation that is checked on every commit. When the code and the comments disagree, the tests usually tell you which one is right.

Read tests for three things:

- **Names.** A test called "terminates a console-mode run after 5 seconds and reports a timeout" states a requirement in one line.
- **Setup.** The arrange step shows you how to build the objects the code expects. If a checker test hand-builds a run result, you have just learned the run result's shape.
- **Edge cases.** The spec's milestone 2 says runner tests must cover an infinite loop, a syntax error, a runtime error, a two-file import, a pen drawing and a mocked request. That list is a map of what the authors thought was risky.

End-to-end tests in Playwright show you whole flows. The milestone 4 test, "a guest can finish the sample lesson and sample project end to end, by mouse and by keyboard alone", is a script of the Check flow you just traced. See [Testing strategy and the pyramid](../03-quality/01-testing-strategy.md) for how the layers of tests relate.

## Use history for intent

Code tells you what. History tells you why. When a line looks strange, ask git before you ask a person.

```
git log --oneline -- lib/runner/            # what changed in this area, newest first
git log --follow -p -- lib/runner/loop-guard.ts   # full history of one file, across renames
git blame -w -C lib/checker/index.ts        # who last touched each line, ignoring whitespace and moves
git log -S "allow-same-origin"              # commits that added or removed this exact text
```

Use blame to find the commit, then read the whole commit and its pull request, not just the line. A strange check in the loop guard might come with a commit message like "reset timer per loop entry; nested loops tripped the guard". That one sentence saves you an afternoon. The [Git mastery](../05-delivery/01-git-mastery.md) chapter covers these commands properly, including `git log -L` for tracing a single function.

Two cautions. Blame shows the last person to touch a line, which might be a formatter or a rename. And history is evidence of intent, not proof that the intent was correct.

## Keep a notes file and a glossary

Your working memory is small. Write things down as you go, in a plain file you keep open beside the code. A useful structure:

```
# Hoist notes

## Questions (open)
- Do dom checks run inside the iframe, or does the frame return a DOM snapshot?
- Where is the run result type defined? runner or checker?

## Answers (with evidence)
- Checks never use preview state. Source: SPEC 5.7; confirm in lib/checker tests.

## Glossary
- Run result: everything a single execution produced (console, errors, helper calls, DOM state).
- Step: a page of a project. Task: a checked unit inside a practice step.
- filesAfter: the solution state of all files after a step.
- Loop guard: AST transform that throws after a loop runs 3 s.
```

The glossary matters more than it looks. Every codebase has words that mean something specific locally. In Hoist, "step" and "task" are different things, "check" is a noun with nine types, and "mode" means the run environment. Confusing two local terms is one of the most common causes of wrong assumptions, and of confused conversations with teammates.

Record where each answer came from. "I think" and "the test says" are different levels of confidence, and you will want to know which was which a week later.

## Draw a box-and-arrow map

After you have traced one action, draw it. Boxes are modules or processes; arrows are calls or messages; label each arrow with what flows along it. Draw thread and frame boundaries as heavy lines, because that is where synchronous calls become asynchronous messages and where errors get lost.

A good map fits on one page. It is not a full architecture diagram. It is your current model of one flow, and it is allowed to be wrong. When you show it to someone who knows the code, the corrections they make are the most valuable thing you will learn that day. The chapter [Communicating technical ideas](../06-people/01-communicating-technical-ideas.md) has more on making diagrams others can read.

## Form and test hypotheses

Reading passively produces a vague feeling of understanding. Reading actively produces claims you can check. Turn your guesses into statements that could be false:

- "If I put a `console.log` in the preview's iframe code, it will not appear during Check, because Check builds a new sandbox."
- "If I remove the loop guard, the runner test for infinite loops will fail in `dom` mode but still pass in `console` mode, because the worker is terminated after 5 seconds anyway."
- "A `value` check reads a top-level variable, so it must get that value from inside the sandbox; the host cannot see learner variables."

Then test them, cheaply. Run the relevant test. Add a log line. Set a breakpoint. Each confirmed hypothesis is a fact for your notes; each refuted one is even more valuable, because it shows you exactly where your model was wrong. This is the same loop you will use for debugging, covered in [The debugging method](02-the-debugging-method.md).

## Know when to stop reading

There is no point at which you understand a whole codebase. Stop reading and start changing something when you can do three things:

1. Describe one important flow end to end without looking at notes.
2. Say which tests would catch a mistake in the area you are about to touch.
3. Predict, roughly, what will happen when you make a small change.

Then make a small change. Good first changes are low risk and give fast feedback: improve a check's failure message, add a missing test case, fix a typo in an error explanation, tighten a type. Making a change forces you through the build, the tests and the review process, which teaches you things no amount of reading will. If your prediction was wrong, you found a gap in your model while the stakes were small.

The trap at the other end is changing things before you understand the boundaries. A junior who "simplifies" the sandbox by adding `allow-same-origin` to fix a storage problem has not read far enough. The acceptance criteria would have told them why that attribute is forbidden.

## Key takeaways

- Start with intent and tooling: the spec or README, the decision log, and the package scripts tell you what matters before any source file does.
- Trace one real user action from trigger to visible result; a single complete path teaches more than a tour of every folder.
- Map which modules depend on which, and treat thread and frame boundaries as separate entry points you must find from both sides.
- Treat tests and git history as documentation of behavior and intent, and record every answer with the evidence it came from.
- Turn guesses into falsifiable hypotheses, test them cheaply, and stop reading once you can predict the effect of a small change.

## Try it

Using only `SPEC.md`, produce a one-page map of Hoist's Check flow. Include every module the flow passes through (`components/workspace/`, the workspace store, `lib/runner/`, the worker or iframe, `lib/checker/`, `lib/progress/`), label each arrow with what data flows along it, and draw the host-to-sandbox boundary as a heavy line. Add a glossary of at least eight local terms and a list of at least three open questions the spec does not answer, each with how you would answer it once code exists (a test to read, a log to add, a commit to find). Then compare your map with a colleague's and list every place they differ. When you are ready to practice the same skills on a moving target, try [Exercise 1: Bisect a regression](../07-practice/01-bisect-a-regression.md).

## Senior signals

- Within their first days on a codebase they share a written one-page map of a key flow, marked with open questions, and ask the owners to correct it.
- They cite evidence when they explain how something works ("the test on line 40 shows", "the commit that added this says") rather than describing what they assume.
- Their first changes are small, well tested and in the areas they have traced, and their pull request descriptions show they understood the boundaries they touched.

---

Next: [The debugging method](02-the-debugging-method.md)
