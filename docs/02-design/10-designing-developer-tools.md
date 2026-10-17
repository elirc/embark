# Designing CLIs, SDKs and developer tools

> **Reading time:** 20 minutes
> **Prerequisites:** [API design and versioned protocols](03-api-design-and-versioned-protocols.md), [Error handling as design](05-error-handling-as-design.md), [Registries and plugin contracts](08-registries-and-plugin-contracts.md)
> **Summary:** Treat the tools other engineers use as products: predictable commands, honest exit codes, errors that say what to do next, safe defaults, and libraries that are hard to misuse.

## Developers are users

Some terms first. A **CLI** (command-line interface) is a program you run by typing its name and some arguments into a terminal. An **SDK** (software development kit) is a library, plus its documentation and tooling, that other code builds on. A **developer tool** is anything whose users are engineers: a CLI, a library, a code generator, a test helper, a CI step.

Most teams spend real effort on the screens their customers see, and very little on the tools their engineers run fifty times a day. That is the wrong way round, for one reason: frequency. A product feature might be used once a week by each customer. A content author on Hoist runs `npm run validate:content` after every change, as `content/README.md` tells them to.

Here is a rough estimate, with every number an assumption. Say five people write content, and each runs the validator 15 times on a working day. That is 75 runs a day. If unclear output costs each run 30 extra seconds of reading, scrolling or guessing, the team loses 75 x 30 s = 2,250 s, about 37 minutes, every day. Over a 20-day month that is more than 12 hours. A clearer message is a small change that saves more time in a day than it takes to write.

Developers use tools in several places, and each place wants something different:

| Context | Who or what reads the output | What it needs |
|---|---|---|
| A terminal, by hand | A person, often in a hurry | Short output, the verdict last, colour if it helps, a hint about what to do next |
| CI (continuous integration, the server that runs checks on every push) | A machine first, then a person reading a log later | An exit code that means pass or fail, no prompts, no colour codes, full detail in the log |
| An editor | The editor's problems panel | A file path and a position it can jump to |
| Another script | Code | Stable, machine-readable output that does not change when the wording does |

Failure costs more, too. A confusing tool can cost an engineer an hour, or give a green CI run that should have been red. And engineers build scripts on top of what your tool does, so its behaviour becomes a contract quickly.

## Anatomy of a good CLI

Most of what makes a CLI pleasant is convention. Users bring expectations from every other tool they have used, and meeting them beats being clever.

**Commands and flags.** A **flag** is a named option such as `--no-exec`. A **positional argument** is a value identified by where it sits, such as the file name in `cat notes.txt`. Prefer flags for anything optional, because they explain themselves when someone reads a CI script months later. Accept both `--name value` and `--name=value` for every flag, because users type both.

**Sensible defaults.** Running the tool with no flags should do the most common, safest thing. For a checker, that means checking everything. For anything that deletes or rewrites, the default should be the least destructive choice.

**`--help`.** Every CLI should print a short description of itself, its flags and an example or two when given `--help` or `-h`. This is the first place a user looks, and the one place you can be sure they will look.

**stdout and stderr.** Every process has two output streams. **stdout** (standard output) is for the result: the thing a user might pipe into another program. **stderr** (standard error) is for diagnostics: progress, warnings and errors. Keeping them apart means `tool > result.txt` captures the result while the user still sees what went wrong.

**Exit codes are an API.** When a process ends, it returns a number to whatever started it. Zero means success; anything else means failure. CI, shell scripts and `&&` chains all read this number and nothing else. A tool that prints "failed" but exits 0 lies to every machine that runs it. Many tools also separate kinds of failure: 1 for "the check found problems" and 2 for "you called me wrongly". That lets a script tell a broken content file from a broken command line.

**Machine-readable output.** A `--json` flag that prints one structured object, or one object per line, lets other tools consume results without parsing English. Once you offer it, its shape is a versioned contract, like any API.

**TTY detection.** A **TTY** (teletype, the historical name for a terminal) is an interactive terminal. In Node.js, `process.stdout.isTTY` is true when output goes to one, and undefined when it goes to a file, a pipe or a CI log. Use it to turn off colour, spinners and prompts when no person is watching. Many tools also respect a `NO_COLOR` environment variable.

**Progress for long runs.** Anything that takes more than a few seconds should say what it is doing, so the user can tell slow from stuck. One line per phase is often enough.

**Dry runs.** A **dry run** shows what a command would do without doing it. Any tool that deletes, rewrites or sends should have one.

**Idempotent re-runs.** An **idempotent** operation leaves the same end state whether you run it once or five times. A generator that rewrites a file only when its content changes is idempotent, and also quiet, because nothing changes on the second run.

**Configuration precedence.** When a setting can come from several places, the usual order, from strongest to weakest, is: command-line flag, then environment variable, then a config file, then the built-in default. The most specific, most recent statement of intent wins. Document the order, and keep it the same for every setting. [Secrets, keys and configuration](../04-systems/10-secrets-keys-and-configuration.md) covers where configuration should live.

Hoist's own scripts already show several of these. `scripts/clean-data.ts` has a `--dry` (or `--dry-run`) flag that lists what it would delete. `lib/content/registry-sync.ts` decides whether the generated registry is stale by comparing the module list in the file with the modules on disk, and writes only when they differ, through a temporary file and a rename, so repeated or overlapping runs are safe. `scripts/compile-hints.ts --check` only reports, and exits 1 when it finds a problem, instead of writing: the same tool, offering a read-only mode for CI.

## Case study: the content validator

`scripts/validate-content.ts` is the tool content authors run most. Its header comment serves as its manual, so read it first. It describes five steps:

1. **Layout:** every track, lesson and project folder has its module, and the static registry is current.
2. **Schemas:** every module parses (`lib/content/core.ts`).
3. **References:** slugs, prerequisites, glossary terms, internal links and custom checks resolve, and hints, quiz options and check messages compile as inline Markdown with working links.
4. **Standards:** the per-lesson, per-project and per-track counts from `SPEC.md` section 6, plus glossary coverage warnings.
5. **Execution:** solutions pass, wrong examples fail and examples run, in headless Chromium through the `/dev/check` harness (`lib/content/execution.ts`, `lib/content/playwright-host.ts`).

Then the flags. The third column is my judgement after reading the code.

| Flag | What it does | Verdict |
|---|---|---|
| `--root <dir>` | Validates another folder, such as a fixture tree, and skips the registry sync | Good: the tool can test itself. Only the space form works; `--root=dir` is silently ignored |
| `--strict-totals` | Also requires the full curriculum totals (11 tracks, 91 lessons, 39 projects, 300 challenges, ...) | Good: a release gate that stays off during day-to-day work |
| `--skip-standards` | Skips step 4 | Fine, for tiny fixture trees |
| `--check-registry` | Fails instead of rewriting a stale registry; implied when `CI` is set | Good: the same tool repairs locally and refuses in CI |
| `--no-exec` | Skips step 5, so no browser or dev server is needed | Very good: the fast mode most edits need |
| `--summary-only` | Prints the counts and the summary table, not the issue lists | Useful for a quick status check |
| `--only <a,b,...>` | Reports and executes only items under these path prefixes | The best-designed flag here; see below |

### The scoping rules of `--only`

`--only` exists because several people write content in the same tree at once. Its rules, from the header and `lib/content/scope.ts`, are worth reading as a small design in their own right:

- **The whole tree still loads,** so a reference from your lesson to someone else's lesson resolves normally.
- **A missing target outside your scope becomes a warning** labelled "(outside --only scope)", because someone else may be writing that file right now. A missing target inside your scope stays an error.
- **Issues of other items are hidden,** and a line near the end says how many were hidden, so nothing disappears silently.
- **The summary table still covers everything.**
- **The exit code counts in-scope errors only.** Your run is green when your work is right, whatever state your colleagues' half-finished files are in.
- **A prefix that matches no file** is reported on stderr, because it is most likely a typo.

Notice how each rule protects someone. The first two protect you from false errors. The third and fourth protect you from false confidence. The exit-code rule makes the tool usable as a check before you commit on a shared branch.

### Environment variables and the dev server

Step 5 needs a running copy of the app. Two environment variables control it: `HOIST_VALIDATE_URL` names a running app to use, and `HOIST_VALIDATE_CONCURRENCY` sets how many browser pages run in parallel (default 4). Without a URL, the header says, the validator reuses a dev server on port 3000 or 3977, or starts `next dev -p 3977` and stops it afterwards.

This is a good default: a first-time author types one command and it works, and nobody pays to start a second server. The progress lines ("checking for the harness on ...", "starting a dev server on ...", "running content in headless Chromium on ...") tell the user which path was taken, and a final line says how long the execution pass took.

### "Exits 1 when any error is found"

The last line of the header is the most important promise the tool makes. `main()` returns 1 when any error remains after scoping, and 0 otherwise; warnings never fail the run. An uncaught exception also sets the exit code to 1. CI depends on nothing else.

### What helps, and what I would change

The design gets the hard things right: one command for everyone, honest exit codes, a fast mode, a scope that matches how people actually work, and messages that name the fix. Reading the code closely turns up smaller problems, each typical of a tool that grew one feature at a time.

1. **No `--help`.** The header comment is excellent, but a user has to know to open the source file. I would print the header's flag list for `--help`, so there is one text and two ways to reach it.
2. **Unknown flags are ignored.** `parseArgs` checks `argv.includes(...)` for each known flag and ignores everything else. A typo such as `--no-exe` runs the full browser pass without a word. I would reject unknown flags with "unknown flag --no-exe; did you mean --no-exec?" and exit 2.
3. **Inconsistent flag syntax.** `--only=a,b` works, but `--root=dir` does not, so `--root=tests/fixtures/content` validates the real `content/` folder instead. One small parser shared by every flag removes the difference.
4. **Usage errors look like crashes.** `--root` with no folder throws "--root needs a folder", and the top-level handler prints the whole error object with its stack trace, then exits 1, the same code as "your content is broken". The message itself is good; the stack trace buries it. I would print one line and exit 2.
5. **An unchecked environment variable.** `createPlaywrightHost` computes `Math.max(1, options.concurrency ?? Number(process.env.HOIST_VALIDATE_CONCURRENCY ?? 4))`. In JavaScript, `Number("four")` is `NaN` and `Math.max(1, NaN)` is `NaN`, so a typo is not reported, the loop that opens pages (`i < NaN`) opens none, and every check then waits for a free page that never comes. The only clue is "(NaN pages)" in a progress line before the run stops moving. Validate configuration where it is read, and fail with the variable's name.
6. **Positions are object paths, not lines.** An issue prints as `✗ content/<file> @ sections.2.exercise.checks.0: <message>`. The dotted path is precise, but an editor cannot jump to it. A line and column as well would put every error one click from its fix.
7. **No machine-readable output.** A `--json` mode would let an editor extension or a pull request bot show issues next to the code, without parsing the human text.
8. **The header has drifted a little.** `lib/content/playwright-host.ts` first looks for the dev server that Next.js records in `.next/dev/lock`, before probing ports 3000 and 3977. The script's header does not mention that step; `content/README.md` does ("the dev server that is already running for this folder"). Small drift is normal. It is also a reason to generate help text from one source.

None of these is urgent. Together they show a pattern: the part designed as a unit (`--only`) is excellent, and the part that grew a flag at a time (argument parsing) is uneven.

## The npm scripts are the team's command surface

The `scripts` block in `package.json` is the list of commands the team has agreed on, and new engineers read it early.

Two npm features shape Hoist's list. First, npm runs a script named `pre<name>` before `<name>` automatically. Hoist uses this for generated files: `predev` and `prebuild` both run four generators (`build-content-index`, `build-search-index`, `build-sandbox` and `build-sw`), and `pretest` builds the sandbox runtime. Nobody can forget a generation step, because nobody runs one by hand. The cost is that `predev` and `prebuild` are copies of each other. If a fifth generator is added to one and not the other, development and production quietly differ. A single `generate` script that both call would remove that risk.

Second, arguments after `--` are passed through to the script, which is why `content/README.md` shows `npm run validate:content -- --only tracks/the-dom/lessons,glossary`. That double dash confuses newcomers more than any flag does, so documentation should always show it in full.

The most valuable line is the last one:

```json
"ci": "npm run lint && npm run typecheck && npm test && npm run validate:content"
```

The first job in `.github/workflows/ci.yml` runs exactly `npm run ci`, after installing Chromium. That means "will CI pass?" has a local answer: run the same command. The `&&` chain stops at the first failure and passes its exit code on, and the cheapest step, lint, runs first.

One difference remains. GitHub Actions sets `CI=true`, which turns on `--check-registry`. Locally, `npm run ci` quietly rewrites a stale registry and passes; if you forget to commit the rewritten file, CI fails on what you pushed. The validator's message tells you how to fix it, so the cost is one extra push. Running `CI=1 npm run ci` before you push closes the gap for you; making the `ci` script pass `--check-registry` itself would close it for everyone.

## Error messages for developers

[Error handling as design](05-error-handling-as-design.md) covers messages for learners, who need plain language and encouragement. Engineers need something different: precision they can act on in seconds. A good developer-facing error answers four questions.

| Part | Question | Example from Hoist |
|---|---|---|
| What | What failed? | `the solution fails check 1 (output)` |
| Where | Which file, and where in it? | `tracks/broken/lessons/greetings/lesson.ts @ sections.0.exercise.solution` |
| Why | What was found instead? | `Found: "Hello, ada" (the letters match but some capitals differ)` |
| Fix | What should I do now? | ``registry is stale; run `npm run content:index` and commit the result`` |

The validator's messages are strong on the first three, and give the fix wherever the tool knows it. The stale registry error names the command to run. When Chromium is missing, the error says to run `npx playwright install chromium`. When the execution pass cannot start at all, `lib/content/execution.ts` reports a single issue ending "Use --no-exec to skip it", instead of hundreds of identical failures. That last choice is worth copying: when the environment is broken, say so once, and say how to get past it.

A few more rules for developer errors:

- **Print the path the way the user would type it,** relative to where they ran the command. The validator prints `content/...` paths, which a terminal or editor can usually open directly.
- **Report every error, not just the first.** The validator collects all issues in a list and removes exact duplicates (`dedupeIssues` in `lib/content/issues.ts`) before printing. Fixing ten problems after one run beats ten runs.
- **Put the count and the verdict last.** The error list comes after everything else, headed by its count, for example "3 error(s)", and the very last line is the verdict, "content validation failed" or "content valid". That is what a person sees when the scrolling stops.
- **Never print a stack trace for an expected failure.** A stack trace says "the tool itself is broken". Save it for the times that is true.

## Library and SDK design

A library has no `--help` and no exit code. Its interface is its types, its names and the way it fails. The goals are the same: predictable, honest, hard to misuse. [Registries and plugin contracts](08-registries-and-plugin-contracts.md) covers contracts for code that plugs into a host; this section is about code that other code calls.

### A small surface

Every exported name is a promise. `lib/runner/README.md` opens with one short example that shows the whole lifecycle: `createSandbox`, `run`, `eval`, `dispose`. A reader learns the library from twenty lines. The checker README names `lib/checker/index.ts` as the place that exports everything callers need, so files inside `lib/checker/` can be moved or split without breaking anyone who imports from the folder. Keep the entry point small and the inside free to change.

### Typed options objects

When a function grows optional settings, put them in one typed object rather than a row of positional arguments. `createPlaywrightHost(options: PlaywrightHostOptions = {})` takes `url`, `concurrency`, `startTimeoutMs`, `operationTimeoutMs` and `log`, each optional and each with a doc comment; all but `url` fall back to a default. A caller writes `{ concurrency: 2 }` and the call reads clearly. Adding a sixth option breaks nobody. Compare a call such as `createHost(undefined, 2, undefined, 60000)`, which nobody can read without the source open.

The same function shows configuration precedence inside a library: `options.url ?? process.env.HOIST_VALIDATE_URL` for the address, and `options.concurrency ?? Number(process.env.HOIST_VALIDATE_CONCURRENCY ?? 4)` for parallelism. The explicit argument beats the environment, which beats the default: the order a good CLI uses.

### The pit of success

The phrase **pit of success** describes an API where the easiest way to use it is also the correct way, so a hurried caller falls into the right answer. Hoist's checker has a clear example. As the checker README shows, `runTask` always starts a fresh run of the learner's files before evaluating checks. `SPEC.md` requires checks to read a fresh run, never the live preview, and the library makes that the only path. There is no option for "check what is on screen", so nobody can choose it by accident.

The helper libraries do the same at their boundary. `import { draw } from "hoist/pen"` fails before the code runs, with a list of what the pen really exports (`lib/helpers/README.md`). The wrong use cannot get far.

### Errors as values, or throws

There are two ways for a function to report failure. It can **throw**, so the caller must catch the error or crash. Or it can **return the failure as a value**, so the caller must look at the result. Hoist uses both, and the choice follows one rule: expected outcomes are values; a broken environment or a caller's mistake is a throw.

| Function | An expected failure | A broken environment or a misuse |
|---|---|---|
| `sandbox.run()` (`lib/runner/README.md`) | A learner's error is part of the `RunResult`; `run()` never rejects for it | Rejects with `RunCancelledError` when a newer run replaces it, or with an `Error` when the sandbox cannot start |
| `buildContent()` (`lib/content/core.ts`) | Returns `{ content, issues, sources }`; bad files become `ContentIssue` values | Not applicable |
| `getContent()` (`lib/content/loader.ts`) | In development, skips broken files and logs them | In production, throws `ContentError` listing every issue |
| `runExecutionChecks()` (`lib/content/execution.ts`) | Each failing solution is an issue in the returned list | `HostUnavailableError` stops the pass, and is turned into one issue with a fix |
| Helpers such as `move()` | Not applicable | Bad arguments throw `TypeError` or `RangeError`, saying what was expected and what was passed |

The helpers throw because their callers are learners writing ordinary JavaScript, where bad arguments throw. Matching the platform's conventions keeps the surface small: users already know how it behaves. The loader shows a subtler point. The same list of issues is a value inside the validator, where you want all of them, and a throw in a production build, where carrying on would serve broken pages. [Error handling as design](05-error-handling-as-design.md) covers the general choice between result values and exceptions.

### Deprecation and versioning

Hoist's libraries live in one repository with their callers and are not published, so a breaking change can be made in a single pull request. That makes it tempting to skip deprecation. The registries chapter works out why a breaking change is still costly when many authors depend on a shape, and suggests a `@deprecated` JSDoc tag plus a validator warning that counts remaining uses. [API design and versioned protocols](03-api-design-and-versioned-protocols.md) covers compatibility rules for messages between programs. For how one repository handles shared code and versions, see [Trunk-based development, merge queues and monorepos](../05-delivery/09-trunk-based-development-and-monorepos.md).

## Fast feedback

A tool that takes ten minutes gets run once, at the end. A tool that takes ten seconds gets run after every change, while the cause of a problem is still fresh. Three techniques give most of the speed.

**Do the cheap checks first.** The validator's five steps are ordered by cost. Layout, schemas, references and standards run in Node. Only execution needs a browser. The browser and dev server also start lazily: the host starts nothing until its first operation, and the script creates a host only when the in-scope content has something to run.

**Scope the work.** `--no-exec` drops the expensive step entirely. `--only` narrows both the report and the execution pass. `PROGRESS.md` records the difference. A scoped run of the first track, with execution, finished in 38 seconds on an already-running server. The full strict run, with concurrency set to 2, took about 5 minutes once and 13 minutes another time, on a busy shared server.

Here is what that means for one author, using the earlier assumption of 15 runs a day:

- Full runs only: 15 x 5 min = 75 minutes a day at best, and 15 x 13 min = 195 minutes at worst.
- A scoped run after each change, plus one full run before handing work in: 14 x 38 s = 532 s, about 9 minutes, plus 5 to 13 minutes, so 14 to 22 minutes a day.

That saves an hour or more per author per day, and turns the validator into a tool people run while they work.

**Cache what has not changed.** The validator has no cache: every run re-executes every in-scope solution. A cache would store each item's result under a hash of its source file and everything it depends on, such as the checker, the runner and the helpers. If the hash matches, the result is reused. The trade-off is correctness: miss one dependency and the cache returns a green result for code that is now broken. For Hoist I would not add a cache yet. `--only` already gives authors most of the speed, and a wrong green result would cost far more than a slow run. I would reconsider when the full run grows close to the 20-minute timeout of the CI job.

The validator also never stops early: it runs every step and reports everything, skipping execution only for items that failed their schemas. For a one-minute run that is right. For a 13-minute full run, an option to stop after the static steps when they find errors would save time.

## Testing tools

Tools are often easier to test than product code: their inputs are files, and their outputs are text and a number.

**Fixture trees.** A **fixture** is fixed input kept for tests. Hoist keeps two content trees for the validator. `tests/fixtures/content` is a small valid tree: one track with a lesson, a project and a challenge, plus a glossary term and a cheat sheet. `tests/fixtures/content-broken` holds eleven folders, each a complete tiny content root with exactly one planted problem. Its README is a table of folder, planted problem, and which step must catch it. One problem per tree means a failing test points at one cause.

**A seam for the expensive part.** The execution step talks to an `ExecutionHost` interface (`lib/content/execution.ts`). The real CLI uses the Playwright host; the unit tests use `createSandboxHost` (`lib/content/host.ts`) with a Node sandbox from `tests/fixtures/sandbox/vm-sandbox.ts`. So `tests/unit/validator-broken.test.ts` exercises the real execution logic against the broken trees without starting a browser.

**Assert the exact message.** The broken-tree tests compare whole strings. For example, the `challenge-hidden-fails` tree must produce `challenge "absolute": the solution fails hidden test "negatives": absolute(-3) returned -3.` That looks brittle, and it is meant to be. The message is the tool's output. If it changes, a reviewer should see the change in the test diff and decide whether it got better.

**Assert the exit code through the real command.** Library tests cannot catch a bug in argument parsing or in how `main()` sets the exit code. `tests/e2e/check-validator.spec.ts` runs `npx tsx scripts/validate-content.ts` as a child process with `spawnSync`, then checks that the code is 1 for broken trees and 0 for the sample, and that the output contains the expected lines. These tests are slow, so there are only two of them, which is the right number.

The seven `tests/unit/validator-*` files hold 48 tests between them, covering scoping, authoring checks, the broken trees, value transport and two tooling passes. One gap stands out. `parseArgs` is not exported, so argument handling is tested only through the end-to-end runs, which never pass a mistyped flag. Most of the problems in the earlier list live in that one function. Moving it into its own module, with a table of argument lists and expected options, would take about an hour and would have caught most of them. Test your tool's command line like any other parser.

## Docs that live with the tool

Documentation drifts from code at a rate set by how far apart they sit.

Hoist keeps tool documentation in three places, each for a different reader:

| Where | Reader | Example |
|---|---|---|
| The header comment of the script | Someone changing or calling the tool | The flag list in `scripts/validate-content.ts` |
| A README beside the code | Someone using the library or tool for a task | `lib/checker/README.md`, `lib/runner/README.md`, and `content/README.md` ("What the validator runs", "Validating only your part: `--only`") |
| A README beside the test fixtures | Someone adding a test case | `tests/fixtures/content-broken/README.md` |

This works well. The one change I would make is to remove the last copy that a person maintains by hand: generate `--help` from the same flag definitions the parser uses, so the help text cannot describe a flag the parser does not know, or miss one it does. In prose, tell the reader how to find a fact rather than stating one that will change.

## Further reading

- *Command Line Interface Guidelines*, by Aanand Prasad, Ben Firshman, Carl Tashian and Eva Parish.
- *The Art of Unix Programming*, by Eric S. Raymond.

## Key takeaways

- Internal tools are used more often than most features, by people under time pressure, so small gains in clarity and speed add up to hours a week across a team.
- Follow CLI conventions: `--help`, results on stdout and diagnostics on stderr, exit codes that mean pass or fail, no colour or prompts without a TTY, dry runs for anything destructive, and flags over environment over files.
- Design scoping on purpose, as `--only` does: load everything, report and run only what is in scope, downgrade what belongs to others, say what was hidden, and base the exit code on in-scope errors.
- A developer error says what failed, where, why and how to fix it; report every error in one run, put the verdict last, and keep stack traces for real crashes.
- In libraries, keep the entry point small, use typed options objects, make the correct path the easy one, return expected failures as values and throw for broken environments, and test the command line and exit codes like any other code.

## Try it

Run `npm run validate:content -- --no-exec --only tracks/first-steps/lessons/variables` and note the output and the exit code (`echo $?` in a POSIX shell). Now break a reference on purpose: in that lesson's `lesson.ts`, change one slug in its `glossary` list to a name that does not exist, and run the same command again. Then run it once more with `--only tracks/first-steps/lessons/variables,glossary`. Grade each run against this chapter: does the message say what, where, why and the fix? Is the exit code right? Did scoping change the severity, and does the output say why? Next, keep the same `--only` prefix and try `--no-exe` in place of `--no-exec`, then `--no-exec --root=tests/fixtures/content`, and note what each run actually did. Revert your change. Finally, write the `--help` text you would want for this tool, in under 30 lines, with two examples and the exit codes, and list which of your lines the current header comment does not cover. Allow about 40 minutes.

## Senior signals

- They give an internal tool's command line a design pass when it gains its fifth flag: one parser, `--help`, unknown flags rejected, and separate exit codes for usage errors and real failures.
- They make sure the command developers run locally and the command CI runs are the same, and close any gap such as an environment variable that changes behaviour.
- They review a tool's error messages by reading its output on a deliberately broken input, and do not approve a message that lacks a location or a next step.

---

Next: [Testing strategy and the pyramid](../03-quality/01-testing-strategy.md)
