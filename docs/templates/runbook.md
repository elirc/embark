# Template: runbook

**How to use.** A runbook is a written procedure for one kind of problem, detailed enough that someone who did not build the feature can follow it at an inconvenient hour. Write one runbook per kind of problem, not per service: "learners cannot log in" is a runbook, "the auth service" is not. Write it before launch, because writing it finds design gaps while they are still cheap to fix. Keep it next to the alert that links to it, so the person paged reaches it in one click. Test it with a drill: someone who did not write it follows it on a staging copy while you watch and say nothing, and every place they stop is a fix. The core is the five parts from [Operating what you ship](../05-delivery/08-operating-what-you-ship.md) (symptom, impact, checks, actions, escalation), with checks before actions on purpose. For the response around it, see [Incident response and postmortems](../05-delivery/05-incident-response-and-postmortems.md) and [Observability for frontend engineers](../04-systems/06-observability.md); when the runbook is not enough, the story goes in a [postmortem](../templates/postmortem.md). Copy everything below the line and replace the italic guidance.

---

# Runbook: <symptom in the words of the person who notices it>

| Field | Value |
|---|---|
| Owner | *A team or role, not a person who might leave* |
| Last tested | *Date of the last drill, and who followed it* |
| Last updated | *Date* |
| Alerts that link here | *Alert names, so you can find every caller if this file moves* |
| Related runbooks | *Problems that look similar but have a different cause* |

## Symptom

*What the person on call sees or hears: the alert text, the error message a user quotes, the graph that moved. Use the words they will search for. If a similar symptom has a different cause, say so and link that runbook.*

## Impact and urgency

*Who is affected (one user, one group, everyone), whether the harm can be undone, and how fast it grows. Map each case to your team's severity scale, for example "one learner: SEV-3; one school: SEV-2; everyone: SEV-1".*

## How it works

*The minimum a stranger needs: the moving parts in the order a request meets them, with file paths, constants and status codes. Five to ten sentences. If you cannot explain it this briefly, that is a design gap; record it below.*

## Before you start

*Access needed (which consoles, which roles) and how to get it. The dashboards and log queries you will use, as links. What not to touch, and why. Before any data repair, take a backup and write down where it is.*

## Checks

*Numbered and ordered: cheapest and most decisive first. Each check names exactly what to look at and ends in "go to action X". Stop at the first match.*

1. *Question. Where to look. What each answer means. Go to action A.*
2. *...*
3. *None of the above matched: go to Escalation.*

## Actions

*Lettered to match the checks. Each action has three parts: the steps, a verification that shows it worked, and a rollback if it made things worse.*

- **A. *Name.*** *Steps.* **Verify:** *what you should see.* **Roll back:** *how to undo it.*

## Escalation

*Named roles, not people: "auth owner", "security on-call". When to escalate: a time limit ("no progress after 30 minutes"), a scope trigger ("more than one network affected"), or any sign of an attack or data loss. Say when to declare an incident.*

## After the incident

*What to record while it is fresh: times, the checks that matched, the actions taken, anything in this runbook that was wrong. If users were harmed, start a [postmortem](../templates/postmortem.md). Update this runbook the same week.*

## Known gaps

*Design gaps the runbook revealed. Each one gets an issue link, so the gap is tracked work, not a sentence nobody reads.*

| Gap | Effect during an incident | Issue |
|---|---|---|
| *What is missing* | *What it makes slower or impossible* | *Link* |

## Change history

| Date | Change | Author | Reason |
|---|---|---|---|
| *Date* | *What changed* | *Name* | *Drill finding, incident, code change* |

---

## Writing checks that work at 3 a.m.

The reader is tired, alone and did not build the system. Write so they never have to guess.

| Instead of | Write |
|---|---|
| "Check the logs." | The exact query or dashboard panel, and what a normal and an abnormal result look like. |
| "Restart the server." | A check that confirms the case first, then the restart as an action with a verification and its side effects. |
| "See if the rate is high." | A number: "more than 20 a minute from one address". |
| "Investigate the database." | The read-only query to run, and a warning not to run writes without a backup. |
| "Contact Sam." | A role and how to page it: "page the auth owner through the on-call rota". |
| "It should recover on its own." | How long to wait, and what you will see if it does not. |

---

## Example excerpt (illustrative, for Hoist)

*Grounded in `lib/auth/rate-limit.ts`, `lib/auth/api.ts` and `lib/auth/request.ts` as they are today. The rules, codes and file paths are real. Hoist has no production proxy yet, so the proxy log queries and the contacts are placeholders.*

**Runbook: learners cannot log in and see "Too many attempts"**

**Symptom.** The log-in form shows "Too many attempts. Try again in N seconds." That text comes only from `rateLimited()` in `lib/auth/api.ts`: a 429 response with code `rate_limited` and a `Retry-After` header. Every bucket answers with the same text, so the message alone does not tell you which bucket is empty. A 401 with `invalid_credentials` is a wrong password, not this runbook.

**Impact and urgency.** Nobody loses data: the 429 is sent before any account is read or changed, and synced progress waits on the server. One learner: SEV-3. One school or office: SEV-2. Every network: SEV-1, because nobody can log in.

**How it works.** A log-in passes two token buckets. A **token bucket** holds a few tokens; each request takes one, and tokens refill at a fixed rate. The per-address rules are in `AUTH_RATE_LIMITS`: `login` holds 10 and refills one every 30 s, `signup` 5 per 120 s, `reset-request` 5 per 300 s, and `reset-confirm`, `password` and `account` 10 per 30 s. The per-email rules are in `SUBJECT_RATE_LIMITS`: log-in 10 per normalised email, then one a minute. `app/api/auth/login/route.ts` first calls `guardMutation(request, "login")`, which takes from the bucket keyed by route and client address, then `limitEmail("login", email)` once the body is valid and before the password is checked, so wrong passwords use tokens from both; a refused request uses none from the bucket that refused it. The other handlers in `app/api/auth/` and the DELETE handler in `app/api/account/route.ts` pass their own route name to `guardMutation()`. The address comes from `clientIp()` in `lib/auth/request.ts`: it reads `X-Forwarded-For` only when `HOIST_TRUST_PROXY` is a hop count from 1 to 10, and takes the entry that many places from the right; in production without it there is no per-address bucket at all, and the server logs one warning. Buckets live in one process's memory, so a restart forgets them and several instances each allow the full rate (`DECISIONS.md`, milestone 6; `SECURITY.md`, rate limits).

The arithmetic for a class of 30 behind one school address: 10 log in at once, and the other 20 get one token every 30 s, so the last one waits 20 x 30 s = 600 s, about 10 minutes.

**Checks.**

1. **Can someone on a different network log in?** Ask a teammate to try their own account on mobile data. If they also see the message, every client may share one address: when `HOIST_TRUST_PROXY` is lower than the number of proxies that append to `X-Forwarded-For`, `clientIp()` reads a proxy's address instead of the learner's. Compare the setting with the proxy chain: *placeholder query showing the `X-Forwarded-For` values reaching `/api/auth/login`*. Go to action A.
2. **Is it one learner, on every network?** That is their per-email bucket. If they made the attempts, each new try waits up to a minute; suggest a password reset. If they did not, someone is guessing that account's password. Go to action C.
3. **Is one address sending many failed log-ins?** In the proxy log, count 401 responses to `/api/auth/login` per address over 15 minutes. Many 401s for many different emails from one address is **credential stuffing**: trying leaked email and password pairs. Learners who share that address are locked out with the attacker. Go to action C.
4. **Are the affected learners on one network, with mostly 200 and 429 responses?** That is a shared bucket, not an attack. Go to action B.
5. **Did a deploy change the rules or the key?** List changes since the last good time to `lib/auth/rate-limit.ts`, `lib/auth/api.ts`, `lib/auth/request.ts`, the `HOIST_TRUST_PROXY` value and the proxy configuration. Go to action D (roll back the release; not shown in this excerpt).
6. **None matched:** escalate to the auth owner.

**Actions (excerpt).**

- **A. Match the trusted hop count.** Set `HOIST_TRUST_PROXY` to the number of proxies that append to `X-Forwarded-For` (1 for a single proxy), or revert the proxy change that added a hop. Never set it higher than the real count: the extra entries are written by the client, who could then pick a bucket. **Verify:** log-ins succeed from two networks, and the proxy log shows distinct addresses. **Roll back:** restore the previous value.
- **B. Shared network.** Tell the school contact to log in groups of about 10, five minutes apart (10 tokens x 30 s = 300 s). Do not edit `AUTH_RATE_LIMITS` during the incident; a rule change is a reviewed code change. **Verify:** the next group logs in. **Roll back:** nothing changed.
- **C. Attack.** Declare a security incident and page security on-call. If the attempts come from a few addresses, block them at the proxy (*placeholder procedure*). **Verify:** 401s from it stop reaching the app. **Roll back:** remove the block.

**Known gaps (excerpt).**

| Gap | Effect during an incident | Issue |
|---|---|---|
| No log line or counter for 429 responses | Scope depends on proxy logs Hoist does not have yet | *placeholder link* |
| No way to clear one bucket; `reset()` clears all of them and only tests call it | The only fast clear is a restart, which also frees an attacker | *placeholder link* |
| Per-address buckets are off unless `HOIST_TRUST_PROXY` is set, and sign-up has no other bucket | Without it, sign-up has no limit; with it, one school shares one log-in bucket (`SECURITY.md`, gaps table) | *placeholder link* |
