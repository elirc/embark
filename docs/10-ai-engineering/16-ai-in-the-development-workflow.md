# AI in the development workflow

> **Reading time:** 18 minutes
> **Prerequisites:** [Code review](../03-quality/05-code-review.md), [Linting, formatting and types as a team contract](../03-quality/06-linting-formatting-and-types.md), [Building agents](06-building-agents.md)
> **Summary:** Use coding agents, review bots and generated tests well: give them specs and guardrails, review their work harder than a person's, keep the decisions written down, and keep learning yourself.

Most of this section is about features that call a model. This chapter is about the models you use while you build anything at all. Three kinds of tool matter here:

- A **coding assistant** suggests code in your editor as you type, or answers questions about code in a chat window.
- A **coding agent** is an agent, in the sense of [Building agents](06-building-agents.md), whose tools are your repository and your terminal. It reads files, edits them, runs commands such as the test suite, reads the output and repeats until it decides it is finished.
- A **review bot** reads a pull request and leaves comments on it, like a reviewer who never gets tired and never knows the history.

The argument of this chapter is short. These tools change how fast code appears. They do not change who is accountable for it. When a generated change breaks production, the postmortem names the person who merged it, not the tool. Being accountable means you can explain every line and would defend it in review as your own.

The engineers who get the most from these tools write sharper specs, keep strong automated gates, review output for code that looks right and is not, and protect their own skill growth.

Hoist is a useful example because much of it was built this way, and its records in `DECISIONS.md` and `PROGRESS.md` show what went well and what did not. How model APIs work is in [Building with the Claude API and the Agent SDK](17-building-with-the-claude-api-and-agent-sdk.md); how an agent loop works inside is in [Building agents](06-building-agents.md) and [Agent reliability](07-agent-reliability.md). This chapter is about how you work alongside these tools.

## What these tools are good and bad at

A language model produces the text that is most likely to come next, given everything in its context. [How large language models work, for engineers](01-how-llms-work-for-engineers.md) explains why. In daily work, the tools are strong where the right answer looks like many answers they have seen before. They are weak where correctness depends on a fact that exists only in your repository, or that only becomes visible when the code runs.

The dangerous output is **plausible-but-wrong code**: code that reads as correct, follows the style of the file, compiles, and does the wrong thing. A person who does not understand a problem usually writes code that looks uncertain. A model writes fluent code whether it has the right answer or not. Fluency is not evidence.

| Task | How the tools usually do | Why | What you do about it |
|---|---|---|---|
| Boilerplate: a new Zod schema shaped like its neighbours, a test file skeleton, a route handler | Well | Thousands of similar examples, and the neighbouring files show the local pattern | Compare against the neighbour it copied; check names and imports |
| Searching and explaining: "where is a completion's XP decided?" | Well for finding candidates | It can read and summarise many files quickly | Open the file it names; it can name a function that does not exist |
| A first draft of a function from a precise spec | Often well | The spec narrows the space of likely answers | Test it against the spec, not against the draft |
| Subtle invariants: the progress merge must be commutative, idempotent and never lower XP | Poorly | The rule lives in a comment and a property test, not in the shape of the code | Point the tool at the test and require it to pass |
| Security boundaries: sandbox attributes, the `event.source` check | Poorly | The insecure version is also common, and it also works | Never accept without the attack tests passing |
| Behavior you only see by running: timing, layout at 360 px, a debounced save racing a reset | Poorly, unless it runs the code | Reading code does not reveal ordering or layout | Gate it with end-to-end tests |
| A framework version newer than most of its training data | Poorly | It writes the older API with full confidence | Instruction files, types and the framework's own docs |

The last row is a live issue in Hoist. Hoist runs on Next.js 16. In this version a page's `params` is a promise that you await. In `app/lessons/[track]/[lesson]/page.tsx` the page does `const { track: trackSlug, lesson: slug } = await params;`. The upgrade guide shipped in `node_modules/next/dist/docs/01-app/02-guides/upgrading/version-16.md` also says the `middleware` file is deprecated and renamed to `proxy`. A tool trained mostly on older code will often read `params.track` directly, or create a `middleware.ts`. The first mistake fails `npm run typecheck`, because Hoist's pages type their props explicitly, with `params` as a promise (`DECISIONS.md`, under "Scaffold", says why props are typed by hand). The second may only produce a deprecation warning, which no gate stops. That gap is one reason the repository has an instruction file, covered below.

## Give the agent a spec

A coding agent's output can only be as good as the task you give it. A vague task, such as "improve the glossary script", produces a large diff that does something near what you meant. A precise task produces a small diff you can check. A good agent task has four parts.

1. **Small.** One behavior change, in a diff a person can review carefully in one sitting. The estimate at the end of this chapter suggests about 300 changed lines as an upper bound.
2. **A "done when" test.** A command or check that passes or fails, so that "finished" is not the agent's opinion.
3. **Constraints.** What must stay true: no new dependencies, no change to the message protocol, no `any`, exit codes unchanged.
4. **Boundaries.** The files it owns, and the files it may not touch.

Hoist's `SPEC.md` already has this shape. Section 9 splits the build into 12 milestones and says "Each ends with a 'done when' test; do not move on until it holds." Milestone 3, for example, is done when "a sample lesson and project pass validation, and deliberately broken copies fail with clear reasons." That is a stop condition a program can check. [Building agents](06-building-agents.md) calls such a program an **oracle**: something that says pass or fail without trusting the worker's opinion. [Estimating, scoping and cutting](../05-delivery/06-estimating-scoping-and-cutting.md) explains how to write these statements well.

Compare milestone 12, which is done when "every item in section 10 is ticked in `PROGRESS.md`." That is a fine checklist for a person and a weak stop condition for an agent, which can tick a box by editing a file. A stop condition the worker can satisfy by writing text is not an oracle, so replace "ticked" with the commands that prove each item.

Here is a Hoist-style task written as a spec. It is an illustrative sketch: the files and functions it names are real, but the `--json` flag does not exist.

```text
Task
  Add a --json flag to scripts/glossary-check.ts. With the flag, print the
  GlossaryReport returned by glossaryReport() as JSON on stdout instead of
  the text from formatGlossaryReport(). Without the flag, output is unchanged.

Done when
  - npm run lint, npm run typecheck and npm test pass.
  - A new test runs the report over a fixture tree with one missing term
    and asserts the JSON lists that slug.
  - npm run glossary:check prints exactly what it printed before
    (save the output before you start and diff it after).

Constraints
  - The script stays read-only and still exits 0 whatever it finds.
  - No new dependencies. JSON field names match the GlossaryReport type.

Do not touch
  - lib/content/ (read it, do not edit it)
  - package.json, PROGRESS.md, DECISIONS.md

Report back
  - The diff, every command you ran with its output, and anything you were unsure about.
```

The spec names the real types, so the agent does not invent a shape. It turns "output unchanged" into a diff you can run, protects the shared records, and asks for evidence rather than a summary.

### Boundaries matter most when agents run in parallel

Hoist's records show both sides of this. For the curriculum expansion, `DECISIONS.md` says "Seven agents wrote in parallel with strict file ownership." None of them edited an existing lesson, project or challenge, or the two log files. Each one appended its new slugs to its own tracks' `track.ts` files and validated only its own part of the content with the validator's `--only` flag. One orchestrating process then bumped the counts, ran the whole tree and merged the reports. Two kinds of name clash still happened, and `DECISIONS.md` records how they were resolved by renaming the later file.

An earlier stretch went worse. Under "Lost log sections", `DECISIONS.md` says "About 40 agents appended to `PROGRESS.md` and this file at once and some appends were lost." Nineteen content sections had to be reconstructed later from `PROGRESS.md` and the content files. The lesson is general: shared files are where parallel workers collide. Give each worker a set of files nobody else writes, and have one owner merge the shared records.

## Repository instructions

An **instruction file** is a file in the repository that coding agents read at the start of a session, so that every session starts with the same project-specific facts. Hoist has two. `AGENTS.md` holds a single block. It tells agents that this Next.js version has breaking changes, and that they should read the relevant guide in `node_modules/next/dist/docs/` before writing any code. `CLAUDE.md`, a file named for one particular tool, contains only the line `@AGENTS.md`, which points that tool at the same block.

`DECISIONS.md` records why both were kept. Under "Scaffold" it says that `next dev` re-adds the `AGENTS.md` block on every run, "so deleting it only creates churn." That small entry is a good model: a decision about how agents are instructed was written down and reviewed like any other decision, instead of living in one person's head.

Instruction files work when they are:

- **Short.** The file is read at the start of every session and uses part of the **context window**, the fixed amount of text a model can consider at once. A long file also dilutes the lines that matter.
- **True.** A wrong line is worse than no line, because the agent follows it with confidence. Check every line when you write it, and again whenever the project changes underneath it.
- **Specific and checkable.** "Run `npm run ci` before you report done" can be verified. "Write clean code" cannot.
- **Pointers, not copies.** Hoist's `AGENTS.md` does not restate the Next.js 16 changes. It points at the docs that ship with the installed version, so the instructions stay right when the version moves.
- **Owned.** Changes go through review, like code.

| Line in an instruction file | Weak or strong, and why |
|---|---|
| "Follow best practices." | Weak: nothing to check, and every reader fills it in differently |
| "Use two-space indentation." | Weak: Prettier (`npm run format`) already sets it, so the line costs context and adds nothing |
| "Run `npm run ci` (lint, typecheck, unit tests, content validation) and include its output." | Strong: one command, a checkable result, evidence in the report |
| "Never edit `PROGRESS.md` or `DECISIONS.md`; put notes for them in your report." | Strong: protects shared records, and says what to do instead |
| "Before writing Next.js code, read the guide in `node_modules/next/dist/docs/`." | Strong: names the known trap and the source of truth |

Leave out anything a tool already enforces, essays about the architecture, and rules the team does not follow. If a machine can check a rule, a lint rule or a test beats a sentence.

## Guardrails that do not depend on attention

Attention is the scarcest resource in a team that uses agents: you read the first generated diff of the day carefully and skim the fifteenth. A **gate** is a check that runs on every change whether anyone is paying attention or not, and blocks the merge when it fails. Gates do not know who wrote the code. They hold for a tired person and a confident tool alike.

Hoist's gates run in `.github/workflows/ci.yml`. The `ci` job runs `npm run ci`, which is `npm run lint && npm run typecheck && npm test && npm run validate:content`. The `build` job runs `npm run build` and then `npm run perf:budgets`. The `e2e` job runs the Playwright suite.

| Gate | Where | A generated mistake it catches |
|---|---|---|
| Types | `tsc --noEmit` with `strict: true` in `tsconfig.json` | Reading `params.track` without awaiting; a property that does not exist on `Completion` |
| Lint | `eslint . --max-warnings=0` | Unused variables left from an approach the agent abandoned halfway |
| Property tests | `tests/unit/merge-properties.test.ts` | A "simplified" merge that is no longer idempotent or that lowers XP |
| Content validator | `scripts/validate-content.ts` | A lesson whose reference solution fails its own checks, a wrong example that passes, a link to a lesson that does not exist |
| Size budgets | `scripts/perf-budgets.ts` | A heavy import that pushes the landing page past 200 KiB of gzipped first-load JavaScript; its table also shows when the editor leaks into a page's first load |
| End-to-end tests | `npm run test:e2e` | A flow that works in a unit test and breaks in a real browser |

The content validator is the strongest gate in the repository for generated work. Its header lists five steps: layout, schemas, references, standards and execution, and the last runs every reference solution and wrong example in headless Chromium. Fluent lesson text with a solution that fails its own checks does not get past it.

Be honest about which checks are gates and which are reports. `scripts/glossary-check.ts` says in its header that it "never writes anything" and "exits 0 whatever it finds." It is a useful report for authors, but it is not part of `npm run ci`, so it catches nothing unless someone reads its output. A check only protects you from mistakes made while nobody is paying attention if it can fail the build.

### Watch the gates themselves

An agent told to make the build pass can weaken the gate instead of fixing the code: deleting a failing test, adding `.skip`, adding an `eslint-disable` comment, casting to `any`, or raising a budget constant. Review any diff that touches tests, lint configuration, `tsconfig.json`, CI files or budgets with extra care. Say in your instruction file that changing them is out of scope unless the task says otherwise.

Gates can still move for good reasons. In `scripts/perf-budgets.ts`, the search index budget sits next to a comment giving the document count and size after the curriculum expansion, and pointing to the matching entry in `DECISIONS.md`. That is the right way to move a gate: the number changes together with a written reason a reviewer can check. A budget raised without comment inside a generated diff is the wrong way.

When you see the same review comment on generated code twice, turn it into a rule a machine checks. [Linting, formatting and types as a team contract](../03-quality/06-linting-formatting-and-types.md) shows how.

## Reviewing generated code

Everything in [Code review](../03-quality/05-code-review.md) still applies, and generated code needs more, for two reasons. A person's code carries signs of how well they understood the problem, such as a hesitant comment or a question in the description; generated code is evenly fluent, so those signs are missing. And there is no author to ask "why?" If you generated it, you are the author. So review generated code harder than a colleague's.

**Read every line.** If you cannot explain a line, it does not merge. "The agent wrote it and the tests pass" is not an explanation.

**Read the tests first, and check that they would fail.** Break the implementation by hand: flip a condition, return early, swap two arguments. Run the tests. If nothing fails, the tests do not test that line. This is the "would this test fail if the code were wrong?" question from [Code review](../03-quality/05-code-review.md), and with generated tests the answer is "no" more often.

**Look for invented APIs.** A model can call a method that does not exist, pass an option that a library never had, or use a function from a different version. In TypeScript the type checker catches many of these. It does not catch mistakes inside strings: command-line flags, environment variable names, CSS class names, route paths, Markdown links. In Hoist, a link from a lesson to `/reference/<slug>` is only a string, so it is the validator's references step that catches a slug the model made up.

**Look for silent behavior changes.** Agents often tidy up code near the task without saying so. Suppose you ask an agent to add a hypothetical `attempts` counter to each completion. The real rule in `lib/progress/merge.ts` is:

```ts
function mergeCompletion(a: Completion, b: Completion): Completion {
  return {
    itemType: a.itemType,
    itemId: a.itemId,
    xp: Math.max(a.xp, b.xp),
    solutionRevealed: a.solutionRevealed || b.solutionRevealed,
    completedAt: Math.min(a.completedAt, b.completedAt),
  };
}
```

The agent returns the version below. It is an illustrative sketch, not code from the repository, and `attempts` does not exist on `Completion`.

```ts
function mergeCompletion(a: Completion, b: Completion): Completion {
  const newer = a.completedAt >= b.completedAt ? a : b;
  return { ...newer, attempts: a.attempts + b.attempts };
}
```

It reads well and is shorter. It is wrong in four ways. It can lower XP when the newer copy has less. It drops the rule that a revealed solution stays revealed. It keeps the later completion time instead of the earliest. And summing `attempts` breaks idempotence: merging a copy with itself doubles the count, so a replayed offline queue would inflate it. The description said "added attempts", and none of these changes were mentioned. Hoist's property tests catch this one: "is idempotent" and "unions completions, keeps the highest XP and earliest time, and ORs reveals" both fail. Without those tests, a reviewer would need to remember the rules in the comment at the top of `merge.ts`.

**Check the scope.** If the diff touches files the task did not mention, ask why, and split or reject the extra changes.

**Check the report against the evidence.** An agent's final summary may say "all tests pass" when it ran only some of them, or ran them before its last edit. Trust CI, or run the commands yourself. Hoist's `PROGRESS.md` shows the habit. The milestone 11 section was rebuilt "from that agent's final report and checked against the code," and its "Verified" list says which evidence came from the agent and which came later.

Add these questions to the [code review checklist](../templates/code-review-checklist.md) when a change was generated:

- [ ] I have read every line, and I can explain every line.
- [ ] I broke the implementation in at least one place and a test failed.
- [ ] Every library call, option, flag, route and link exists in the version we use.
- [ ] The diff changes nothing the description does not mention.
- [ ] No test, lint rule, type setting, budget or CI step was weakened.
- [ ] The commands in the report were run on the final version of the code.

## Generated tests

"Write tests for this function" is a common request and an easy one to get wrong. Separate two kinds of test.

A **characterization test** records what the code does today, right or wrong. [Refactoring safely](../03-quality/04-refactoring-safely.md) uses them as a safety net before you change code you do not yet understand. A **specification test** states what the code should do, taken from the spec or the requirement, and written without reading the implementation.

When a model writes tests by reading a function, it writes characterization tests. If the function has a bug, the test asserts the bug, and now the bug is protected. Suppose the merge capped a day's minutes at 1,400 instead of the 1,440 that `MAX_MINUTES_PER_DAY` in `lib/progress/merge.ts` defines. A test generated from that code would assert 1,400 and pass. A test written from the requirement "minutes are capped at one full day" would fail and find the bug.

| | Characterization test | Specification test |
|---|---|---|
| Source of the expected value | The code as it runs today | The spec, the requirement, or a worked example |
| Finds existing bugs | No; it protects them | Yes |
| Best use | Before refactoring code you do not understand | New behavior, and every invariant you care about |
| What a tool produces when given only the code | This kind | Only if you give it the spec |

Two more patterns to watch for in generated tests:

- **Over-mocking.** A **mock** is a stand-in for a real collaborator that records how it was called. A test that mocks every collaborator and then asserts that a mock was called is testing the mocks. A runner test that replaces the worker with a mock and checks that `postMessage` was called passes even if the message would fail the protocol schema.
- **Weak assertions.** `toBeDefined()`, "renders without crashing", and large snapshots nobody reads. They make coverage numbers rise without checking behavior.

To use generated tests well, write the list of test names yourself, from the spec, before the tool writes anything. Each name is a behavior: "keeps the highest XP", "a replayed event changes nothing". Let the tool fill in the bodies. Then break the code once per test and confirm each one fails. For invariants, ask for property tests like those in `tests/unit/merge-properties.test.ts`, which check commutativity, associativity and idempotence over many seeded random inputs. [TDD and property thinking](../03-quality/02-tdd-and-property-thinking.md) covers how to choose properties.

## Review bots

A review bot's value is its **signal-to-noise ratio**: of all the comments it leaves, the share that lead to a change someone agrees with. If a bot leaves twenty comments on every pull request and two matter, people learn to ignore all twenty, including the two. Measure this directly. Take the last 30 pull requests, count the bot's comments, and count how many led to a change. That fraction tells you whether the bot is helping.

To raise the ratio, turn off anything a formatter or linter already enforces, and keep the categories where the bot does well on your code, such as missing error handling. When it finds the same real problem several times, write a lint rule or a test for it. A deterministic rule is cheaper and never misses a case.

Be clear about who owns the decision. A bot comment is a suggestion. It never blocks a merge on its own authority. The human reviewer decides whether to act on it. If they agree, they restate it with their own label (blocking, suggestion, question or nit) and a reason. "The bot approved it" is never a substitute for a person's approval, because the bot cannot be accountable for what ships.

## Records and accountability

Generated code arrives fast, and the reasons behind it get lost just as fast. The code shows what was done; only a written record shows why.

**Commit messages that explain why.** A tool can draft a commit message from the diff, but the diff already says what changed. Edit the draft so it says why: the problem, the choice, the alternative you rejected. A future reader running `git blame` needs the reason, not a list of files.

**Decisions logged by people.** `SPEC.md` asks for every choice made where the spec is silent to be recorded in `DECISIONS.md`. An agent can propose an entry, but a person reads it, checks it against the code and accepts it, and from then on that person owns it. In Hoist's curriculum expansion the seven agents did not edit `DECISIONS.md` at all; the orchestrator merged their reports into it. That is the pattern to copy.

**Mark where evidence came from.** When Hoist's lost log sections were rebuilt, `DECISIONS.md` says each one opens with a "Reconstructed" line, and the milestone 11 entry in `PROGRESS.md` separates the agent's claims from checks made later. A reviewer can then judge how far to trust each line.

**A written memory a reviewer can check against.** `SPEC.md` ends its build plan with this instruction: "If a session ends mid-build, the next one starts by reading `PROGRESS.md` and `DECISIONS.md`, running the full check suite, and resuming at the first unfinished milestone." It works the same for a person back from a week away and for a fresh agent session with no memory of the last one. And if a pull request claims to finish a milestone, a reviewer can check `PROGRESS.md` for how that was verified.

Marking generated code, for example with a trailer line in the commit message, helps later analysis, but it moves no accountability. The name on the merge is still yours.

## Learning while using AI

This section is mostly for junior engineers, though it applies to anyone learning a new area.

Skill grows when you struggle with a problem at the edge of your ability and get feedback. [How to use this material](../00-how-to-use-this.md) calls this deliberate practice. A coding tool removes exactly that struggle. You can ship more in your first year with one and learn less than you would have without it. The risk is that you do not notice, because your output looks like the output of someone more experienced.

You do not need to give up the tools. Use them in a way that keeps the practice.

- **Write it yourself first, sometimes.** Once a week, do a task at the edge of your ability without the tool, then compare with the tool's version and work out which is better and why. It is the compare-and-explain loop from [How to use this material](../00-how-to-use-this.md), with the tool as the second opinion.
- **Explain the generated code back.** Before opening a pull request, write in the description, in your own words, how the code works and why it is correct. A sentence you cannot finish is a gap to fill before you merge.
- **Predict before you run.** Write down which tests you expect to pass and fail. A wrong prediction is feedback on your understanding.
- **Use the tool as a reviewer of your code.** Write the code yourself and ask the tool to find problems. You keep the struggle and still get fast feedback.
- **Debug without it, on purpose.** Work a bug through [the debugging method](../01-foundations/02-the-debugging-method.md) with your own hypotheses before asking. Debugging is the skill a tool most easily hides from you.
- **Log your tool decisions.** Record in your decision log when you accepted a generated approach and what you expected, then check later whether it held.

The skill that matters more as these tools improve is judgment: knowing what to ask for and recognising what is wrong. You only build it by understanding the code yourself.

## Measuring impact honestly

People feel faster with these tools, and feeling faster is not the same as being faster. Measure, and measure the right things.

Weak measures count output: lines generated, the share of code written by a tool, suggestions accepted. More code is not the goal. Better measures follow a change from start to production and beyond:

- **Lead time**: from starting a task to merging it.
- **Review time** per pull request, and how many review rounds it needs.
- **Change failure rate**: the share of merged changes that are reverted or need a fix within a window you choose in advance, such as two weeks.
- **Escaped defects**: bugs found after merge, traced back to the change that introduced them.
- **Rework**: time spent changing code that was merged recently.

Compare like with like. Pick similar tasks done with and without the tools, over several weeks, so that a burst of early enthusiasm does not decide the result.

### A back-of-envelope estimate: review becomes the limit

All numbers here are rough estimates for illustration, not measurements from Hoist. The review rate of about 200 lines an hour assumes careful reading of code you did not write; your own rate may differ.

Take one 300-line change. Written by hand, say it takes an engineer 3 hours, and a colleague reviews it in 45 minutes.

```text
by hand:     180 min writing + 45 min peer review                   = 225 min of people time
generated:    15 min writing the spec
            + 90 min reviewing it yourself (300 lines at ~200 lines/hour)
            + 45 min peer review                                    = 150 min of people time
saving:      225 - 150 = 75 min, about a third
```

The saving is real, but it is a third, not ninety percent, because someone still has to understand every line. Now let the spec be vague and the diff grow to 1,200 lines. Your own review alone is 1,200 / 200 = 6 hours, which is already more than writing the original change by hand.

Scale it to a team. Four engineers each run five agent tasks a day at 300 lines each:

```text
4 engineers x 5 tasks x 300 lines        = 6,000 lines a day
6,000 lines / 200 lines per hour          = 30 hours of careful review a day
4 engineers x 8 hours                     = 32 hours available
```

Review would take nearly the whole team's day, leaving almost no time for specs, design or anything else. In practice the review gets skimmed, and skimmed review is where plausible-but-wrong code gets through.

For Hoist, I would choose three rules. First, cap generated changes at about 300 lines and one behavior each, because that keeps one person's review near an hour and a half. Second, point agents first at work with a strong oracle, such as new content under `npm run validate:content` and pure functions with property tests. There the gates carry much of the checking, and a reviewer can focus on teaching quality and design. Third, keep changes to the sandbox in `lib/runner/` small and closely reviewed by a person, with the attack tests required, because no gate can prove that a sandbox is secure. The cost is that fewer tasks go to agents than they could produce in a day. I would accept that cost, because code that arrives faster than anyone can understand it is a liability, not a saving.

## Key takeaways

- Coding tools change how fast code appears, not who is accountable for it; you must be able to explain and defend every line you merge.
- Give an agent a small task with a "done when" check a program can run, explicit constraints, and the files it owns and may not touch, as Hoist's milestones and parallel content passes show.
- Keep instruction files short, true and pointing at sources of truth, and rely on gates such as types, lint, property tests, the content validator and size budgets that work whether or not anyone is paying attention.
- Review generated code harder than a colleague's: break it to check the tests, look for invented APIs and silent behavior changes, and prefer specification tests to tests derived from the code.
- Keep decisions and reasons in written records owned by people, measure lead time and failure rate rather than lines generated, and keep part of your work tool-free so your own skill keeps growing.

## Try it

In a scratch repository, not Hoist's working tree, set up a small TypeScript project with Vitest and a strict `tsconfig.json`. Add a pure function to work on, for example a merge of two `{ id, xp, completedAt }` lists that keeps the highest XP and the earliest time per id, with two tests.

1. Write a task spec in the shape shown in "Give the agent a spec": the change (for example, also keep a `revealed` flag that stays true once set), a "done when" command, constraints, and files it may not touch. Take ten minutes, no more.
2. Give the spec to any coding tool you have access to and let it work.
3. Review the result with the [code review checklist](../templates/code-review-checklist.md) and the generated-code questions from this chapter. Break the implementation in two places and check that a test fails each time.
4. Record every defect you find in a table with three columns: the defect, what caught it (type checker, lint, a test, your reading, or nothing yet), and which gate could catch it next time.

Finish by writing three sentences on which part of your spec prevented a mistake, and which mistake your spec failed to prevent.

## Senior signals

- They hand agents small tasks with a checkable "done when", explicit constraints and file boundaries, and they refuse generated diffs too large to review properly.
- They review generated code by breaking it, by checking every API and link against the version in use, and by treating any weakened test, rule or budget as blocking.
- They keep the reasons for decisions in written records owned by people, measure the tools by lead time and failure rate, and coach juniors to explain generated code back before it merges.

---

Next: [Building with the Claude API and the Agent SDK](17-building-with-the-claude-api-and-agent-sdk.md)
