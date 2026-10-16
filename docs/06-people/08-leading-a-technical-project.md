# Leading a technical project

> **Reading time:** 18 minutes
> **Prerequisites:** [Influence without authority](02-influence-without-authority.md), [Estimating, scoping and cutting](../05-delivery/06-estimating-scoping-and-cutting.md), [Running meetings and design reviews](04-meetings-and-design-reviews.md)
> **Summary:** Take a multi-week project with several engineers from kickoff to landing: goals, milestones, a risk list, delegation, status and handover.

The first time you lead a project, it is tempting to treat the role as "the engineer who does the hardest parts and also answers questions". That works for about a week. Then two people are blocked on a decision you have not made, a third is polishing something nobody needs yet, and you are deep in a debugger, unaware that the plan has drifted.

A **project lead** (often called a tech lead) is the engineer accountable for one project landing well. It is a role, not a job title. This chapter covers the mechanics of that role on one project of a few weeks with a few engineers.

The argument is simple. **A project lead's job is to keep everyone working on the most important unknown.** An **unknown** is a question whose answer changes the plan: will this approach work, how long will this part take, will this other team say yes. Early on the important unknowns are technical. Late in a project they are about verification and handover. The tools for keeping people pointed at them are not heroics or meetings. They are a small set of written documents, kept current.

| Artifact | Question it answers | Updated when | Typical length |
|---|---|---|---|
| Kickoff note | What are we doing, what are we not doing, how will we know we are done? | Once, then only when goals change | One page |
| Milestone list | What will be true at the end of each stage, and in what order? | When a milestone lands or the plan changes | Half a page |
| Risk list | What could hurt us, how would we notice, and what are we doing about it? | Weekly, and whenever a signal fires | Five to eight rows |
| Decision log | What did we choose where the plan was silent, and why? | Every time a choice is made | A few lines per entry |
| Status note | What does a reader need to decide or know this week? | Weekly | Under 200 words |
| Handover note | What shipped, what was verified, what is still open, and who owns it now? | At landing | One to two pages |

The rest of the chapter shows each one in use on a single running example.

## The running example: a separate origin for the sandbox

Hoist runs learner code in an `<iframe sandbox="allow-scripts allow-forms">` (the attribute is `SANDBOX_ATTRIBUTE` in `lib/runner/srcdoc.ts`) without `allow-same-origin`, so the frame has an opaque origin and cannot read the app's cookies or storage. `SECURITY.md` records one residual risk under "Residual risk: self-navigation of the frame". Learner code can still navigate its own frame, for example with `location.href = "/api/progress"`. The request carries no cookies and the frame cannot read the response, but it still reaches the app's own server, because a `srcdoc` frame resolves URLs against the parent page.

The same file recommends a fix in four steps: add a static `public/sandbox/frame.html`; make `createFrameTransport` in `lib/runner/frame-transport.ts` load that URL instead of setting `srcdoc` when `NEXT_PUBLIC_HOIST_SANDBOX_ORIGIN` is set; in dom mode, send the learner's HTML over the message port and have the runtime build the document itself; and make the sandbox host answer only `/sandbox/*` and never set cookies. The `README.md` environment table marks the variable as "not implemented". `DECISIONS.md`, under "Milestone 12 — security review and CI", explains why: step 3 is runtime and executor work, too large for the small change that review allowed.

So this is real, unfinished work with a known hard part. In this chapter you lead it, with three weeks and three engineers: Kofi, who knows the runner well; Mei, who has done most of the end-to-end testing; and Sam, who joined two months ago. The people and the plan are invented. The code paths and the design are real.

## What a project lead is responsible for

You are responsible for four things.

1. **The outcome.** Not "the tickets got closed" but "the self-navigation risk is gone, and nothing else broke".
2. **The plan.** A written order of work, ordered by risk rather than ease, in which everyone knows their part.
3. **The risks.** You know what could hurt the project, you can notice it early, and someone is acting on each serious one.
4. **Communication.** Everyone who depends on the project knows what they need to know without having to ask.

You are not responsible for doing all the hard parts yourself. Doing them yourself is one of the most common ways new leads fail: you are absorbed in your own task for days at exactly the moments when someone needs a decision. A rough rule, an estimate rather than a measured figure: with three engineers, expect the lead work in this chapter to take a third to a half of your time. Take engineering work that is real but not on the critical path, so you can drop it for a day without blocking anyone. [Ownership and judgment](05-ownership-and-judgment.md) covers owning an outcome in general; this chapter is the specific version.

## Kickoff

A **kickoff** is where the project's purpose and boundaries are written down and agreed, usually in one short meeting with a one-page note as the pre-read. [Running meetings and design reviews](04-meetings-and-design-reviews.md) covers the meeting. Here the focus is the note.

The note has four parts.

- **Goals.** One to three sentences on what will be different when the project lands, stated as outcomes.
- **Non-goals.** Things a reasonable person might expect to be included that are not. Non-goals do more work than goals, because they stop scope from growing quietly.
- **"Done when" tests.** Observable, binary checks that tell everyone the project is finished. [Estimating, scoping and cutting](../05-delivery/06-estimating-scoping-and-cutting.md) explains how to write good ones.
- **Owners.** One named person per area, and one named person (you) for the whole.

Here is the kickoff note for the running example. It is an illustrative sketch, not a document from the repository.

```text
Project: sandbox on its own origin            Lead: you      3 weeks

Goal
  Learner code that navigates its own frame can no longer reach the
  app's server. The SECURITY.md residual-risk section can be closed.

Non-goals
  - No change to the message protocol version (lib/runner/types.ts).
  - No change to what learners see or how any run mode behaves.
  - No new hosting provider. The second hostname points at the same server.
  - Turning the setting on in production is a separate decision.

Done when
  1. With NEXT_PUBLIC_HOIST_SANDBOX_ORIGIN set, a dom-mode program running
     location.href = "/api/progress" produces a request to the sandbox
     host and none to the app host (Playwright request log).
  2. tests/e2e/runner-*.spec.ts, sandbox-security.spec.ts and
     security-sandbox-escapes.spec.ts pass with the variable set AND unset.
  3. The sandbox host answers only /sandbox/* and sets no cookies (test).
  4. README environment table and SECURITY.md describe the new behaviour.

Owners
  Runtime and executor (dom document built from port): Kofi
  Frame transport, frame.html, host rules:              Sam (pairs with Kofi)
  Test matrix and request-log assertions:              Mei
  Whole project, decisions, status:                     you
```

Notice two things. The non-goal "turning the setting on in production is a separate decision" is doing real work: it means the project can land with the setting off, which gives you a safe place to cut later. And "done when" item 2 says "set and unset". Without that, someone could make the new path work by quietly breaking the old one.

## Milestones that prove something

A **milestone** is a point in the plan where something new is true and can be checked. A milestone that only describes activity ("work on the runtime") tells you nothing. A milestone that proves something ("dom mode runs a learner's document built by the runtime, and the existing dom tests pass") retires an unknown.

`SPEC.md` section 9, "Build plan", is a good model. It splits the build into 12 milestones, "engine first and content track by track", and says: "Each ends with a 'done when' test; do not move on until it holds." Milestone 2's test is that "unit and Playwright tests cover an infinite loop, a syntax error, a runtime error, a two-file import, a pen drawing and a mocked request". Each item is a question about the sandbox that could have had the answer "no". [Estimating, scoping and cutting](../05-delivery/06-estimating-scoping-and-cutting.md) explains why that order works; in short, the riskiest work, the runner and the checker, comes before the 91 lessons that depend on it.

Apply the same rule to the sandbox project. The easy steps are a static HTML file and a branch in the frame transport. The hard step, the one `DECISIONS.md` says was too big before, is making the runtime build the dom-mode document from files sent over the port. So that comes first, even though the first week then has nothing visible to show.

| Milestone | Proves | Done when | End of |
|---|---|---|---|
| 1. Runtime builds the document | The hard step works at all | dom mode builds its document from port messages while still using `srcdoc`; `runner-dom.spec.ts` passes unchanged | Week 1 |
| 2. Frame loads from a URL | The transport change is contained | With the variable set, all `tests/e2e/runner-*.spec.ts` pass against a second local hostname | Week 2 (mid) |
| 3. The risk is gone | The goal is met | The self-navigation request reaches only the sandbox host; security specs pass set and unset | Week 2 (end) |
| 4. Landed | Others can own it | Docs updated, handover note written, decision on production recorded | Week 3 |

Milestone 1 is deliberately done on the old `srcdoc` path, so only one thing changes at a time. If the runner tests fail, the document-building code is the cause, not the new hostname.

Compare the opposite order: the quick frame file and transport branch first, the runtime change in week 2. At the end of week 1 everything looks green, and the real unknown is still open. That is the most common way a plan looks healthy and is not.

## A risk list you actually use

Most risk lists are written at kickoff and never opened again. A useful one gives each risk a **signal** and a **next action** with an owner, and is short enough to review in five minutes.

A **signal** is the observable thing that tells you a risk is becoming a problem. Without one, a risk is only a worry. "The runtime change might be hard" is a worry. "If `runner-dom.spec.ts` has more than two failures we cannot explain by Wednesday of week 1, the estimate is wrong" is a signal.

Here is the list for the running example at the start of week 1. It is an illustrative sketch.

| Risk | Likelihood | Impact | Signal | Next action | Owner |
|---|---|---|---|---|---|
| A document built by the runtime behaves differently from `srcdoc` (script order, inline handlers) | Medium | High: dom-mode projects break | `runner-dom.spec.ts` failures we cannot explain by Wednesday | Kofi writes the order-of-execution test first; you review Tuesday | Kofi |
| Two local hostnames are awkward to run, so people skip the new path | High | Medium: the new path goes untested | Anyone says "I only tested with it unset" | Mei adds one script that starts both hosts; it goes in the README | Mei |
| Shared test machine makes end-to-end runs noisy | Medium | Medium: false failures waste days | A spec fails, then passes alone | Run the security specs on a quiet machine before each milestone | Mei |
| The sandbox host accidentally serves app routes | Low | High: the fix does nothing | The host-rules test is missing or skipped | Test written in milestone 2, not 4 | Sam |
| Sam is blocked and does not say so | Medium | Medium | No pushed commits for two days | Daily 10-minute pairing check with Kofi in week 1 | you |

The third row is not invented caution. `PROGRESS.md` records runs on a dev server "shared with three other agents" that "were noisy (page loads over 30 s, `ECONNRESET`)", and a test run that "failed only because another agent's `next build` deleted `.next` under that server". When several people share one machine, environment failures belong on the list.

The last row is deliberate too. People risks are risks, and writing them down, privately if needed, makes you act on them.

To keep the list alive:

- **Review it weekly**, in the same slot, and before every status note.
- **Close risks** when their signal can no longer fire. A list that only grows stops being read.
- **Promote risks that fire.** A fired signal means a problem; it moves into the status note with a decision attached.
- **Add a row for each surprise**, even late. That gap feeds the retrospective.

## Delegating well

**Delegating** means giving someone a piece of the outcome, with authority to make decisions inside it. A task list tells people what to type. Delegation tells them what must be true and lets them work out how.

Compare two ways of handing Sam the transport work.

| Weak: steps | Strong: outcome and context |
|---|---|
| "Add `frame.html` with the CSP meta tag. Add an `if` in `createFrameTransport`. Post `connect` to the origin." | "Outcome: with the variable set, the frame loads from the sandbox host and every runner spec passes. Context: SECURITY.md lists the design; Kofi owns how the runtime builds the document. Constraints: protocol stays v1; no change when the variable is unset. You decide: file layout and how the variable is read. Check with me: anything that changes the CSP. Done when: milestone 2's test passes." |

The weak version is faster to write and slower in every other way. Sam cannot handle a surprise, because he does not know what the steps were for. The strong version takes five minutes longer and lets him choose sensibly without asking. The "check with me" line names the few decisions you keep, so everything else is clearly his.

**Match work to growth.** Give each person at least one piece slightly beyond what they have done before, with support that matches the stretch. The transport change is a stretch for Sam, is off the critical path in week 1, and he pairs with Kofi. Giving Sam the runtime change would put the newest person on the riskiest unknown, which is bad for him and for the plan. Giving Kofi the transport work would be safe and teach nobody anything. [Mentoring and pairing](03-mentoring-and-pairing.md) covers the pairing side.

**Decision rights in writing.** People cannot work independently if every unclear point needs you. `SPEC.md` section 1 has one rule for everyone who builds Hoist: "When the spec is silent, choose the simplest option that fits the section 3 principles and log the decision in `DECISIONS.md`. Do not stop to ask." That sentence grants the decision, gives the test for making it, and requires a record the lead can review later. Your project can use the same rule, scoped to its non-goals.

### A shared log as the coordination artifact

The Hoist build is itself an example of parallel work coordinated through writing. Many workers, engineers or agents, built it in parallel, and the coordination happened in two files, not in meetings. `SPEC.md` section 1 says to keep a `PROGRESS.md` and, "after every milestone, record what shipped, what was verified, and what is open". Section 9 says that if a session ends mid-build, "the next one starts by reading `PROGRESS.md` and `DECISIONS.md`, running the full check suite, and resuming at the first unfinished milestone." Any worker could pick up from the log alone.

Several patterns from that build are worth copying:

- **Fix the contracts first.** Milestone 1 shipped the shared types later milestones depended on, `lib/runner/types.ts` and `lib/checker/types.ts`, before the runner or checker existed. People could then build on both sides of a boundary at once.
- **Strict file ownership.** In the curriculum expansion recorded in `DECISIONS.md`, seven workers wrote in parallel. Each owned its own new files, none edited `PROGRESS.md` or `DECISIONS.md`, and each checked only its own scope with the validator's `--only` filter (`lib/content/scope.ts`). One coordinator raised the totals, ran the full validator, and merged the reports.
- **Resolve clashes by rule.** When two parallel workers picked the same name, the later file was renamed. A boring rule decided in advance beats a debate each time.

The build also shows how a shared log can fail. `DECISIONS.md` records that "about 40 agents appended to `PROGRESS.md` and this file at once and some appends were lost". The milestone 11 product section was rebuilt from that worker's report and the code, nineteen content sections from their surviving `PROGRESS.md` entries and the content files, and both files now open with a table of contents because their sections sit in the order they were written. The coordination document needs the same care as the code: give each section one writer, or have workers report to one person who merges, as the later curriculum expansion did.

## Status that leads with decisions

[Communicating technical ideas](01-communicating-technical-ideas.md) gives the format for a personal weekly update: done, next, risks, asks. A project status note keeps those parts but leads with **what the reader must decide**, then each milestone against its date, then what changed. Project status goes to people with less context than you, such as a manager or the owner of a neighbouring system. If the one thing you need from them is in the fourth paragraph, it will be missed.

Here is week 2's note for the running example. Priya is the team's manager. It is an illustrative sketch.

```text
Sandbox origin, week 2 of 3. Status: on track, one decision needed.

Decision needed (Priya, by Thursday)
  Land with the setting OFF in production and turn it on as a follow-up,
  or hold the project a week to turn it on now. We recommend OFF: it
  meets the goal in every environment that sets the variable, and
  turning it on needs a DNS change we do not control.

Milestones
  1 Runtime builds the document   done (Mon wk 2, 1 day late)
  2 Frame loads from a URL        done (Wed wk 2)
  3 Risk gone                     on track for Fri wk 2
  4 Landed                        on track for Fri wk 3

Changed since last week
  - Milestone 1 slipped 1 day: inline script order differed; fixed
    with a test. Risk row closed.
  - New risk: Firefox and WebKit not in our Playwright projects.
    Signal and action added to the risk list.
```

A reader who stops after four lines knows what you need and by when. The milestone 1 slip is stated plainly with its cause, not hidden in "minor delays".

## When the plan breaks

Plans break. A lead is judged less on whether the plan held than on how quickly the team knew it had stopped holding, and what happened next.

**Slip early.** When a signal fires or your estimate changes, say so. If milestone 1 is due Friday and on Tuesday Kofi finds failures nobody predicted, the note goes out on Tuesday. A slip announced four days early is a planning input for everyone downstream. Announced on the due date, it is a surprise, and surprises cost trust.

**Re-plan in the open.** Do not quietly move dates in a tracker. Write the new plan where the old one was, keep the old date visible, and say in a sentence or two what changed and why: "Milestone 1: was Fri wk 1, now Mon wk 2. Inline scripts ran in a different order when the runtime wrote the document; we added a test and fixed it." People trust a plan that changes when they can see how and why.

**Cut scope before you cut quality or add people.** The general levers are in [Estimating, scoping and cutting](../05-delivery/06-estimating-scoping-and-cutting.md). Here the kickoff note helps. Because turning the setting on in production was already a non-goal, the obvious cut is to land with it off and record enabling it as an open item. That cut was planned before work started, so taking it in week 3 is routine, not a crisis.

Do not cut the "set and unset" test matrix. It proves the old path still works, and cutting it would turn a scope cut into hidden risk.

## Landing the project

**Landing** a project means the outcome is verified, the next owners can run the code, and anything unfinished is written down where they will find it.

**Verification.** Run every "done when" test from the kickoff, in the configuration that matters, and record the command, the date and the conditions. "Security specs pass" is weaker than "`sandbox-security.spec.ts` and `security-sandbox-escapes.spec.ts`, variable set and unset, against a production build, on a named date, all passed". The second version can be checked and repeated.

**Handover.** Write down who owns the code from now on and update the documents they will read first. For the running example that means the `README.md` environment table (which today says "not implemented"), the residual-risk section in `SECURITY.md`, and an entry in `DECISIONS.md` for each choice the project made. A good test of the handover note is the one `SPEC.md` uses for the whole build: could someone who was not on the project start from these files alone?

**The open-item pattern.** Some things will not be verified when you land. Record them as open, with evidence, rather than claim them. `PROGRESS.md` has a clear example. Its acceptance section lists the Lighthouse requirement: a performance score of at least 90 on the landing page and a lesson page. It was met on 2026-10-02 with medians of 96 and 97. On 2026-10-15, after more changes, it was measured with the laptop on battery and the CPU at 1.0 GHz: the landing page scored 85 to 94, the lesson page 84 to 85, and the editor took about 6 seconds to become interactive under 4x CPU throttling, against a 2-second budget. First-load JavaScript had not changed, and with no throttling the editor was ready in under 850 ms, so the machine was the likely cause. But "likely" is not "verified". The file says to "treat this item as met on 2026-10-02 and unverified for the 2026-10-15 code", and names what would close it: `npm run perf` on AC power.

That entry has every part an open item needs:

| Part | In the Lighthouse entry |
|---|---|
| The claim | Performance at least 90 on two pages |
| The last real evidence, with date | 96 and 97 on 2026-10-02 |
| What is uncertain and why | 2026-10-15 runs were on battery at 1.0 GHz, so not comparable |
| What would settle it | `npm run perf` on AC power |
| Status in plain words | Met then, unverified now |

The rest of that file works the same way: its acceptance summary counts items as met, partly met or not met, and the reconstructed milestone 11 section says which evidence came from the original worker and which was checked later. Recording an item as unverified costs a little at landing. Claiming it and being found wrong later costs much more.

## After: a short retrospective

A **retrospective** is a short review, after landing, of how the work went, so the next project goes better. It is lighter than the blameless postmortem used for production failures ([Incident response and postmortems](../05-delivery/05-incident-response-and-postmortems.md)): about 45 minutes, with the documents you already kept as its input.

Put the kickoff note, the first and last versions of the risk list, and the status notes side by side. Then ask:

1. **Did we meet the goals, and did the non-goals hold?** If scope grew, where did it come in?
2. **Which risks fired, and did their signals fire early enough to help?** A risk that fired with no warning needed a better signal.
3. **What hurt us that was not on the list?** This is the most useful question, because it shows what kind of risk you tend to miss.
4. **Where was the plan's order wrong?** Was the hardest unknown really first?
5. **What one or two things will we do differently?** Each gets an owner. More than two rarely happen.

Ask each person to write their answers before the meeting, so the quietest view is on the page before the loudest person speaks. Keep the result to half a page, stored with the project's other documents. Over several projects these notes show whether your planning is improving, as a personal decision log does ([How to use this material](../00-how-to-use-this.md)).

## Key takeaways

- A project lead's job is to keep everyone working on the most important unknown; the tools are a few written documents kept current, not heroics or extra meetings.
- A kickoff note with goals, non-goals, "done when" tests and named owners sets the boundaries, and a well-chosen non-goal gives you a safe cut later.
- Milestones should prove something, and the riskiest one goes first even when it shows nothing visible, as Hoist's "engine first" build plan did.
- A useful risk list gives every risk a signal and a next action with an owner, and is reviewed weekly; delegation gives outcomes, context and decision rights, not steps.
- Status leads with the decision you need; slips are announced early and re-planned in the open; landing means verified "done when" tests, a handover, and open items recorded honestly rather than claimed.

## Try it

Pick a project of about three weeks that you are about to start or recently finished, ideally one with at least two people. Write a one-page kickoff note with goals, at least two non-goals, three to five "done when" tests and named owners. Then write a risk list of five rows, each with likelihood, impact, a concrete signal, a next action and an owner. If the project is finished, mark which risks fired and add a row for anything that hurt you but was not on the list. Finally, order the milestones by risk and write one sentence on which unknown each one retires. Ask a colleague to read the page for five minutes and tell you which non-goal they would have assumed was a goal. If you want a Hoist-shaped version, use the separate sandbox origin from this chapter and read `SECURITY.md` before you start.

## Senior signals

- Their kickoff notes have non-goals and binary "done when" tests, and the first milestone retires the hardest unknown rather than the easiest visible task.
- Their risk list is short, current and has a signal for every row; when a signal fires, their status note says so the same day, with the decision they need first.
- They land projects with every claim backed by recorded evidence and every unverified item written down as open, with what would close it and who owns it now.

---

Next: [Interviewing and hiring as an engineer](09-interviewing-and-hiring.md)
