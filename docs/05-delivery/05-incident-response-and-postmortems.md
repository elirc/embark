# Incident response and postmortems

> **Reading time:** 13 minutes
> **Prerequisites:** [CI/CD and release discipline](02-ci-cd-and-release-discipline.md), [Offline and resilience](../04-systems/05-offline-and-resilience.md)
> **Summary:** Respond to production problems in a calm, structured way that limits harm first, then learn from them through blameless postmortems with action items that actually get done.

Every system that real people use will eventually fail in a way nobody predicted. Tests, reviews and careful releases reduce how often that happens; they do not make it impossible. What separates a mature team from an immature one is not whether incidents happen but what happens next: whether the response is calm and organized, whether users are told the truth, and whether the team learns something that changes the system rather than just agreeing to "be more careful".

This chapter covers what counts as an incident for Hoist, how to organize a response even on a tiny team, what to do in the first hour, and how to write a blameless postmortem. It ends with a complete short example.

## What counts as an incident

An incident is an unplanned event that harms users, or puts them at real risk, and needs a coordinated response beyond normal work. A typo in a lesson is a bug. A slow page is a performance issue. They become incidents when the harm is serious or spreading and someone needs to drop what they are doing.

Some plausible Hoist incidents:

- **A deploy breaks the runner, so no Check passes.** The core learning loop is down for everyone. Highly visible, usually easy to roll back.
- **A sync bug loses guest progress on sign-up.** The guest merge is supposed to be a union of completions, with the highest XP and the most recent code per file. If a bug clears the local IndexedDB store before the server confirms the merge, that progress may be gone for good. Fewer people may notice at first, but the harm cannot be undone.
- **A service worker pins users to a broken version.** The server is fixed, but returning learners keep running a cached broken bundle. A rollback does not reach them.
- **A sandbox escape report.** Someone reports that learner code in a shared playground link can read data from the parent page. Nobody may have been harmed yet, but the risk is to every user who opens a link. See [Threat modelling the Hoist sandbox](../04-systems/03-threat-modelling-the-sandbox.md).

Notice that visibility and severity are not the same. A broken Check button is loud; silent data loss is quiet and worse.

## Severity by user impact

Severity levels let everyone agree quickly on how much to drop. Define them by impact on users, not by which component broke or how embarrassing it is.

| Level | Definition | Hoist examples | Response |
|---|---|---|---|
| SEV1 | Core path broken for most users, any irreversible data loss, or an active security exposure | Runner broken everywhere; guest progress lost on sign-up; confirmed sandbox escape | All hands; incident lead assigned at once; user-facing updates at a regular cadence |
| SEV2 | A major feature broken for some users, or a workaround exists | Canvas mode broken but console mode works; sync delayed but local progress intact | Lead and fixer assigned; updates when status changes |
| SEV3 | Minor or cosmetic impact, limited reach | Search results out of order; one cheat sheet fails to print cleanly | Normal bug process, no incident roles |

Declare early. If you are unsure whether something is a SEV1 or a SEV2, call it the higher one. Downgrading later costs nothing; discovering an hour in that nobody was coordinating costs a lot.

## Roles, even on a tiny team

An incident has three jobs, and they compete for attention. Give each to a named person.

- **Incident lead.** Coordinates. Decides what to try next, who does it, and when to escalate or stand down. The lead deliberately does not debug, because someone deep in a stack trace cannot also see the whole picture.
- **Communicator.** Writes updates for users and for the rest of the team, on a schedule. Shields the fixers from "any news?" messages. Often also keeps the timeline.
- **Fixer (one or more).** Investigates and makes changes, announcing each change before making it.

On a two-person team, one person may hold two roles. The combination to avoid is lead plus fixer, because the fixer's tunnel vision is exactly what the lead exists to counter. If you are alone, say out loud (or write in the channel) which hat you are wearing at each moment. It sounds silly and it works.

## The first hour

### 1. Declare, assign, open a channel

Say "this is an incident", state the severity, name the roles, and open one place where all discussion happens: a channel, a call and a shared document for the timeline.

### 2. Stabilize before you diagnose

Your first goal is to stop the harm, not to understand it. Mitigation and repair are different things. If the last deploy is the likely cause, roll it back now and investigate afterwards. If a kill switch exists for the misbehaving feature, flip it (see [Feature flags and gating](04-feature-flags-and-gating.md)). If guest data might be at risk, ship or configure whatever stops the destructive step first.

This is why the rollback plan in [CI/CD and release discipline](02-ci-cd-and-release-discipline.md) must exist before the incident. And it is why Hoist needs extra thought: a server rollback does not roll back a service worker cache on learners' devices.

### 3. Communicate early and plainly

The first update should go out within minutes, before you know the cause. Say what is affected, what users should do, and when the next update will come. Avoid jargon and speculation.

```text
Some learners can't run code in drawing projects right now. Your saved
code and progress are safe. We're working on it and will post another
update by 15:30.
```

Then keep the promise: post at the stated time even if the news is "still working on it".

### 4. Keep a timeline

Write down, with timestamps, what was observed, what was tried and what was decided. Memory during an incident is unreliable, and the postmortem depends on this record. The communicator or a dedicated scribe owns it, but anyone can add lines.

### 5. Do not make it worse

Change one thing at a time and announce it first. Back up `./data/hoist.db` before any data repair. Prefer reversible actions. Resist the urge to deploy an untested "quick fix" when a rollback is available.

### 6. Confirm recovery with real signals

Verify with the same signal that showed the problem: the learner's report, a failing smoke test, an error rate. In Hoist, that means testing in a browser profile that has the old service worker installed, not only in a fresh one. Then stand down explicitly, and schedule the postmortem.

## Blameless postmortems

A postmortem is a written review of an incident, done after the pressure is off, whose purpose is learning. "Blameless" means the review assumes people acted reasonably given what they knew at the time, and asks how the system made the failure possible. If one person could make a mistake, the next person could too; the fix belongs in the system.

Blameless does not mean nobody is accountable. It means accountability takes the form of improving the system, and that people can describe exactly what they did without fear. Without that honesty, the timeline is fiction and the lessons are wrong.

A useful postmortem has these parts (the [Template: postmortem](../templates/postmortem.md) lays them out):

- **Summary.** Two or three sentences a busy reader can stop after.
- **Impact.** Who was affected, how, and for how long, as precisely as you can honestly state. If you cannot measure it, say so; that is itself a finding.
- **Timeline.** From the triggering change to full recovery, with timestamps.
- **Contributing factors.** Plural, on purpose. Incidents in real systems almost always come from several conditions lining up: a gap in tests, a default nobody revisited, a monitoring blind spot. Searching for one "root cause" tends to stop at the first plausible culprit, often a person. Richard Cook's short paper *How Complex Systems Fail* is a good companion read on why single-cause explanations mislead.
- **What went well.** Things to keep doing. Responses that worked deserve to be reinforced.
- **Where we got lucky.** Conditions that limited the damage by chance. These are hidden risks.
- **Action items.** Each one specific, with an owner and a due date. Prefer changes to the system (a test, a guard, an alert, a safer default) over changes to behavior ("remember to...").
- **Follow-through.** A date to review progress. The postmortem is not closed until its action items are done or explicitly dropped with a reason.

## Example postmortem (fictional)

*Everything below is a fictional incident written to illustrate the format. It did not happen, and the times and dates are invented.*

### Summary

A release shipped a broken `hoist/pen` helper module. We rolled the server back within the hour, but the service worker had cached the broken module under a stable URL, so returning learners kept running it, in some cases offline, until a second release replaced the service worker the next day.

### Impact

Learners who had loaded Hoist during the broken release could not run canvas-mode code. Every canvas task failed its checks with a "move is not a function" error, which the error explainer described as calling a non-function, so the help text pointed learners at their own code. Console and DOM modes were unaffected. Saved code and progress were not lost. We cannot say how many learners were affected because Hoist has no client-side error reporting.

### Timeline

| Time | Event |
|---|---|
| Day 1, 14:05 | Release deployed. Smoke tests pass in a fresh browser profile. |
| Day 1, 14:50 | First learner report: pen projects fail on every task. |
| Day 1, 15:00 | Incident declared, SEV1. Lead, communicator and fixer assigned. First user update posted. |
| Day 1, 15:20 | Cause narrowed to the release; server rolled back to the previous artifact. Smoke tests pass. |
| Day 1, 15:35 | New report from a learner who reloaded: still broken. Fixer reproduces using a profile that had visited Hoist during the release. |
| Day 1, 16:10 | Found: the service worker serves `/runner/helpers/pen.js` cache-first, the URL is not fingerprinted, and the cache name did not change between releases. |
| Day 1, 16:30 | User update: a hard refresh (which bypasses the service worker for that page load) works around the problem until a fix ships. |
| Day 2, 11:00 | Release with a new cache name, deletion of old caches on activation, and fingerprinted helper URLs. Reload banner shown when a new worker is waiting. |
| Day 2, 12:00 | Verified in a profile with the old worker: after one reload, pen projects work. Incident closed. |

### Contributing factors

- Helper modules were served from stable URLs rather than content-hashed ones, unlike the main bundles.
- The service worker's cache name was a hand-edited constant that nobody changed in this release, so old entries were never cleared.
- The cache-first strategy for runner files was chosen to make lessons work offline, which is a spec requirement. It had no expiry and no version check.
- Smoke tests and the content validator always run in a fresh browser profile, so they cannot see what returning users see.
- The rollback runbook assumed that rolling back the server restores every user.
- No client error reporting meant detection depended on learners writing in.

### What went well

- The server rollback took minutes because the previous artifact was kept and the runbook was current.
- The first user update went out within ten minutes of declaring and said plainly that progress was safe.
- The fixer's first suggested workaround was "clear site data". The communicator noticed that this would also erase guest progress stored in IndexedDB, and the published advice became a hard refresh instead.

### Where we got lucky

- The broken code affected only canvas mode. A broken console runner would have hit every track 1 lesson.

### Action items

| Action | Owner | Due |
|---|---|---|
| Derive the service worker cache name from the build id and delete other caches on activation | Platform owner | Day 5 |
| Fingerprint every file under `/runner/` | Runner owner | Day 5 |
| Add a Playwright test that installs release N, upgrades to N+1 and asserts the new runner is used | Platform owner | Day 10 |
| Add the "returning user" profile to post-deploy smoke tests | Release owner | Day 10 |
| Ship minimal client error reporting for runner start failures | Runner owner | Day 20 |
| Update the rollback runbook with steps for service worker rollouts, including a self-unregistering worker | Release owner | Day 10 |

Review of action items: Day 21, at the weekly team meeting.

## Following through

The most common way postmortems fail is not bad analysis; it is action items that quietly never happen. Track them where the team tracks real work, review them on the stated date, and report their status in the next postmortem if the same factors appear again. If an action item turns out not to be worth doing, close it with a written reason. That is a decision; letting it rot is not. [Observability for frontend engineers](../04-systems/06-observability.md) covers the client-side signals that would have shortened detection in the example above.

## Key takeaways

- An incident is harm, or serious risk, that needs coordinated response; severity is defined by user impact, and quiet irreversible harm such as lost guest progress ranks above loud reversible breakage.
- Assign an incident lead, a communicator and fixers even on a tiny team, and keep the lead out of the debugging.
- In the first hour, stabilize before you diagnose, roll back if you can, communicate early and plainly on a promised schedule, and keep a timestamped timeline.
- Blameless postmortems list contributing factors rather than a single root cause, include what went well and where you got lucky, and assign action items with owners and dates.
- Offline-capable apps add a trap: a server rollback does not reach clients running a cached version, so service worker updates need their own versioning, tests and rollback plan.

## Try it

Pick one of the four Hoist incidents at the start of this chapter, other than the service worker one. Write the first user update you would send within ten minutes, list the first three stabilizing actions in order, and name the signal you would use to confirm recovery. Then write the contributing factors and action items as if the incident had happened, using the [Template: postmortem](../templates/postmortem.md). For a full guided version with a drill, do [Exercise 12: Run an incident drill and write the postmortem](../07-practice/12-incident-drill-and-postmortem.md).

## Senior signals

- In an incident, they quickly declare a severity, assign roles, and ask "can we roll back or switch it off?" before anyone starts reading code.
- Their postmortems name several contributing factors, avoid naming individuals as causes, and include at least one action item that changes tests, defaults or detection rather than asking people to be careful.
- They track postmortem action items to completion and raise it in planning when one is slipping, rather than letting it fade.

---

Next: [Estimating, scoping and cutting](06-estimating-scoping-and-cutting.md)
