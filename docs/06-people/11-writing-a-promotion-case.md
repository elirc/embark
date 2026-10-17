# Writing a promotion case

> **Reading time:** 22 minutes
> **Prerequisites:** [Career ladders and how to use them](06-career-ladders.md), [Communicating technical ideas](01-communicating-technical-ideas.md), [Giving and receiving feedback](10-giving-and-receiving-feedback.md)
> **Summary:** Turn a year of work into a short, evidence-backed document that shows a committee you already work at the next level, written for readers who do not know your system.

Most engineers write their first promotion case the way they would describe their year to a friend: in the order things happened, with every task included, in the words their team uses every day. The result is long, hard to follow, and full of names the reader has never heard. It reads as busy. It does not read as ready.

A **promotion case** (also called a promotion packet or promotion document) is the written argument that you already work at the next level of your organization's career ladder. It is usually a few pages, built from evidence, and read by people who will make or influence the decision.

The argument of this chapter is that **a promotion case is a technical document for a hard audience**. Its readers are busy, have no context on your system, and must answer one question: does this person's work already match the next level? Claims backed by evidence and impact, written plainly, persuade them. Lists of activity do not. Every skill you use to write a good design doc applies here: know the reader, lead with the conclusion, back each claim, cut what does not serve the decision.

[Career ladders and how to use them](06-career-ladders.md) covers reading a ladder and collecting evidence week by week. This chapter starts where that one stops, on the day you sit down to turn the evidence into a case.

## What the document is and who reads it

Processes differ between organizations. In some, you write the case yourself. In others, your manager writes it with your input. Some use a committee; some leave the decision to a director. But the same three kinds of reader appear in almost every version.

| Reader | What they already know | What they need from the document | Time they give it |
|---|---|---|---|
| **Your manager** | Your work, your team, your system | Clear claims and evidence they can repeat in a room you are not in | An hour or more, several times |
| **A promotion committee** | Usually nothing about your team or system | Enough to judge your work against the ladder without asking you | About ten minutes |
| **Calibration** | A one-line summary and your manager's view | A short, memorable reason your case is strong compared with others | One or two minutes, spoken |

A **promotion committee** is a group of engineers and managers, often from other teams and usually at or above the level in question, who read cases and decide or recommend. **Calibration** is a meeting where managers compare their people's ratings or promotion recommendations across teams, so that "senior" means the same thing everywhere. In calibration, your document is not read at all. Your manager summarizes it from memory, so the summary paragraph must be easy to repeat.

The "ten minutes" figure is an estimate, but you can check it for your own organization. If committee members set aside about two hours to read before the meeting and there are twelve cases, each case gets about 120 ÷ 12 = 10 minutes. Some cases get more because the decision is close. Yours should not become one of those only because it was hard to follow.

Ten minutes is roughly 2,500 words at a normal reading speed, and that assumes the reader reads every word, which they will not. They will read the summary closely, skim the theme headings, sample the evidence, and read the growth areas and peer input. Write for that reader.

## Start from the ladder

The ladder is the question your case answers. Before you write a sentence, read the next level's expectations and note the words that change from your current level. [Career ladders and how to use them](06-career-ladders.md) explains how to do that and how to check your reading with your manager. Do not skip it, and do not paste the ladder into your case. The committee has already read it.

Most ladders, whatever they call their rows, are asking about four things at the next level.

| Dimension | The question a reader asks | Evidence that answers it |
|---|---|---|
| **Scope** | How big is the problem this person owns, and how much direction did they need? | Problems you found or defined yourself; work that crossed your team's boundary |
| **Impact** | What is different because of this work, for users, the team or the business? | Before and after, with numbers where they exist; who uses the result |
| **Technical depth** | Were the hard parts genuinely hard, and were they handled well? | Trade-offs you weighed, designs that held up, failures you prevented |
| **Influence** | Did this person make others better or change how a group works? | People you grew, decisions you shaped, practices others adopted |

Each piece of evidence in your case should answer at least one of these questions for the next level. Many pieces answer two. If a piece of work answers none, it does not belong in the case, however much effort it took.

## Claim, evidence, impact

The unit of a promotion case is not the task. It is the **claim**: a sentence that states something about your work that a reader can check. "I made parallel content authoring safe" is a claim. "I worked on the validator" is a topic.

Each claim needs four things behind it.

1. **What you did.** Your own actions, with verbs that show your part: found, proposed, designed, wrote, decided, led, reviewed, taught.
2. **Why it was hard.** The constraint, unknown or trade-off that made the work need someone at the next level. This is where technical depth shows. If nothing was hard, the work may still be valuable, but it is evidence of your current level.
3. **The result, with honest numbers.** What changed, measured where you can, and stated as unmeasured where you cannot.
4. **Who can vouch.** A named person who saw the work and can confirm it, so the reader does not have to take your word.

**Honest numbers** deserve a paragraph of their own. A committee reads hundreds of numbers, and experienced readers notice when one has been stretched. Use counts from records rather than memory. Give before and after, not just after. Say "about" when you estimate, and say how you estimated. Do not round in your favour. When there is no number, say so: "we have no count of how many learners this affected" is more convincing than an invented percentage, because it tells the reader that the other numbers in the case are real. The open-item pattern in [Leading a technical project](08-leading-a-technical-project.md), where `PROGRESS.md` records a Lighthouse result as "met on 2026-10-02 and unverified for the 2026-10-15 code", is the right attitude.

## Structure

A case that follows a predictable shape is faster to read, because the reader knows where to look. Use your organization's template if it has one. If not, this shape works well.

```text
Summary (one paragraph)
  Current level, proposed level, and the two or three reasons in one
  sentence each. Written so a manager can say it aloud in calibration.

Themes (three to five)
  Theme heading: a claim, not a project name
    Evidence 1: what you did, why it was hard, result, who can vouch
    Evidence 2: ...
    Evidence 3: ...
    Ladder rows this theme shows: ...

Growth areas
  One or two places where you are not yet consistent at the next level,
  and what you are doing about each.

Peer input
  Short quotes or summaries from three to five people, each tied to a theme.

Links
  Design docs, decision records, pull requests, postmortems, status notes.
```

A **theme** is a claim about the kind of work you do, supported by several pieces of evidence. Themes matter because promotion recognizes a pattern, not a single success. "Led one project well" is a good quarter. "Repeatedly finds silent failures at system boundaries and fixes them with tests", shown three times across the year, is a pattern.

Three to five themes is a practical range. Fewer than three suggests narrow strength. More than five usually means the themes are really projects under another name, and the reader cannot hold them all in mind.

**Growth areas** are not a confession and not a trap. Including them shows you can judge your own work, which is itself a next-level behaviour. Choose real ones, say what you are doing about each, and keep the section short. A committee will find your gaps either way. It is better that they read your honest version first.

Aim for two to four pages before links. If your draft is longer, the fix is almost always to cut evidence that repeats a point already made, not to compress every point.

## A worked example: Rosa's case

This is an illustrative case. Rosa is a fictional mid-level engineer on Hoist, writing a case for senior. She is not a real person, and her year is invented. The code, tests and records she cites are real, apart from one project: the separate sandbox origin, which is the planned running example from [Leading a technical project](08-leading-a-technical-project.md). In the repository that work is still design only; the `README.md` environment table marks `NEXT_PUBLIC_HOIST_SANDBOX_ORIGIN` as "not implemented".

Rosa's year included four pieces of work worth arguing from.

- **The validator's `--only` filter.** She added `npm run validate:content -- --only <prefix,...>` (`scripts/validate-content.ts`, `lib/content/scope.ts`) so authors writing content in parallel could check just their own files.
- **The fast-device-clock clamp.** During a review pass she found that the server dropped activity events from devices whose clocks ran fast, and fixed it in `lib/progress/server.ts`.
- **The sandbox origin project.** She led three engineers for three weeks to move learner code onto its own origin.
- **Mentoring Sam.** She planned a new teammate's first change and paired with him through his first stretch assignment.

### The weak version

Here is Rosa's first draft of the paragraph about the validator.

> I worked on the content validator this year. I added a new `--only` flag so you can pass prefixes and it filters the output. I wrote the scope module and 11 tests. I also handled the not-found references and made them warnings. We used it for the curriculum expansion, which went really well. It was a lot of work but I learned a lot about the content pipeline.

Nothing in it is false. But read it as a committee member from another team. What problem did the flag solve? Why was it hard? What is "not found", and why does making it a warning matter? Who used it, and what happened because they did? "Went really well" is an opinion with no evidence, and "I learned a lot" describes what Rosa gained, not what the team gained. The reader finishes it knowing that Rosa was busy.

### The strong version

Here is the same work, rewritten as a claim with evidence.

> **I made it safe for several authors to write content at the same time.** Hoist's content validator checks every lesson, project and challenge against the rules in the spec. Before this change, it reported problems across the whole content tree, so an author writing one track saw errors from files that other people were still halfway through, and could not tell whether their own work was clean. I designed and built a scope filter, `--only`, that reports problems only in the author's own files (`lib/content/scope.ts`).
>
> The hard part was links between authors' work. A lesson often links to a glossary term that someone else is writing that week. Hiding those problems would let real broken links through; reporting them as errors would block every author on everyone else. I kept the whole tree loaded so links still resolve against everyone's work, reported a missing target outside the author's files as a labelled warning, and kept a missing target inside their files as an error. The request asked for this only for missing items such as lessons, projects and glossary terms; I extended it to internal links, because a hint linking to a term another author is writing was the most common case. The validator was in daily use by other authors while I changed it, so I built the new script as a copy, tested it, and swapped it in one step. With no filter and the execution checks skipped, its output was byte-identical to the old script's.
>
> Result: in the later curriculum expansion, five writers produced 10 new projects and 150 new challenges in parallel, each checking only their own scope, and one coordinator ran the full tree once at the end (`DECISIONS.md` and `PROGRESS.md`, "Curriculum expansion"). The change has 11 unit tests in `tests/unit/validator-scope.test.ts`. The coordinator of that expansion can speak to how it worked in practice.

It is longer. It is also the only one of the two that a reader can act on. Here is what changed.

| Question the reader has | Weak version | Strong version |
|---|---|---|
| What was the problem? | Not stated | Authors could not tell whether their own work was clean |
| What did Rosa do? | "Added a flag", "handled" references | Designed and built the filter; chose how cross-author links behave |
| Why was it hard? | "A lot of work" | A real trade-off between hiding broken links and blocking everyone; a tool in daily use while it changed |
| Did she go beyond the request? | Not visible | Extended the rule to links, with the reason |
| What changed? | "Went really well" | Five parallel writers, 160 new items, one full check at the end |
| Can it be checked? | No | File paths, a test file, a decision record, a named person |
| Which ladder rows? | Unclear | Technical depth (the trade-off), impact (the expansion), scope (a tool other people depend on) |

Notice also what the strong version leaves out: the regular expressions that recognize "not found" messages, the exact flag syntax, and the details of the execution pass. Those are true and interesting, but they do not help a reader decide.

Every fact in the strong version can be checked in the repository. `DECISIONS.md`, under "`validate:content --only <prefix,...>`", records the downgrade rule and why links were included. Its "Content tooling pass 2" entry records that "the validator stayed usable throughout (the new script was built as a copy, tested, then moved into place in one step)". `PROGRESS.md` records the byte-identical output and the 11 tests. That is the standard to aim for: a sceptical reader who follows any link finds the claim confirmed.

### The rest of Rosa's case, in outline

Rosa's other evidence follows the same pattern. Here is her case in outline, as an illustrative sketch, with a line or two per piece of evidence.

```text
Summary
  Rosa is a mid-level engineer proposed for senior. Over the past year she
  has (1) found and fixed silent failures at the boundaries of Hoist's
  systems, (2) led a three-engineer security project to a verified landing,
  and (3) grown a new teammate to the point where he owned a milestone.

Theme 1: Finds silent failures at system boundaries and closes them
  - Validator scope filter (the strong paragraph above).
  - Fast-clock clamp: the server dropped activity events timed more than
    10 minutes in the future. Because the event was acknowledged either
    way, it was never resent, so a learner whose clock ran fast lost those
    minutes and that streak day for good. She clamped the time to the
    server's clock plus 10 minutes instead of dropping the event
    (lib/progress/server.ts) and added the test "keeps activity from a
    device whose clock runs fast (clamped, not dropped)" in
    tests/unit/sync-server.test.ts. No count exists of how many learners
    were affected; the case says so.
  - [a third example from the same review pass]

Theme 2: Leads cross-cutting projects to a verified landing
  - Sandbox origin: kickoff note with non-goals; hardest milestone first;
    one-day slip announced when it was found; landed with the setting
    off, as planned at kickoff; open items recorded.
  - [status notes and handover note linked]

Theme 3: Grows other engineers
  - Five-day first-change plan for Sam; paired with him each week; Sam
    then owned the frame transport milestone on the sandbox project.

Growth areas
  - Influence beyond the team: turning the sandbox setting on in production
    needs a DNS change another team controls. She has not yet led that kind
    of cross-team decision and has asked to.

Peer input
  - Expansion coordinator (Theme 1), Kofi (Theme 2), Sam (Theme 3),
    the reviewer of the clamp fix (Theme 1).
```

The fast-clock clamp is a good example of small code carrying a large claim. The fix itself is a `Math.min` in one place. The evidence is about judgment: Rosa saw that two rules, "drop events from the future" and "acknowledge the event either way", together meant silent, permanent data loss, which neither rule shows on its own. The comment in `lib/progress/server.ts` says exactly this: "the event is acknowledged either way, so dropping it would lose the learner's minutes and streak day for good." The real record of the fix is in the review table in `PROGRESS.md`, under "Sync", and in `DECISIONS.md`: "Activity events from a fast clock are clamped to server time (+10 min), not dropped."

The growth area is chosen with care. It is real, it connects to evidence already in the case, and it comes with an action. A committee reading it learns that Rosa knows where her limits are, which supports every other claim she makes.

## Writing for outsiders

Your committee does not know what a "scope filter", a "clamp" or a "sandbox origin" is. You do not need to teach them. You need to tell them why the work mattered in words that do not depend on knowing your system, and then give the technical detail for anyone who wants to check the claim.

A practical test: for each theme, write one sentence that a capable engineer from a completely different area would understand. Then put it first.

| Insider version | Outsider version |
|---|---|
| Clamped the event's `at` to `now + FUTURE_SLACK_MS` in `eventsToProgress` | Learners whose device clock ran fast silently lost streak days; now they keep them |
| Added `--only` with the "not found" downgrade to warnings | Several authors can now check their own work while others are still writing theirs |
| Moved the frame off `srcdoc` onto a separate origin | Learner code can no longer make its frame load a page from Hoist's own server |

Keep the insider detail. Put it second, after the reader knows why to care. [Communicating technical ideas](01-communicating-technical-ideas.md) covers this ordering in general; a promotion case is the place where it matters most, because the reader cannot ask you what you meant.

### Your part, and other people's

Most significant work involves several people, and a case has to handle that honestly in both directions.

The common failure is a "we" that hides your part. "We shipped the sandbox origin project" leaves the reader unable to tell whether you led it or attended its meetings. The opposite failure is an "I" that erases other people. Readers notice it, and so will your peer reviewers.

The fix is to be specific about who did what.

| Hides your part | Erases others | Accurate |
|---|---|---|
| "We moved the sandbox onto its own origin." | "I moved the sandbox onto its own origin." | "I led the project and wrote the plan and risk list. Kofi built the hardest part, the runtime change. Sam owned the frame transport. Mei built the test matrix." |
| "We fixed a sync bug." | "I fixed sync." | "I found that fast clocks lost activity and wrote the fix and test. Ana reviewed it and asked me to check the saved-code path for the same problem." |

The accurate version is better for you, not just fairer. Leading three people who did hard work is stronger evidence of next-level scope than doing everything yourself. (Ana, like Rosa, is part of the illustrative case.)

## Where evidence comes from

Good evidence was written at the time, by you or by others, before anyone was thinking about promotion. Records written then are more credible than memories written now, and more precise. If you kept the habits from [How to use this material](../00-how-to-use-this.md) and [Career ladders and how to use them](06-career-ladders.md), most of your evidence already exists. Your job now is to find it and choose.

| Source | What it proves | Example on Hoist |
|---|---|---|
| Your **decision log** | Judgment: what you expected, and what happened | A dated entry choosing to clamp rather than drop, with the expected outcome |
| Your **weekly self-review** | Consistency over time; its "Evidence for the career ladder" table maps work to expectations as you go | [Weekly self-review template](../templates/weekly-self-review.md) |
| **Design docs** | Scope and technical depth: the problem, the options, the trade-off | The `SECURITY.md` design the sandbox project followed; [design doc template](../templates/design-doc.md) |
| **ADRs and decision records** | Decisions you shaped, and why | `DECISIONS.md`, "`validate:content --only <prefix,...>`"; [ADR template](../templates/adr.md) |
| **Pull requests and reviews** | What you built, and how you raised others' work | The scope change and its tests; review comments that caught a bug |
| **Postmortems** | How you behave when things go wrong | Your role in an incident and the follow-ups you owned; [postmortem template](../templates/postmortem.md) |
| **Project records** | What shipped, what was verified, what stayed open | `PROGRESS.md` entries such as "Content tooling pass 2" and the review table |
| **Status notes** | Leadership: how you reported progress and slips | The week 2 note from the sandbox project |

When you go through these, search for your own name and for the systems you touched, and copy anything promising into a scratch file with its link. Then choose. Most people find far more evidence than they can use. Pick the pieces that answer the next level's questions best, and leave the rest out. A case with three strong pieces of evidence per theme is more persuasive than one with eight mixed ones, because the reader's ten minutes go to your best work.

[Writing design docs and ADRs](../02-design/06-design-docs-and-adrs.md) and [Incident response and postmortems](../05-delivery/05-incident-response-and-postmortems.md) explain those documents themselves. The point here is narrower: an engineer who writes these documents as part of normal work has a promotion case half-built before they start.

## Peer reviewers and sponsors

Two kinds of people help a case beyond you and your manager.

A **peer reviewer** is someone who writes input for your case: a few paragraphs about work of yours they saw directly. A **sponsor** is a more senior person who uses their own credibility to argue for you, often in a room you are not in. [Mentoring and pairing](03-mentoring-and-pairing.md) explains sponsoring as an activity; here you are the person being sponsored.

### Whom to ask

Choose peer reviewers so that, together, they cover every theme and every ladder dimension. Each person should have seen at least one theme first-hand. A useful mix:

| Person | What they saw | Ask them to cover |
|---|---|---|
| A peer on your team | Your daily work and collaboration | One theme they saw closely, with a specific example |
| Someone from another team | Your work across the boundary | Influence and scope beyond your team |
| Someone you mentored or led | How you teach and delegate | What they can do now that they could not before |
| A more senior engineer | Your judgment on hard problems | Technical depth, and how your work compares with the next level |

For Rosa, that is the expansion coordinator for theme 1, Kofi for theme 2, Sam for theme 3, and the senior engineer who reviewed the clamp fix.

### What to ask

Do not send "could you write something for my promotion?". That produces general praise, which committees discount. Instead, send each person a short brief:

- The level you are going for and the date their input is due, with at least two weeks' notice.
- The one theme you would like them to speak to, and the claim you are making.
- Links to the work, so they do not have to rebuild it from memory.
- A request for specific examples, and for one thing you could do better or are not yet consistent at.

If they have not written this kind of input before, point them to [written peer feedback for performance cycles](10-giving-and-receiving-feedback.md#written-peer-feedback-for-performance-cycles), which covers the writer's side.

That last request matters. Input that includes a real criticism reads as honest, which makes the praise in it more believable. It also tells you something you need to know. When you get the input, handle it the way [Giving and receiving feedback](10-giving-and-receiving-feedback.md) describes: thank the person, do not argue, and decide later what to act on.

A sponsor needs something different: a short version of the case they can say aloud, and the one or two pieces of evidence most likely to persuade a sceptical reader. Ask your manager who would be a credible sponsor, and whether they would speak to that person.

## Common weak spots

Most weak cases fail in one of a few predictable ways. Check your draft against each.

| Weak spot | What the reader concludes | Fix |
|---|---|---|
| **A list of tasks** | "Busy and reliable; that is the current level" | Group tasks under claims; cut tasks that do not support one |
| **Scope without impact** | "Owned something large; did it matter?" | Add the result and who benefits, with numbers or an honest "unmeasured" |
| **Impact without your role** | "Good things happened near this person" | Name your actions with specific verbs; say who else did what |
| **Strength in one dimension** | "Strong engineer, not yet broad enough" | Show evidence for every ladder dimension, or name the gap as a growth area |
| **Future promises** | "Not there yet" | Promotion recognizes current work; move plans to growth areas |
| **Insider language** | "I cannot judge this" | Lead each theme with the outsider sentence |

The fourth row is the hardest to fix with writing, because it is usually true. An engineer with excellent technical depth and no evidence of influence is not yet working at most senior ladders, however well the case is written. If your draft shows that pattern, the honest options are to name the gap as a growth area and accept the risk, or to wait a cycle and do work that fills it. Talk to your manager about which. A case that hides a real gap tends to fail, and it costs your manager some credibility when it does.

## For managers and sponsors writing the case

In many organizations the manager writes the case, or a large part of it. If that is you, everything above applies, with a few additions.

- **Start from the engineer's own record.** Ask for their work log and for what they think their strongest evidence is. You saw only part of their year. They saw all of it.
- **Decide first whether the case is ready.** If the evidence does not meet the next level, tell the engineer now, with specifics, rather than submitting a case you expect to fail. A clear "not yet, and here is what would change my mind" is more useful than a no from a committee.
- **Compare against the ladder explicitly.** Do not leave the reader to map the evidence. Say which next-level expectation each theme meets.
- **Name the gaps yourself.** You will be asked about them. Answers you have prepared, written in the case, are more convincing than answers made up in the meeting.
- **Do not overclaim.** Your credibility carries over to every future case you write. One stretched number costs more than one weaker claim.
- **Let the engineer check it for accuracy.** They will catch facts you got wrong and credit you gave to the wrong person.
- **Prepare the spoken version.** For calibration you will have a minute or two. Write the three sentences you will say, and practise them.

If you are a sponsor rather than the manager, your part is smaller and more personal. Speak only to work you have seen directly, say that you saw it, and be specific. "I reviewed her design for the scope filter, and she had already handled the case I was going to raise" is worth more than "she is clearly senior".

## After the decision

### If the answer is yes

The new level's ladder text is now the description of your current job, not your next one. The work that got you promoted is the baseline.

Within a few weeks, sit down with your manager and agree what the new level means for you over the next six months: which parts you already do consistently, which parts you will now be expected to do without being asked, and one piece of work that would stretch you at the new level. Thank your peer reviewers and sponsor, and tell them the outcome. Keep your work log going. The next case, whenever it comes, will need it.

### If the answer is no

A no is disappointing, and it is common. Many engineers who reach senior and beyond were turned down at least once. What matters is what you do next.

**Get specifics.** Ask your manager which expectations the committee did not see enough evidence for, and whether the gap was in the work or in how the case presented it. "Not enough influence" is a start. "The committee did not see influence beyond your own team; the sandbox project was led well but stayed inside it" is something you can act on. Listen without defending. The decision is made, and arguing it closes the conversation you need to have.

**Agree a plan.** Turn each gap into a piece of real work with a rough date and an observable result. "Lead the decision with the infrastructure team on turning the sandbox origin on in production, by the end of next quarter" is a plan. "Show more influence" is not. Write the plan down, review it in your one-on-ones, and add evidence to your log as it happens.

**Keep the relationship.** Your manager and sponsor are the people who will argue for you next time, and they may be as disappointed as you are. Thank your peer reviewers; they gave you their time and should hear the outcome from you. A no handled calmly and professionally is itself evidence of the maturity a committee looks for at the next level.

## Further reading

- *The Staff Engineer's Path* by Tanya Reilly.
- *Staff Engineer: Leadership Beyond the Management Track* by Will Larson.
- "Get your work recognized: write a brag document" by Julia Evans.
- *The Manager's Path* by Camille Fournier.

## Key takeaways

- A promotion case is a technical document for busy readers with no context, who must decide whether your work already matches the next level; write it as you would a design doc for that audience.
- Start from the next level's expectations and choose evidence that answers them: scope, impact, technical depth and influence.
- The unit of a case is the claim, backed by what you did, why it was hard, the result with honest numbers, and someone who can vouch.
- Lead each theme with a sentence an outsider understands, then give the detail; be specific about your part and other people's, so neither is hidden.
- The best evidence was written at the time, in decision logs, self-reviews, design docs, decision records and pull requests; after the decision, a yes resets the baseline and a no deserves specifics, a plan and a kept relationship.

## Try it

Write the summary paragraph of a case for your current or next level, in no more than five sentences. Then write one theme: a heading that is a claim, and three pieces of evidence under it, each with what you did, why it was hard, the result and who can vouch. Use the [weekly self-review template](../templates/weekly-self-review.md), your decision log and your pull requests as sources. Do not add any context beyond what is on the page. Give it to a peer, ideally from a different team, with no explanation, and ask them to tell you in their own words what they think you did and why it mattered. Write down every place where their account differs from what you meant, and rewrite those sentences. Allow about 45 minutes for the writing, plus the time your peer needs to read it. [Exercise 24: Write a promotion case](../07-practice/24-write-a-promotion-case.md) takes this further, to a full case and a mock calibration.

## Senior signals

- Their case leads with a summary their manager could repeat in calibration, and every theme is a claim backed by checkable evidence rather than a project name.
- They state numbers honestly, including "unmeasured", and they credit others by name while making their own part clear.
- They treat the outcome as information: after a yes they agree the new expectations, and after a no they get specifics and turn each gap into a dated plan.

---

Next: [Approaching a system design](../08-system-design/01-approaching-a-design.md)
