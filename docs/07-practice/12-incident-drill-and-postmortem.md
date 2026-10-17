# Exercise 12: Run an incident drill and write the postmortem

> **Level:** 3 Advanced
> **Time:** 3 to 5 hours (a 60 to 90 minute drill, plus preparation and writing)
> **Draws on:** [Incident response and postmortems](../05-delivery/05-incident-response-and-postmortems.md), [Communicating technical ideas](../06-people/01-communicating-technical-ideas.md), [Ownership and judgment](../06-people/05-ownership-and-judgment.md)
> **Summary:** Run a tabletop incident drill, then write a blameless postmortem.

## Goal

Run a tabletop incident drill with a small group, using a fictional Hoist scenario in which a deploy makes offline sync replays double-apply XP. Assign roles, play the incident from first report to resolution, keep a timeline, then write a blameless postmortem with the [postmortem template](../templates/postmortem.md).

## Background

Incidents are stressful, and stress makes people forget process. A tabletop drill is a rehearsal: a facilitator describes what is happening, and the group talks through what they would do, step by step. Nothing is actually broken. The point is to find gaps in process, tools and knowledge while the stakes are zero.

A blameless postmortem asks how the system (code, process, tools, incentives) allowed the failure, not who made a mistake. People who fear blame hide information, and hidden information is how incidents repeat.

The scenario uses a real part of Hoist's design: signed-in progress syncs through `POST /api/progress/sync` with an offline queue that replays in order. If replay is not idempotent, a retried request is applied twice. [Exercise 9](09-idempotent-offline-queue.md) builds the protection; this exercise imagines it failing.

## Constraints

- At least three people, ideally four or five. If you are organizing alone, facilitate and recruit two colleagues for an hour.
- A fixed time box. When it ends, stop, even if unresolved, and record where you got to.
- The facilitator reveals hidden facts only when the group takes an action that would discover them.
- Timeline entries use UTC scenario time, not the drill's real clock.
- No sentence in the postmortem has a person as the cause of the failure.

## The scenario

**Known at the start.** At 09:40 UTC on a weekday, a release went out including a refactor of the client's sync module. At 11:15 UTC, support forwards three messages from learners who "leveled up twice in one lesson". One screenshot shows a daily XP total far above what a day's work could earn.

**Hidden facts (facilitator only).**

1. The refactor moved idempotency key creation from enqueue time to send time, hashing the event with the attempt timestamp, so every retry carries a new key. (Found by reading the release diff or sync code.)
2. The database's unique constraint on user, item type and item protects `completions`, so completion rows and per-item XP are correct. (Found by querying `completions`.)
3. `activity_days.xp` is incremented per applied event, so retries inflate daily XP, levels and XP-based achievements. (Found by comparing `activity_days` with `completions`.)
4. Only users whose devices retried a sync are affected, mostly on unreliable connections or laptops closed mid-sync. (Found by segmenting affected users.)
5. Rolling back the client stops new damage only as affected clients load the new version, which can take hours for tabs left open. (Found by asking how clients pick up releases.)
6. As a stop-gap, the server could reject events whose payload matches one applied in the last 24 hours. (Found by asking what the server can do alone.)

**Injects**, at roughly these points:

- 10 minutes: two more support messages; one learner's streak achievement unlocked early.
- 25 minutes: a teammate asks whether to post a status update for learners.
- 40 minutes: someone notes the error dashboard is quiet. Everything returns 200.
- 55 minutes: a product manager asks whether inflated XP will be corrected, and whether learners will be told.

## Roles

- **Facilitator:** runs the scenario, reveals facts, adds injects, keeps time. Does not solve the problem.
- **Incident commander:** coordinates who works on what and when to change course. Does not debug.
- **Investigators (one or two):** say what they would look at and why, and ask the facilitator what they see.
- **Communications lead:** writes team updates and drafts any learner-facing message.
- **Scribe:** keeps the timeline of what was known, decided and done.

## Steps

1. **Prepare (30 minutes).** Read the incident response chapter, share the public scenario, brief each role privately, and give the scribe a timeline document.
2. **Run the drill (60 to 90 minutes).** The commander opens by stating what is known and assigning first actions. The facilitator answers only with what investigators would plausibly see.
3. **Debrief (15 minutes).** Each person names one thing that helped and one that got in the way.
4. **Write the postmortem.** Fill every template section, for a reader who was not there.
5. **Review the language.** Rewrite any causal sentence that names a person: "The refactor changed when the key was created, and no test covered retries", not "the author broke idempotency".
6. **Share it** with the participants and one outsider, and ask the outsider what they still do not understand.

## Acceptance criteria

- [ ] The drill ran with at least three people, every role assigned, within the time box.
- [ ] The timeline has at least ten entries with UTC scenario timestamps.
- [ ] Every section of the postmortem template is filled.
- [ ] Contributing factors include at least one technical, one testing and one process or tooling factor.
- [ ] Every action item has an owner, due date and status, and at least one would have prevented or detected this earlier.
- [ ] No sentence names a person as the cause.
- [ ] An outsider read the postmortem, and a revision answers their questions.

## Stretch goals

- Rerun the scenario with roles swapped and compare timelines.
- Design the data correction for `activity_days.xp`, and state what cannot be recomputed exactly.
- Write the alert that would have caught this within minutes: signal, threshold and who it pages. (See [Observability for frontend engineers](../04-systems/06-observability.md).)

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Drill structure | Unstructured chat | Roles and time box held | Roles held under pressure; the commander delegated rather than debugged |
| Timeline | Sparse or reconstructed later | Complete, timestamped | Captures decisions and their reasons, not just actions |
| Causal analysis | One root cause | Several factors | Factors across code, tests, process and detection, each with why it seemed reasonable then |
| Action items | "Be more careful" | Specific, owned | Specific, owned, dated, prioritized by recurrence and impact reduction |
| Blameless writing | Names people as causes | Neutral | Neutral yet clear about what happened, without hedging |
| Communication | No updates | Internal updates | Internal and learner-facing updates a non-technical reader understands |

## Reflection questions

1. Why was the error dashboard quiet? What does that say about errors versus wrong results?
2. Was rolling back the right first move for code that runs in the browser rather than on a server?
3. Where did the group lose most time: missing information, missing access or unclear roles?
4. Which action item would you bet on to stop this class of incident, not just this one?

Back to the [practice set](README.md) or the [Hoist engineering handbook](../README.md).
