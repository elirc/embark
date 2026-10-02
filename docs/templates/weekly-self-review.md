# Template: weekly self-review

**How to use.** Set aside 20 minutes at the end of each week and fill in one entry, newest at the top of a single running file that only you need to see. Write short, concrete notes with links to the evidence (pull requests, documents, test runs) while you still remember them. Over months, this file becomes the raw material for one-on-ones, performance reviews and promotion cases; see [Career ladders and how to use them](../06-people/06-career-ladders.md) and the skills matrix in the [Hoist engineering handbook](../README.md).

---

# Weekly self-review: <your name>

## Week of <date>

### What I shipped

*Things that reached users, teammates or the main branch. Link each one. Include non-code work: a review that caught a bug, a document, an unblocked colleague.*

- *Item and link*

### What I learned

*One to three things you understand now that you did not on Monday. A sentence each, in your own words. If you learned it from a person, note who, so you can thank them.*

- *Lesson*

### Decision log entries

*Decisions you made or strongly influenced this week, however small: a library choice, a scope cut, a test strategy. Record what you decided, the main alternative, and why. These are easy to forget and valuable later.*

| Decision | Alternative | Why |
|---|---|---|
| *What* | *What else was possible* | *The deciding reason* |

### Skills-matrix row I practiced

*Name one row from the skills matrix in the [handbook's README](../README.md) that you worked on this week, the level you think you are at, and the evidence. Be honest; "practiced, did not improve" is useful data.*

- **Row:** *Name of the row*
- **Where I think I am:** *Level*
- **Evidence:** *Link or description*

### What I would do differently

*One thing. Not a confession; a lesson. "Next time I will write the test for the retry path before the happy path" is better than "I was careless".*

### Next week's one focus

*One thing, not five. The thing that, if it is the only one you get done well, makes next week a good week.*

### Evidence for the career ladder

*Anything from this week that a promotion committee or your manager would want to see, mapped to the expectation it shows. Copy the ladder's wording where it helps you match.*

| Expectation | Evidence | Link |
|---|---|---|
| *Ladder expectation* | *What you did* | *Where to see it* |

---

## Example entry (illustrative)

*A fictional entry from an engineer working on Hoist.*

## Week of 2026-06-01

### What I shipped

- Loop timeout explanation for learners, with line highlighting (pull request link).
- Review of the offline queue pull request: found that idempotency keys were created at send time, which would double-apply retried events. Fixed before merge.

### What I learned

- `event.origin` is the string `"null"` for messages from our sandboxed iframe, so origin checks alone cannot tell our frame from any other opaque-origin frame. Checking `event.source` against the frame's `contentWindow` is what actually identifies it.
- fast-check shrinks failing inputs to small cases automatically; reading the shrunk case was faster than debugging the original failure.

### Decision log entries

| Decision | Alternative | Why |
|---|---|---|
| Match loop timeouts on error name, not message | Match on message text like engine errors | We produce this error ourselves, so the name is stable and the message can change freely |

### Skills-matrix row I practiced

- **Row:** Testing
- **Where I think I am:** Between mid-level and senior
- **Evidence:** Wrote a property test for the guest merge that caught a tie-breaking bug; I still reach for example tests first.

### What I would do differently

I would have asked for the queue review earlier. I sat on the question about key creation for a day because I was not sure I was right.

### Next week's one focus

Draft the goals and non-goals for the guest merge design and get one reviewer to agree on them before I write the proposal.

### Evidence for the career ladder

| Expectation | Evidence | Link |
|---|---|---|
| Finds and prevents defects in others' work through review | Caught the idempotency key bug in the queue review | Review comment link |
| Uses testing techniques appropriate to the risk | Property test on merge rules | Pull request link |
