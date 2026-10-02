# Running meetings and design reviews

> **Reading time:** 12 minutes
> **Prerequisites:** [Writing design docs and ADRs](../02-design/06-design-docs-and-adrs.md), [Communicating technical ideas](01-communicating-technical-ideas.md)
> **Summary:** Run meetings that end in decisions, and design reviews that surface real risks, by preparing an outcome, a pre-read and a decision owner, and by recording what was decided.

Meetings have a bad reputation among engineers, and many deserve it. A meeting with no purpose, no preparation and no record wastes the time of everyone in it, multiplied by the number of people. But some problems are solved far faster by people talking together than by any written thread. The skill is knowing which problems those are, and running the meeting so that it actually solves them.

Design reviews are a special kind of meeting with high stakes: they are where expensive mistakes are cheapest to catch. This chapter covers both, with a full worked example for one of Hoist's trickiest designs, the merge of guest progress into an account.

## Should this be a meeting?

Before you send an invite, ask what you need from the people in the room.

| If you need | Prefer |
|---|---|
| To share information that needs no discussion | A written update |
| Comments on a draft | An async review of the document, with a deadline |
| A decision between clear options, with little disagreement | A written proposal and a named approver |
| To resolve a disagreement that writing has not settled | A meeting |
| To explore a vague problem together | A meeting, or a pairing session |
| To build shared understanding of a big change before it starts | A meeting, with a pre-read |

A meeting is justified when the conversation itself, with its quick back and forth, is what produces the result. If one person will talk and everyone else will listen, write it down instead. The trade-offs between written and spoken communication are covered more broadly in [Communicating technical ideas](01-communicating-technical-ideas.md).

## The parts of a good meeting

### An agenda with a desired outcome

Every meeting invite should say what the meeting is for in one sentence, in terms of the outcome. "Discuss sync" is a topic. "Decide whether the offline queue stores events or full snapshots" is an outcome. With an outcome, everyone knows when the meeting has succeeded and can end it.

List agenda items with a rough time for each. Put the most important item first, so it gets the freshest attention and is not squeezed by overruns.

### A pre-read

If people need context to contribute, send it at least a day ahead. Keep it short. A one-page summary with a link to the full design doc is more likely to be read than the full doc alone.

Some teams start design meetings with ten minutes of silent reading. This is a good fallback when you cannot trust everyone to read ahead, and it puts everyone on the same footing.

### A timebox

Set the length to fit the outcome, not the calendar default. Many decisions need 25 minutes, not an hour. Keep to it. If the time runs out before a decision, do not drift on; agree what is missing and how it will be resolved.

### A decision owner

Name the person who will make the decision if the group does not reach agreement. Without one, meetings end in "let us think about it more," which usually means nothing happens. The decision owner listens to everyone, then decides. Most of the time the group converges and the owner simply confirms it.

### Notes with decisions and actions

Someone, not the facilitator if possible, takes notes. Notes do not need to be a transcript. They need three things:

- **Decisions:** what was decided, and briefly why.
- **Actions:** what will be done, by whom, by when.
- **Open questions:** what is unresolved, and who owns resolving it.

Post the notes where the team will find them, within a few hours of the meeting. A decision that exists only in the memories of the attendees will be remembered differently by each of them within a week.

## Design reviews

A design review is a structured meeting (or async process) where engineers examine a proposed design before it is built. Its purpose is to find problems while they are still cheap to fix: before the schema is migrated, before the protocol is versioned, before three other modules depend on the wrong shape.

The design itself usually lives in a design doc, and its outcome usually becomes an architecture decision record (ADR). Both are covered in [Writing design docs and ADRs](../02-design/06-design-docs-and-adrs.md).

### Before the meeting

- **The author circulates the doc** with enough time for a careful read, typically two working days for anything significant.
- **The author states the decision needed** at the top. "Approve the merge rules in section 3, and choose between client-side and server-side merge in section 4." Reviewers then know where to focus.
- **Reviewers read beforehand** and leave written comments. The meeting is for discussing the comments that need discussion, not for reading the doc aloud.
- **The right reviewers are invited.** At least one person who knows the area well, one who will depend on the result, and, for anything touching the sandbox, auth or data, someone thinking about security.

### During the meeting

- **The author summarizes in a few minutes:** the problem, the proposal, the decision needed. No slides that repeat the doc.
- **Reviewers raise risks in order of severity.** Start with the issues that could cause data loss, security holes or a redesign. Style and naming come last, if at all.
- **Separate "must address" from "consider."** A "must address" item blocks approval: the design is wrong or unsafe without it. A "consider" item is a suggestion the author may accept or decline with a reason. Labelling each item explicitly prevents the common failure where every comment feels blocking and the author tries to satisfy all of them.
- **Stay on the design.** If a discussion turns into implementation detail that does not affect the decision, park it.

### After the meeting

- **Record the outcome as an ADR,** using the [ADR template](../templates/adr.md): the context, the decision, the alternatives considered, the consequences. Link it from the design doc.
- **The author updates the design** for every "must address" item and replies to each "consider" item with accept or decline.
- **Actions get owners and dates** like any other meeting.

## Worked example: the guest merge design review

The spec says that on sign-up or log-in, guest progress merges into the account: union of completions, highest XP per item, most recently edited code per file. That sounds simple. It has enough edge cases to deserve a review. Here is how the agenda and notes might look.

### The agenda

```
Design review: guest progress merge on sign-up and log-in
Author: Dev    Decision owner: Priya (tech lead)    Note-taker: Sam
Length: 45 minutes
Pre-read: design doc "Guest merge" (sent Monday), comments due Wednesday

Desired outcome:
  Approve the merge rules (doc section 3) and decide where the merge runs
  (client or server, doc section 4).

Agenda:
  1. Author summary: problem, proposal, decisions needed       (5 min)
  2. Must-address risks from written comments, by severity     (20 min)
  3. Client vs server merge: decision                          (10 min)
  4. Consider items, parking lot, actions                      (10 min)
```

### The notes

```
Guest merge design review — notes
Attendees: Dev (author), Priya (decision owner), Sam (notes), Ana, Ben, Lee (product)

DECISIONS
1. Merge runs on the server, inside POST /api/progress/sync, as one transaction.
   Why: one implementation, one place to test, and the client can be offline
   and replay later without inventing its own merge.
2. Merge rules approved with two changes (see must-address 1 and 2).
3. Record as ADR "Guest merge runs server-side in one transaction".

MUST ADDRESS (blocks approval)
1. Solution-revealed flag. If the guest completed a task with the solution
   revealed (half XP) and the account has the same task without it, highest
   XP picks the account row. Keep the whole row with the highest XP, not XP
   from one side and the flag from the other. Owner: Dev.
2. Idempotency. Logging in on two browsers sends the same guest batch twice.
   The merge must give the same result if applied twice. Add a property test:
   merge(merge(a, g), g) equals merge(a, g). Owner: Dev.
3. Guest store cleared too early. Do not delete the IndexedDB guest data
   until the server confirms the merge. Owner: Ben.

CONSIDER (author may decline with a reason)
1. "Most recently edited" uses client clocks; two devices can disagree.
   Suggest using updated_at but accepting small skew, since the same learner
   rarely edits the same file on two devices within seconds. Dev: accepted,
   note it in the ADR as a known limit.
2. Spec is silent on review_cards and activity_days. Proposal: for review
   cards keep the lower box (safer for learning); for activity days take the
   per-day maximum of minutes and XP. Dev: accepted, log in DECISIONS.md.
3. Show the learner a short notice after merge ("Your progress on this device
   is now saved to your account"). Lee to confirm copy with design.

PARKING LOT
- Should account deletion also clear any remaining guest store on the device?
  Ben to raise at next planning.

ACTIONS
- Dev: update design doc for must-address 1 and 2, write ADR (Friday)
- Ben: change guest store clearing to wait for server confirmation (Friday)
- Dev: property tests for idempotency and "never loses a completion" (next week)
- Lee: notice copy (Thursday)
```

Look at what makes these notes useful. Decisions are numbered and come first, with a reason. Every "must address" item is concrete enough to test. "Consider" items record what the author did with them, so nobody re-raises them. Gaps where the spec is silent are noticed and sent to `DECISIONS.md`, as SPEC.md section 1 requires. The design work behind these rules is explored in [State management and local-first sync](../02-design/04-state-management-and-local-first-sync.md) and practiced in [Exercise 8: Design the guest merge and property-test it](../07-practice/08-guest-merge-property-tests.md).

## Facilitating

The facilitator keeps the meeting on track toward its outcome. In small teams this is often the author or the decision owner. The job has a few parts.

### Drawing out quiet people

The loudest voice in a room is not always the best-informed one. Some people need time to think before they speak, some are new and unsure whether their concern is welcome, and some are in a different time zone at the end of their day.

Practical techniques:

- Ask for written comments before the meeting, so people who prefer writing have already contributed.
- Call on people by name with a specific, easy question: "Ben, you built the guest store. Does clearing it after confirmation cause any trouble?"
- Go around the room briefly on key decisions: "Any must-address concerns? Lee, then Ana."
- Credit points to the person who made them, especially when someone else repeats them louder.

### The parking lot

When a discussion is valuable but off the meeting's purpose, write it in a "parking lot" list and move on. This respects the point without letting it consume the time. At the end, give each parking lot item an owner or explicitly drop it. A parking lot that is never reviewed is just a polite way of ignoring people.

### Ending early

If you reach the outcome in 20 minutes of a 45-minute slot, end the meeting. Confirm the decisions and actions, then let everyone go. Ending early when the work is done is one of the easiest ways to make people glad to attend your meetings.

### Ending without a decision

Sometimes you cannot decide. A key person is missing, or a fact is unknown. Then the meeting's job is to make the next step concrete: what is missing, who will find it, and when the decision will be made. "Ben will test whether the worker can be created inside the frame by Tuesday; Priya decides on Wednesday based on the result" is a fine meeting outcome.

## Running a recurring meeting

Standups, planning sessions and retrospectives repeat, and they decay. Every so often, ask whether a recurring meeting still serves its purpose. Could the standup be a written thread on most days? Has the planning meeting grown to an hour because nobody prepares? Changing or cancelling a recurring meeting that has stopped working is a small, visible act of ownership.

## Key takeaways

- Hold a meeting only when the conversation itself produces the result; share information and gather draft comments in writing.
- Every meeting needs a stated outcome, a pre-read if context is required, a timebox, a decision owner and notes that list decisions, actions with owners and open questions.
- In design reviews, the author states the decision needed, reviewers read beforehand, and risks are raised by severity and labelled "must address" or "consider."
- Record the design review outcome as an ADR and send gaps where the spec is silent to `DECISIONS.md`.
- Facilitate by drawing out quiet people, parking off-topic discussions with owners, and ending early when the outcome is reached.

## Try it

Choose a real design question, or use Hoist's: "Should the offline sync queue store individual events or full progress snapshots?" Write a one-page pre-read with the decision needed at the top. Then write the agenda for a 30-minute review in the format above, with a desired outcome, timed items, a decision owner and a note-taker. If you can, run the review with two colleagues. Afterwards, write the notes with decisions, must-address items, consider items and actions, and turn the decision into an ADR using the [ADR template](../templates/adr.md). [Exercise 7: Write an ADR for the SQLite driver](../07-practice/07-adr-sqlite-driver.md) gives further practice on the ADR itself.

## Senior signals

- Their meeting invites state the desired outcome and the decision owner, and their meetings regularly end early with decisions recorded.
- In design reviews, they label each of their concerns as "must address" or "consider" and lead with the highest-severity risk.
- Within hours of a review they post notes with numbered decisions, owned actions and an ADR link, and they follow up on the parking lot.

---

Next: [Ownership and judgment](05-ownership-and-judgment.md)
