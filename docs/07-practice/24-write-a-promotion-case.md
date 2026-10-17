# Exercise 24: Write a promotion case

> **Level:** 3 Advanced
> **Time:** 4 to 6 hours, plus a 45-minute mock calibration with a reviewer
> **Draws on:** [Career ladders and how to use them](../06-people/06-career-ladders.md), [Ownership and judgment](../06-people/05-ownership-and-judgment.md), [Communicating technical ideas](../06-people/01-communicating-technical-ideas.md), [How to use this material](../00-how-to-use-this.md), [Writing a promotion case](../06-people/11-writing-a-promotion-case.md)
> **Summary:** Turn months of evidence into a promotion case a committee can decide on, test it against counter-evidence in a mock calibration, and leave with a plan for the gaps.

## Goal

Produce the full **promotion packet** for one engineer: the set of documents a committee reads to decide whether that person already works at the next level. Then put it through a **mock calibration**, a practice meeting in which a reviewer argues against the case using only what is on the page. You finish with a revised packet, a list of the claims that did not survive, and a dated plan for the two weakest rows.

The argument behind the exercise: a promotion case is a design doc about a person. It makes a claim, gives evidence that a stranger can check, and answers the counter-arguments before anyone raises them. Most cases fail in one of two ways. They list activity ("reviewed 14 pull requests") instead of impact (what is different because of the work). Or the writer hides the weak rows, and the committee finds them anyway.

## Background

This exercise is not the "Try it" in [Career ladders and how to use them](../06-people/06-career-ladders.md). That one builds a mapping table for yourself, to choose what to work on next. It is also bigger than the "Try it" in [Writing a promotion case](../06-people/11-writing-a-promotion-case.md), which drafts one summary and one theme. Here you build everything a committee would read, and then you attack it.

| | Career ladders "Try it" | Promotion case "Try it" | This exercise |
|---|---|---|---|
| Reader | You and your manager | One peer from another team | A committee of strangers, played by a hostile reviewer |
| Output | A mapping table | A summary and one theme | A full packet: narrative, evidence table, matrix map, peer statements, gap plan |
| Test | Your own judgment | "Tell me what you think I did" | Mock calibration: which claims survive an argument against them |
| Time | Under an hour | Under an hour | 4 to 6 hours plus 45 minutes |

Three sources do most of the work.

- **The ladder.** Use the [senior engineer skills matrix](../README.md#senior-engineer-skills-matrix) in the handbook README, or your own organization's ladder if you have one. It has 17 rows. The README notes that a promotion rarely needs every row at the next level; it needs a steady pattern in most of them.
- **Your own records.** The [weekly self-review template](../templates/weekly-self-review.md) ends with an "Evidence for the career ladder" table, and the decision log described in [How to use this material](../00-how-to-use-this.md) records what you expected before you knew the outcome. Records written at the time are worth more than memories written now.
- **What checkable evidence looks like.** Hoist's own records are a good standard to copy:
  - A `PROGRESS.md` milestone entry with numbers. Milestone 6's "Verified" list records `Tests 870 passed (870)` for the whole repository, line coverage of `lib/progress/**` at 97.4 % (958 of 984 lines), and 39 Playwright tests passed. A stranger can rerun the commands it names.
  - A `DECISIONS.md` entry that names what was rejected. Under Milestone 1, "Content format", the generated registry was chosen and the entry says `import.meta.glob` was rejected (it works only under Turbopack, not in `tsx` scripts) and so was precompiling to JSON (it loses hot reload of content).
  - A failure followed by actions that were done. Hoist has no formal postmortem, but "Milestone 12 — sync regression fix" comes close. `PROGRESS.md` records the failing test, the files changed and 11 new tests in `tests/unit/sync-latest-code.test.tsx`, and the rerun of 17 Playwright tests. `DECISIONS.md` records the root cause (a lazy `import()` broke the read gate) and the choice of a boot signal over a static import. A [postmortem](../templates/postmortem.md) whose action items each link to a merged change is the same kind of evidence.

An **artifact** in this exercise is any record a stranger can open without asking you: a pull request, a decision entry, a test file, a status note, a dashboard number with its source. A chat message counts only if it is still findable. Your memory does not count.

## Raw material: a fictional work log

If you have six months of your own records, use them. If you do not have evidence yet, write the case for **Lena**, a fictional mid-level engineer on Hoist proposed for senior. Lena is invented, and so are the weeks and who did the work. Every artifact that names `PROGRESS.md` or `DECISIONS.md` is a real Hoist record, so every claim you make about it can be checked. The rest (pull requests, chat, calendar) is part of the fiction.

| Week | Entry as Lena wrote it | Artifact |
|---|---|---|
| W02 | Reviewed 14 pull requests. | None listed |
| W05 | Chose a generated content registry; rejected `import.meta.glob` and precompiled JSON. | `DECISIONS.md`, Milestone 1, "Content format" |
| W07 | Wrote the merge property tests: commutativity, idempotence and associativity over 300 seeded random snapshots. | `PROGRESS.md`, Milestone 6, "Verified" |
| W09 | Ran a lunch session on IndexedDB for content authors. | None: no slides, no notes |
| W12 | Second signed-in browser showed starting files instead of the learner's code. Found the cause, added a boot signal, 11 new unit tests, regression test passes. | `PROGRESS.md` and `DECISIONS.md`, "Milestone 12 — sync regression fix" |
| W14 | Fixed: one invalid event dropped a whole 200-event sync batch on a 400. Now resent one event at a time. | `PROGRESS.md`, "App review", Sync row on batches; `sync-client.test.ts` |
| W15 | Cut `/dashboard` first-load JavaScript from 202.5 to 190.5 KiB gzipped. | `PROGRESS.md`, "App review", "Dashboard bundle" row |
| W17 | Answered about 30 questions about sync in team chat. | Chat, unsearched |
| W19 | Estimated the offline service worker at one week. It took three. | None: no decision log entry |
| W21 | Paired with a new content author for two weeks. They shipped their first track lessons. | Their pull requests; no written plan |
| W22 | Attended every design review this quarter. | Calendar |

Notice three things before you start. Several rows are activity with no result. Two rows have no artifact at all. And the W12 regression was introduced by a performance pass; a reviewer will ask who did that pass. If it was Lena, the honest case says so.

## Constraints

- **Every claim links to an artifact.** A claim with no artifact is either cut or moved to the reflection as a lesson.
- **At most one page of narrative,** about 500 words, plus the evidence table. This is tighter than the two to four pages [Writing a promotion case](../06-people/11-writing-a-promotion-case.md) suggests, on purpose: it forces you to choose.
- **Name the two weakest rows of the matrix yourself,** each with a dated plan.
- **No superlatives without numbers.** "Greatly improved", "critical", "key" and "always" are banned unless a number in the same sentence earns them. "Cut the dashboard's first load by 12 KiB, about 6 %" is allowed.
- **Credit others by name** where they did part of the work. In Lena's case, invent names and say they are invented.

## Steps

1. **Collect raw evidence (about 60 minutes).** Build one table with four columns: date, artifact (a path or link), what changed, and who benefited. Go through your self-reviews, decision log, pull requests, review comments and status notes. Write "nobody yet" in the last column when that is the truth. Do not filter yet.

2. **Choose the three strongest stories (about 45 minutes).** For each, write four short parts: the **situation** (what was wrong or missing, in words an outsider understands), the **action** (your part, with specific verbs), the **result** (with numbers, or "unmeasured"), and **what was hard** (the trade-off or unknown that made this next-level work). The last part is the one most people skip, and it is where technical depth shows. For Lena, W12 is a strong candidate: the hard part was that the bug came from the order in which effects ran, which no single file shows.

3. **Map to the matrix at the target level (about 30 minutes).** For each of the 17 rows, mark **consistently**, **sometimes** or **not yet**, and put the artifact next to each mark. A "consistently" needs at least two artifacts from different months. Any row with no artifact is "not yet", whatever you believe.

4. **Collect two peer statements (allow a week of waiting).** A **peer statement** is a short written account of your work by someone who saw it directly. Ask specific questions. A vague request ("could you write something?") gets praise a committee ignores. Use this template, one theme per person:

   ```text
   I am preparing a promotion case for <level>, due <date>.
   I would like you to speak to one thing: <claim>.
   The work is here: <links>.

   1. What did you see me do on this, first-hand? One example is enough.
   2. What would have happened if I had not done it?
   3. Is there anything in my claim above that you would word differently
      or that you think is overstated?
   4. What is one thing I am not yet consistent at, with an example?

   Two or three short paragraphs is plenty. Please say where something
   is second-hand.
   ```

   Question 3 invites correction before a committee does it for you. Question 4 makes the statement believable. [Giving and receiving feedback](../06-people/10-giving-and-receiving-feedback.md#written-peer-feedback-for-performance-cycles) explains the writer's side. For Lena, write the two statements yourself as the peers would, and include one real criticism in each.

5. **Write the case (60 to 90 minutes).** In this order: a summary of no more than five sentences that a manager could say aloud; the one-page narrative built from your three stories, each leading with a sentence an outsider understands; the evidence table; the matrix map; the two peer statements; and a "Gaps" section naming the two weakest rows. Follow [Communicating technical ideas](../06-people/01-communicating-technical-ideas.md): conclusion first, detail second.

6. **Run the mock calibration (45 minutes, with a reviewer).** Give the packet to someone who does not know your work well, ideally a more senior engineer from another team. Their job is to argue that you are **not** ready, using only the packet. Run it like this:
   - **10 minutes:** the reviewer reads in silence.
   - **20 minutes:** the reviewer argues against the case. They pick the three claims they find weakest and say why. Useful challenges: "This is a team result; what was your part?", "Who caused the problem you fixed?", "This number has no before", "This row says consistently but shows one artifact", "Nothing here shows influence beyond the team."
   - **10 minutes:** you answer, **using only the packet.** If your answer needs a fact that is not on the page, the claim did not survive as written, however true it is. The committee will not have you in the room.
   - **5 minutes:** together, fill in a table: claim, challenge, survived (yes, partly or no), and the change needed.

   The reviewer can borrow one rule from the [system design interview scorecard](../templates/system-design-interview-scorecard.md): write down the evidence for each challenge before deciding whether the claim survived.

7. **Revise and write the gap plan (about 45 minutes).** Fix or cut every claim that did not survive. Then write the plan for the two weakest rows. Each item needs a real piece of work, a date and an observable result someone else could check. "Get better at estimation" is not a plan. "Write a spike plan and a decision log entry, with an expected duration and range, before the next piece of work longer than three days; review the outcome with my manager at the end of next quarter" is.

## A worked fragment

This is how one of Lena's entries changes on its way into the case. It is an illustrative sketch, not a complete case.

| Draft | Problem | Revised |
|---|---|---|
| "Reviewed 14 pull requests." | Activity; no result; no artifact | Cut, unless one review caught something. If it did, write it like this invented example: "In review, found that idempotency keys were made at send time, which would have double-applied retried events; fixed before merge (link)." |
| "Fixed a major sync bug." | "Major" has no number; no situation | "A learner who logged in on a second browser saw a project's starting files instead of their own code. I traced it to a lazy import that let the workspace read before the account's data arrived, and fixed it with a boot signal and 11 tests (`PROGRESS.md`, 'Milestone 12 — sync regression fix'). The regression came from an earlier performance pass of mine; the fix keeps that pass's bundle budget (`/` at 191.9 of 200 KiB)." |
| "Ran a lunch session on IndexedDB." | No artifact; no result | Cut from the case. Keep it for the reflection. |

The revised W12 row names Lena's own mistake. That is deliberate. A reviewer who finds it alone reads the whole case with suspicion. A reviewer who reads it in the case learns that Lena owns outcomes, which is the senior "Ownership and judgment" row in the matrix.

## Acceptance criteria

- [ ] The raw evidence table has date, artifact, what changed and who benefited for every entry, including the ones you later cut.
- [ ] Three stories are written with situation, action, result and what was hard.
- [ ] All 17 matrix rows (or your ladder's rows) are marked consistently, sometimes or not yet, each with its artifact or "none".
- [ ] Two peer statements exist, collected with specific questions, and each contains at least one criticism.
- [ ] The narrative fits on one page, and every claim in it links to an artifact.
- [ ] The packet contains no superlative without a number in the same sentence.
- [ ] The mock calibration happened, and its table lists every challenged claim with survived yes, partly or no.
- [ ] The two weakest rows are named in the packet, each with a dated piece of work and an observable result.

## Stretch goals

- **Swap packets.** Do the exercise alongside a peer, and run each other's calibration. Compare which kinds of claim failed for each of you.
- **Write the spoken version.** In calibration, a manager often summarises a case aloud in a minute or two. Write the three sentences they would say, and test whether a listener can repeat them back.
- **Write the "no" conversation.** Assume the committee declines. Write the specific question you would ask your manager and the plan you would bring, using "After the decision" in [Writing a promotion case](../06-people/11-writing-a-promotion-case.md).

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Claim clarity | Topics or project names ("worked on sync") | Each story states a claim | The summary could be repeated aloud by someone else, and each claim maps to named matrix rows |
| Evidence checkability | Claims rest on memory | Most claims link to an artifact | Every claim links to an artifact a stranger opened during calibration and found to match |
| Impact versus activity | Mostly counts of tasks and meetings | Results stated for the three stories | Before and after numbers or an honest "unmeasured", plus who benefited, for every claim |
| Honesty about gaps | No gaps, or vague ones ("could communicate more") | Two weak rows named | Weak rows named with dated, checkable plans, and the case admits at least one mistake of your own |
| Readability by a stranger | Insider terms throughout | Readable with some context | The reviewer understood every claim without asking you, and the calibration table shows it |

## Reflection questions

1. Which piece of your best work left no artifact? What will you change, starting this week, so that the next piece of work like it does?
2. Which claim did not survive the mock calibration, and was the problem the evidence or the way you wrote it?
3. Where did a peer's answer to question 3 differ from your own account? Who was closer to what a committee would conclude?
4. Which of your two gap plans would you be most tempted to fill with checkbox work, as [Career ladders and how to use them](../06-people/06-career-ladders.md) warns? What real team problem could give you the same evidence instead? ([Ownership and judgment](../06-people/05-ownership-and-judgment.md) may help.)

Back to the [practice set](README.md). Related chapters: [Writing a promotion case](../06-people/11-writing-a-promotion-case.md), [Career ladders and how to use them](../06-people/06-career-ladders.md), [Giving and receiving feedback](../06-people/10-giving-and-receiving-feedback.md). Back to the [Hoist engineering handbook](../README.md).
