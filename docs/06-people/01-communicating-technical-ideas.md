# Communicating technical ideas

> **Reading time:** 13 minutes
> **Prerequisites:** [Writing design docs and ADRs](../02-design/06-design-docs-and-adrs.md)
> **Summary:** Write, draw and report so that the person reading can make their decision quickly, whether they are an engineer, a product manager or a designer.

Most of the work you do as a senior engineer reaches other people as text. A pull request description, a design doc, a message in a channel, a status update, a comment on a ticket. Your code may be excellent, but if nobody understands why it exists or what it costs, it will be reviewed slowly, merged reluctantly and changed by the next person in ways that break its intent.

This chapter is about the craft of being understood. It is not about sounding clever. It is about getting the right idea into the right head with the least effort on their side.

## Start from the reader and their decision

Before you write anything longer than a sentence, answer two questions:

1. **Who is reading this?** A reviewer who knows the runner code. A product manager who knows the roadmap but not the sandbox. A new teammate who knows neither.
2. **What do they need to decide or do after reading?** Approve a design. Choose between two scopes. Unblock you. Nothing at all (they just need to know).

If you cannot name the decision, you are probably writing to think, not to communicate. That is fine, and often useful, but keep that draft for yourself. Then write a second, shorter version for the reader.

Here is the difference on a Hoist example. Imagine you discovered during milestone 2 that the `console` run mode's Web Worker runs in the page's own origin. That means learner code inside it could, unless something prevents it, open the same IndexedDB that holds guest progress. You need the team to agree on a fix.

A message written to think:

> I was looking at the worker setup and reading about how workers get their origin, and it turns out they inherit the creating document's origin, which is different from the sandboxed iframe, which gets an opaque origin because we don't set allow-same-origin. So I started wondering whether learner code could touch IndexedDB, and I tried it, and it can. There are a few options, like creating the worker from inside a sandboxed frame, or deleting globals, or...

A message written for a decision:

> **Decision needed by Thursday: how to isolate console-mode learner code.** Today a learner's code in the console worker can read and write guest progress in IndexedDB, because the worker shares the app's origin. The spec requires that learner code cannot read storage (SPEC section 10). I recommend creating the worker from inside the existing opaque-origin sandboxed frame. It is about two days of work and keeps one isolation model for all three run modes. The alternative, removing dangerous globals before learner code runs, is faster but easy to get wrong. Details and a test that reproduces the problem are in the linked doc.

The second version leads with the conclusion, names the reader's decision and deadline, states the cost, and offers the alternative. Everything else is a link away.

## Five habits for clear technical writing

### Lead with the conclusion

Put the answer, the recommendation or the ask in the first two sentences. Readers skim. Many will read only the opening. If your conclusion is in paragraph four, a busy reviewer will approve or reject without seeing it.

This feels unnatural because you discovered the answer at the end of your investigation. Writing in the order you discovered things is the most common reason technical messages are hard to read.

### One idea per paragraph

Each paragraph should make one point. If you find yourself writing "also" or "another thing" in the middle of a paragraph, split it. Short paragraphs let readers find the part they care about and reply to it precisely ("on your third point...").

### Use concrete examples

Abstract statements are easy to agree with and hard to act on. "The merge should handle conflicts sensibly" means nothing until you write: "If a guest finished step 4 of Constellation map with 10 XP, and the account already has step 4 with 5 XP because the solution was revealed, the merged row keeps 10 XP." Now a reader can disagree with something specific.

Concrete examples also expose gaps in your own thinking. If you cannot produce an example, you may not understand the case yet.

### Cut words

After your first draft, delete anything that does not change what the reader will do. Common candidates:

- Throat-clearing openings ("I just wanted to quickly mention that...").
- Hedges stacked on hedges ("it might possibly be worth perhaps considering").
- The story of how you found out, unless the reader needs it to trust the result.
- Restating the same point in different words.

Hedging once, when you are genuinely unsure, is honest. Hedging everything makes the reader unable to tell what you are sure of.

### Make structure visible

Use headings, numbered steps and tables when the content has that shape. A comparison of three approaches belongs in a table, not in three paragraphs the reader must hold in memory. The [template for design docs](../templates/design-doc.md) gives you a structure for longer proposals; [Writing design docs and ADRs](../02-design/06-design-docs-and-adrs.md) explains when each form fits.

## Diagrams that explain

A good diagram replaces several paragraphs. A bad one adds a puzzle on top of them.

### Box-and-arrow diagrams need a legend

When you draw components and their connections, decide what a box means and what an arrow means, and say so. Is an arrow a function call, a network request, a message, or "depends on"? Mixing these is the most frequent source of confusion.

```
Legend:  [box] = runs in its own context    --> = postMessage    ==> = reads/writes

[ Host page (app origin) ] ==> [ IndexedDB: guest progress ]
        |
        |  --> run request (files, mode)
        v
[ Sandboxed iframe (opaque origin, CSP: no network) ]
        |
        |  creates
        v
[ Worker (inherits the frame's opaque origin) ]
```

This small sketch makes the security argument visible. The arrow to IndexedDB starts only from the host page. A reader can check that no path leads from learner code to storage.

### Sequence diagrams for protocols

When the order of messages matters, use a sequence diagram. The host to sandbox protocol in the design in SPEC.md is a good case. Text alone struggles to show who waits for whom.

```
Host                         Sandbox frame
 |  run {v:1, id:42, files}       |
 |------------------------------->|
 |                                |  validate message, link modules,
 |                                |  apply loop guard, execute
 |  console {v:1, id:42, ...}     |
 |<-------------------------------|
 |  console {v:1, id:42, ...}     |
 |<-------------------------------|
 |  done {v:1, id:42, result}     |
 |<-------------------------------|
 |  check event.source, validate  |
 |  payload, ignore stale ids     |
```

Notice what the diagram teaches without extra words: every message carries a version and a run id, and the host discards messages for runs it no longer cares about. The details of designing that protocol live in [API design and versioned protocols](../02-design/03-api-design-and-versioned-protocols.md).

### Keep diagrams near what they describe

A diagram in a slide deck from last quarter is a diagram nobody will update. Put it in the design doc, in the README of `lib/runner/`, or in the pull request that introduces the change. Prefer text-based diagram tools: formats where you write the diagram as plain text and a renderer draws it. They can be reviewed in a diff, versioned with the code and edited by anyone without a special application. Many code hosts render at least one such format directly in markdown.

Keep each diagram to one question. "How does a run flow?" is one diagram. "What can reach storage?" is another. A single diagram answering both will answer neither well.

## Status updates

A status update is a promise kept in public. It lets people who depend on you plan without having to ask. A useful weekly format has four parts:

- **Done:** what finished this week, stated as outcomes, not activity.
- **Next:** what you plan to finish next week.
- **Risks:** what could make "next" slip, and how likely you think that is.
- **Asks:** specific help you need, from a named person, by a date.

Here are two updates for the same week of Hoist milestone 2 (runner and helpers).

### A weak update

> Worked on the runner this week. Did a lot of investigation into workers and iframes. Had some issues with the module linking but mostly sorted now. Also looked at the loop guard. Pen helper is in progress. Should be on track, will keep going next week.

What is wrong with it: "worked on" and "investigation" are activity, not outcomes. "Mostly sorted" hides whether it is done. "Should be on track" gives the reader nothing to plan with. There is no ask, so if something is blocked, nobody can help.

### A strong update

> **Milestone 2, week 2 of 3. Status: at risk on one item.**
>
> **Done**
> - Two-file imports run in dom mode. Modules link through blob URLs in dependency order; Playwright test added.
> - Loop guard throws the friendly timeout error on `while (true)`, `for (;;)` and a nested loop. Unit tests cover all three.
>
> **Next**
> - `hoist/pen` with recorded calls, and its replay.
> - Mock fetch with configurable delay and failure.
>
> **Risks**
> - Console-mode isolation. The worker currently shares the app origin and can read guest progress. Fixing it properly (worker created inside the sandboxed frame) adds about two days. If we take that fix, mock fetch moves into week 4.
>
> **Asks**
> - Priya: a decision on the isolation approach by Thursday. Write-up linked.

The strong version is not much longer. It is specific, it names a test for each "done" item, it quantifies the risk in days, and the ask has a person and a deadline. The reader can act on it in a minute.

Write updates even when nothing is wrong. "No risks this week" is useful information. And never let a risk appear for the first time on the day it becomes a missed date.

## Explaining to non-engineers

Product managers, designers and support staff need to understand consequences, not mechanisms. They do not need to know what an opaque origin is. They do need to know what a learner will experience and what it costs.

Three techniques help:

1. **Translate into user impact.** Not "the worker inherits the origin" but "a learner could, in theory, write code that erases their own saved progress, or another person's if a shared link was crafted to do it."
2. **Use one analogy, then drop it.** "The sandbox is like a room with no doors to the rest of the house. Right now one of the rooms has a door we did not notice." An analogy is a bridge. Do not keep extending it until it breaks.
3. **Give choices in their terms.** Time, risk, and what the user sees. "Option A: two extra days, and this kind of problem cannot happen in any run mode. Option B: half a day, and we rely on a list of things to block that we must keep up to date."

Check understanding by asking them to restate the decision, not by asking "does that make sense?", which almost everyone answers with yes. [Working with product and design](07-working-with-product-and-design.md) goes deeper on these partnerships.

## Async or sync?

Most communication on a healthy team is asynchronous: written, read when convenient, answered when ready. It scales across time zones, leaves a record and gives people time to think. Synchronous conversation (a call, a meeting, a quick huddle) is expensive because it interrupts everyone at once, but it is much faster for some problems.

| Use async (written) when | Use sync (talking) when |
|---|---|
| The information is one-way: updates, announcements | There is a disagreement that has bounced back and forth twice in writing |
| People need time to think or test | The problem is unclear and you need to explore it together |
| You want a durable record of the decision | Emotions are running high, or tone is being misread |
| Readers are in different time zones | A quick yes or no is blocking someone right now |

A useful rule: if a written thread has gone three rounds without converging, move it to a short call. After the call, write the outcome back into the thread. The sync conversation solves the problem; the written summary makes it real for everyone who was not there.

When you do write asynchronously, make your message complete. "Hey, got a minute?" forces the other person to stop, reply and wait. Instead, send the full question with its context: "When you have a moment, can you check whether the run id in the protocol should be a counter or a random string? I lean counter because it makes stale-message checks a simple comparison. Not urgent, sometime today."

## Writing in code review and pull requests

Your pull request description is the first thing a reviewer reads. Apply the same habits: what changed, why, how you tested it, and what you want the reviewer to look at closely. The [pull request template](../templates/pr-description.md) gives a structure. In review comments, say whether a remark is blocking or a suggestion, and explain the reason behind a request so the author learns the principle, not just the fix. [Code review](../03-quality/05-code-review.md) covers this in detail.

## Key takeaways

- Before you write, name the reader and the decision they need to make, then put your conclusion and your ask in the first two sentences.
- One idea per paragraph, concrete examples over abstractions, and cutting every word that does not change what the reader will do.
- Diagrams need a legend, should answer one question, and belong next to the code or doc they describe, preferably in a text-based format that lives in version control.
- A weekly status update with done, next, risks and asks lets others plan; risks should be quantified and asks should name a person and a date.
- Choose async by default for durable, thoughtful communication, switch to a short call when a thread stops converging, and write the outcome back down.

## Try it

Take the last long message or pull request description you wrote. Rewrite it so the first two sentences contain the conclusion and any ask. Then cut it by a third without losing a fact the reader needs. Finally, draw one text-based sequence diagram of the host and sandbox exchanging a `run` request and its results, with a legend, as if you were adding it to a design doc for [Exercise 3: A versioned message protocol](../07-practice/03-message-protocol-validator.md). Show both versions to a teammate and ask which one they would rather receive.

## Senior signals

- Their messages and pull request descriptions open with the decision or ask, so reviewers respond quickly and rarely ask "what do you need from me?"
- They raise risks in weekly updates early, with an estimate of impact in days, rather than announcing a slip on the due date.
- After a meeting or call that settles something, they post a short written summary of the decision and the actions, with owners, where the rest of the team will find it.

---

Next: [Influence without authority](02-influence-without-authority.md)
