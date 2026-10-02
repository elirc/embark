# Template: postmortem

**How to use.** Start within a day or two of the incident, while memories and logs are fresh, and review it with the people involved within a week. Write for a reader who was not there, in blameless language (the guide below the template shows how). See [Incident response and postmortems](../05-delivery/05-incident-response-and-postmortems.md), and practice with [Exercise 12: Run an incident drill and write the postmortem](../07-practice/12-incident-drill-and-postmortem.md).

---

# Postmortem: <short description of what users experienced>

| Field | Value |
|---|---|
| Incident date | *Date (UTC)* |
| Authors | *Names* |
| Status | *Draft, In review, Final* |
| Severity | *Your team's scale, for example SEV-1 to SEV-3* |
| Incident commander | *Name* |

## Summary

*Three to five sentences: what happened, who was affected, how long it lasted, how it was resolved. Someone who reads only this section should know the essentials.*

## Impact

*Who was affected and how, with numbers where you have them and an honest "unknown" where you do not. Include user impact (what people saw or lost), data impact (anything incorrect or lost, and whether it was corrected), and internal impact (time spent, other work delayed).*

## Detection

*How did you find out? An alert, a user report, a teammate noticing? How long after the problem began? If detection was slow, say what signal would have caught it sooner.*

## Timeline

*All times in UTC. Include what was known and decided at each point, not only actions. Mark the start of impact, detection, mitigation and resolution.*

| Time (UTC) | Event |
|---|---|
| *HH:MM* | *What happened, what was known, what was decided* |

## Contributing factors

*The conditions that together allowed this incident. There is rarely one root cause. Look across code, tests, review, deployment, monitoring, documentation and team process. For each factor, explain why the situation made sense to the people involved at the time.*

1. *Factor, and why it seemed reasonable at the time*

## What went well

*Things that limited the damage or sped up recovery. These are worth keeping deliberately.*

## What went poorly

*Things that made the incident worse or slower to resolve.*

## Where we got lucky

*Things that helped but that you cannot count on next time. Each one is a candidate for an action item.*

## Action items

*Specific, owned and dated. Prefer actions that reduce the chance of recurrence or the size of the impact over actions that ask people to be more careful.*

| Action | Type | Owner | Due | Status |
|---|---|---|---|---|
| *What will be done* | *Prevent, Detect, Mitigate, Process* | *One name* | *Date* | *Open, In progress, Done* |

## Lessons

*Two to four short points about what the team learned that applies beyond this incident.*

---

## Blameless language guide

A blameless postmortem describes what the system allowed, not who failed. It is not vague; it is precise about events and neutral about people.

| Instead of | Write |
|---|---|
| "Sam forgot to add a test." | "The change had no test for retry behavior, and the review checklist did not ask for one." |
| "Ops was too slow to notice." | "No alert covered this failure mode; the first signal was a support ticket 95 minutes after impact began." |
| "Someone deployed on a Friday." | "The deploy process did not distinguish between low-risk and high-risk changes." |
| "Human error." | Describe the action, the information available at the time, and what in the system made the action easy to get wrong. |

Check every sentence in "Contributing factors" and "What went poorly". If a sentence has a person as the subject of a failure, rewrite it with the system, process or missing safeguard as the subject.

---

## Example excerpt (illustrative, for Hoist)

*A fictional incident, shown only to illustrate level of detail.*

**Summary.** After a release at 14:05 UTC, learners with an older cached sandbox document saw "Run" do nothing in DOM mode for about two hours. The new host sent protocol version 2 messages; the cached sandbox only understood version 1 and ignored them silently. A rollback at 16:12 UTC restored service. No progress data was lost.

**Timeline (excerpt).**

| Time (UTC) | Event |
|---|---|
| 14:05 | Release with protocol v2 deployed. |
| 15:20 | First support report: "Run button broken on lesson pages". |
| 15:41 | Incident declared. Commander assigned. Reproduced only in a browser profile with the old service worker. |
| 16:02 | Decision: roll back rather than ship a fix, because the fix also needed a service-worker update. |
| 16:12 | Rollback complete; reports stop. |

**Contributing factors (excerpt).**
1. The handshake did not fail loudly on a version mismatch. Silent ignoring had seemed safest when the protocol was designed, because unknown messages were assumed to come from other frames.
2. End-to-end tests always ran with a fresh browser profile, so a cached older sandbox was never exercised.

**Action items (excerpt).**

| Action | Type | Owner | Due | Status |
|---|---|---|---|---|
| Show "please reload" when the sandbox handshake reports an unsupported version | Mitigate | Runner owner | 2026-05-08 | Open |
| Add an e2e test that runs the new host against the previous release's sandbox document | Prevent | Test owner | 2026-05-15 | Open |
