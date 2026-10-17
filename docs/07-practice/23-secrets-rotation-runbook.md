# Exercise 23: Write and rehearse a secrets rotation runbook

> **Level:** 3 Advanced
> **Time:** 4 to 6 hours
> **Draws on:** [Security and multi-tenancy at scale](../08-system-design/11-security-and-multi-tenancy.md), [Operating what you ship](../05-delivery/08-operating-what-you-ship.md), [Security fundamentals for web engineers](../04-systems/02-web-security-fundamentals.md), [Incident response and postmortems](../05-delivery/05-incident-response-and-postmortems.md), [Secrets, keys and configuration](../04-systems/10-secrets-keys-and-configuration.md)
> **Summary:** Inventory Hoist's secrets today and after billing, mail, Postgres and an AI tutor arrive, write rotation runbooks with an overlap window, and rehearse one rotation and one emergency revocation.

## Goal

Produce an inventory of Hoist's secrets, today and planned; rotation runbooks someone else can follow at night, including an emergency path; and evidence from two rehearsals: a webhook secret rotated under steady traffic with zero failed requests, and a mass session revocation on a local copy of Hoist.

The argument: a secret you cannot rotate within an hour, without downtime, is a liability. Rotation is designed in, by letting two keys be valid at once. It is not improvised during a leak.

## Background

A **secret** is a value that grants power to whoever reads it. **Rotation** replaces it; **revocation** makes the old one stop working. A secret's **blast radius** is everything an attacker can do with it before revocation. [Security and multi-tenancy at scale](../08-system-design/11-security-and-multi-tenancy.md#secrets-and-configuration) separates secrets from flags, and [Secrets, keys and configuration](../04-systems/10-secrets-keys-and-configuration.md#the-secret-lifecycle) covers the lifecycle and the overlap window. Read both first; this exercise does not repeat them.

### Hoist's honest position today

Hoist has almost no long-lived secrets, by design:

- **Session and reset tokens** are 256 random bits (`TOKEN_BYTES = 32` in `lib/auth/tokens.ts`). The learner holds the token; the database stores only its SHA-256 digest (`sessions.id` and `password_resets.token_hash` in `lib/db/schema.ts`). A stolen database gives an attacker nothing to replay, and there is no signing key to rotate.
- **Passwords** are argon2id hashes (`lib/auth/password.ts`), with no extra server-side key mixed in, so again there is no key.

The environment variables in use are configuration, not secrets: knowing their values grants nothing. Some still matter for **integrity**, meaning that a wrong value opens a hole even though nobody had to read anything:

| Variable | Read in | Why it is not a secret | What can still go wrong |
|---|---|---|---|
| `HOIST_DB_PATH` | `lib/db/client.ts` | A file path | The file it names holds email addresses and password hashes. Protect the file and its backups, not the path. |
| `HOIST_PUBLIC_URL` | `lib/auth/request.ts`, `app/certificates/[id]/page.tsx` | The site's public address | Unset or malformed, reset links follow the request's `Host` header (`DECISIONS.md`, "Password reset and mail"). |
| `HOIST_DEV_HARNESS` | `lib/mail/index.ts`, `app/api/dev/outbox/route.ts`, `app/dev/*`, `lib/auth/request.ts` | An on/off switch | Set to `1` in production, `GET /api/dev/outbox?to=` returns the last reset email sent to any address you name, and per-IP rate limits believe a client-supplied `X-Forwarded-For`. |
| `BILLING_ENABLED` | `lib/access/flags.ts` | An on/off switch | Only the exact string `true` turns billing on. A wrong value opens or closes the paywall; it leaks nothing. |
| `HOIST_MAILER` | `lib/mail/index.ts` | Picks the mail transport | Set to `console` in production, every reset link is printed to the server log: the leak `NullMailer` exists to prevent. |
| `HOIST_TRUST_PROXY` | `lib/auth/request.ts` | The number of proxies in front of the app | Too high, or set with no proxy in front, and a client picks its own address, so per-IP rate limits stop holding. Unset, there are no per-IP buckets; the per-email and per-account ones still apply. |
| `HOIST_VALIDATE_CONCURRENCY` | `lib/content/playwright-host.ts` | Tuning for the content validator | Nothing beyond a slow or overloaded validation run. |

One real secret exists today, and Hoist did not choose it: the key Next generates at each build to encrypt values captured by Server Actions. [Secrets, keys and configuration](../04-systems/10-secrets-keys-and-configuration.md#designing-to-need-few-secrets) explains where it lives and when it becomes a managed secret.

### The secrets that are coming

Each planned feature brings at least one:

| Feature | Extension point | Secret it brings | Which side of the key Hoist is on |
|---|---|---|---|
| Mail | `Mailer` in `lib/mail/index.ts` | A mail provider API key | Hoist presents it |
| Payments | The header comment of `lib/billing/provider.ts` | A payment provider API key, and a webhook signing secret | Presents the first, verifies the second |
| Many servers | [From one box to many](../08-system-design/02-from-one-box-to-many.md#from-sqlite-to-postgres) | Postgres credentials | Presents them |
| AI tutor | `AssistantProvider` in `lib/workspace/assistant.ts` | A hosted model API key | Presents it |

The AI tutor has a trap. `AssistantProvider` is called from `components/workspace/HintPanel.tsx`, a client component (it starts with `"use client"`). A provider that called a hosted model from there would ship the key to every learner's browser. The key must stay on the server, behind a Hoist route.

Use obvious placeholders such as `EXAMPLE-OLD-NOT-A-SECRET`. Never paste a real key into your write-up, even a test-mode one.

## Constraints

- No secret in a log line, a URL or a commit. Log a key's id, never its value. Hoist already does this: `NullMailer` logs that a message was dropped but not the reset link, because "a reset link in production logs would let anyone who can read the logs take over the account" (the header comment of `lib/mail/index.ts`).
- Every runbook step is a command or a check with an expected result. "Make sure nothing uses the old key" is advice; a query whose answer must be zero is a check.
- Every step has a written rollback. A step that cannot be undone says so and names who approves it.
- Write runbooks from the [runbook template](../templates/runbook.md). Whatever its headings, each runbook must contain the five parts in [Operating what you ship](../05-delivery/08-operating-what-you-ship.md#runbooks): symptom, impact, checks, actions and escalation.
- A planned rotation finishes in under one hour with zero failed requests.
- The rehearsals run in a scratch project and on a local copy of Hoist with its own database file. Never against a shared or production system.

## Steps

1. **Build the inventory.** One row per secret, today and planned. Columns: secret; where it lives; who can read it; blast radius if leaked; how a leak would be detected; rotation frequency. Include the Server Actions key, session and reset tokens as a group (learners hold them, but a mass leak is yours to handle), the database file and its backups, every planned secret, and whatever credential lets someone deploy or read the **secret manager** (a service that stores secrets encrypted, controls who reads each one and logs every read). One row, to show the level of detail:

   | Secret | Where it lives | Who can read it | Blast radius | Detection | Rotation |
   |---|---|---|---|---|---|
   | Payment webhook signing secret | Secret manager; injected into the server environment at start | The app process; two named operators | Anyone holding it can forge "payment succeeded" and make the webhook call `setPlan(db, email, "pro")` for any account | Pro grants with no matching payment in the provider's records, found by a daily reconciliation ([Exercise 31](31-design-a-billing-ledger.md)) | Every 90 days, and at once on any suspicion |

   "Who can read it" lists people and systems, including CI and error-tracking tools that capture the environment.

2. **Design the overlap for the two hard cases.** Verifiers accept old and new, signers switch to new, then the old one is revoked.

   **Webhook signature.** The provider signs; Hoist verifies with any secret in its list. Store an id with each secret so logs and metrics can name the match. Commands are placeholders for your real secret manager and provider.

   | # | Command or check | Expected result | Rollback |
   |---|---|---|---|
   | 1 | Create secret `k2` at the provider; leave it signing with `k1` | Provider lists two secrets, `k1` active | Delete `k2` |
   | 2 | `<secret-manager> set BILLING_WEBHOOK_SECRETS` to `k2,k1`, then restart | Startup log shows `webhook keys: k2,k1` (ids only); rejected count stays 0 | Restore the previous version; restart |
   | 3 | Switch the provider to sign with `k2` | Matches for `k2` rise, `k1` falls to 0; rejected stays 0 | Switch the provider back; Hoist still accepts both |
   | 4 | Wait one full provider retry period | No `k1` match in that period | Nothing to undo |
   | 5 | Set the list to `k2` only; restart | A test message signed with `k1` gets 401 | Restore `k2,k1` |
   | 6 | Delete `k1` at the provider | Provider lists one secret | None: irreversible, so it comes last |

   Step 4 depends on a fact you must look up: does the provider re-sign retried messages with the current secret, or resend the original signature? If the latter, the window covers the whole retry period.

   **Database credentials.** A Postgres role has one password, so overlap needs two login roles in one group role that holds the privileges. A separate migration role owns the tables. In psql, `\password` prompts for the password, so it never reaches shell history.

   | # | Command or check | Expected result | Rollback |
   |---|---|---|---|
   | 1 | `ALTER ROLE hoist_app_b LOGIN;` then `\password hoist_app_b` | Connecting as `hoist_app_b` runs `SELECT 1` | `ALTER ROLE hoist_app_b NOLOGIN;` |
   | 2 | Store the `hoist_app_b` connection string; restart instances one by one | `SELECT usename, count(*) FROM pg_stat_activity WHERE datname = 'hoist' GROUP BY usename;` shows `hoist_app_a` falling to 0 | Restore the previous secret version; restart |
   | 3 | `ALTER ROLE hoist_app_a NOLOGIN;` then end its remaining connections with `pg_terminate_backend` | A connection attempt as `hoist_app_a` is refused | `ALTER ROLE hoist_app_a LOGIN;` |

   Next time, the roles swap. `NOLOGIN` does not close open connections, which is why step 3 ends them.

   For the keys Hoist presents (mail, payment API, model API), many providers let an account hold two active keys. Write those runbooks too, and say what you will do for a provider that allows only one.

3. **Write the emergency path.** At 02:00 an error report shows the webhook signing secret in a captured environment dump. Write the runbook a tired on-call engineer follows. It must answer:

   - **Who decides.** The on-call engineer may revoke without asking anyone; the runbook says so in advance. They act as incident commander until someone else takes over ([Incident response and postmortems](../05-delivery/05-incident-response-and-postmortems.md)).
   - **Order of operations.** Revoke first, then investigate, as [Secrets, keys and configuration](../04-systems/10-secrets-keys-and-configuration.md#when-a-secret-leaks-rotate-first) argues. Decide whether to skip the overlap. For the webhook secret you usually can: if your provider retries failed deliveries (check its documentation), messages Hoist briefly rejects arrive again later, so the cost is a delay in Pro access, not a loss. Write down which secrets allow this shortcut and which do not.
   - **Proof the old secret is dead.** A negative check per secret: a message signed with the old secret gets 401; a connection as the old role is refused; a request with the old API key gets the provider's authentication error.
   - **What it was used for.** Which logs cover the exposure window, and where you look for forged grants.

   For sessions, the equivalent of rotation is mass revocation. One learner: `deleteUserSessions(db, userId)` in `lib/auth/accounts.ts`, which the password-change and reset-confirm routes already call. Everyone: delete every row of `sessions`, and every unused row of `password_resets`. One statement each, no deploy, and no undo.

   Write down what it costs learners. Each signed-in browser gets a 401 on its next sync, which pauses sending while changes keep queueing (`lib/progress/sync.ts`). At the next page load the device copy is cleared and the unsent queue is parked for that account's next log-in on that device; logging in to a different account drops it. Then estimate the log-in burst for a classroom of 30 learners behind one address, all logging in again at once. The `login` rule in `lib/auth/rate-limit.ts` allows a burst of 10, then one every 30 seconds per IP. Per-IP buckets exist only when `HOIST_TRUST_PROXY` declares the proxy in front (`trustedProxyHops` in `lib/auth/request.ts`), so assume a production deployment that sets it. The other 20 wait for refills: 20 × 30 s = 600 s, so the last learner waits about 10 minutes (an estimate; it ignores retries that arrive too early). Put the number in the runbook's impact section, with the mitigation you would choose.

4. **Rehearse the rotation in a scratch app.** Build a tiny webhook receiver that verifies an HMAC-SHA256 signature against a list of accepted secrets, and a sender that signs a steady stream of messages, say 50 a second, with whichever secret its own config file names. Both reload their files while running, so no step needs a restart.

   *Illustrative sketch, not code from the repository.* `tally` stands for a function that adds one to a per-second count written to a CSV file.

   ```ts
   import { createHmac, timingSafeEqual } from "node:crypto";
   import { readFileSync, watchFile } from "node:fs";
   import { createServer } from "node:http";

   type Key = { id: string; secret: string };
   const load = (): Key[] => JSON.parse(readFileSync("verify-keys.json", "utf8"));
   let keys = load();
   watchFile("verify-keys.json", { interval: 200 }, () => {
     try {
       keys = load();
       console.log(`verify keys: ${keys.map((k) => k.id).join(",")}`); // ids only
     } catch {
       console.log("verify keys: reload failed, keeping the previous list"); // half-written file
     }
   });

   function matchingKeyId(body: string, signatureHex: string): string | null {
     const given = Buffer.from(signatureHex, "hex");
     for (const key of keys) {
       const expected = createHmac("sha256", key.secret).update(body).digest();
       if (given.length === expected.length && timingSafeEqual(given, expected)) return key.id;
     }
     return null;
   }

   createServer((req, res) => {
     let body = "";
     req.on("data", (chunk) => (body += chunk));
     req.on("end", () => {
       const id = matchingKeyId(body, String(req.headers["x-signature"] ?? ""));
       tally(id ?? "rejected");
       res.writeHead(id ? 204 : 401).end();
     });
   }).listen(4100);
   ```

   Run the webhook runbook from step 2 against it under at least ten minutes of traffic. Record total messages, rejected messages (target 0), the time each step took, how long both secrets were accepted, and a per-second chart of matches by key id showing the crossover. Then run it once in the wrong order, switching the sender before the receiver accepts `k2`, and record the failures: a measurement that has never shown a failure has not proved it can see one. Finally, search every log file from the run for each secret's value and record zero matches.

   Then rehearse the emergency revocation on a local copy of Hoist. Point `HOIST_DB_PATH` at a scratch database file, sign in from two browsers, make a change offline in one, and delete every row of `sessions` with the `sqlite3` tool or a short better-sqlite3 script. Record what each browser shows and whether the queued change reached the account after logging in again.

5. **Set a schedule and an owner per secret.** Add columns: rotation schedule, owner, backup owner, date last rehearsed. Justify each schedule from blast radius and rotation cost; a one-command rotation can run more often than one that needs a provider dashboard. An owner is a role or a named person, never "the team".

## Acceptance criteria

- [ ] The inventory covers today's secrets, the integrity-sensitive configuration, and every planned secret, with all six columns filled.
- [ ] Overlap runbooks exist for the webhook secret and the database credentials, and every step has a command or check, an expected result and a rollback.
- [ ] The emergency runbook names who decides, the order of operations and a negative check for each secret.
- [ ] The session revocation cost is written down, including the log-in burst estimate with its arithmetic.
- [ ] The rotation rehearsal ran under steady traffic with zero rejected messages, and the wrong-order run showed failures.
- [ ] A search of the rehearsal logs found no secret value.
- [ ] The emergency revocation was rehearsed on a local copy of Hoist, with results recorded.
- [ ] Every secret has a schedule, an owner and a backup owner.
- [ ] Someone who did not write the runbooks followed one in the rehearsal without asking you a question, or you revised it until they could.

## Stretch goals

- Add a timestamp to the signed payload and reject messages older than five minutes, so a captured message cannot be replayed. Does this change the length of your overlap window?
- Rehearse the database rotation against a local Postgres server under steady query load.
- Add a startup check that refuses to boot when `HOIST_DEV_HARNESS` is set and `HOIST_PUBLIC_URL` names a public host. [Secrets, keys and configuration](../04-systems/10-secrets-keys-and-configuration.md#a-startup-guard) sketches one.

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Inventory completeness | Planned secrets only, or columns left empty | Every secret listed with all columns | Also covers configuration that can open a hole, the deploy and secret-manager credentials, and error tools that capture the environment |
| Overlap design | Swap the value and restart | Old and new accepted together, then old revoked | Window length justified by provider retries or connection lifetimes, with key ids, and a plan for a provider allowing one key |
| Emergency path | "Rotate the key" | Revoke-first order with a decision owner | Negative checks per secret, the overlap shortcut decided per secret, and session revocation costed for learners with numbers |
| Rehearsal evidence | Not rehearsed | Zero failures reported | Per-second crossover chart, a wrong-order run that failed, a log search for secret values, and timings per step |
| Usability at night | Only the author can follow it | Commands and checks in order | Followed by someone else without questions, with rollbacks and the irreversible step marked |

## Reflection questions

1. Which secret in your inventory has the largest blast radius, and why is it not the one people expect?
2. Your rehearsal had zero failed messages. What did the length of the overlap window depend on, and what would make it unsafe against a real provider?
3. In the emergency path, which step took you longest to decide rather than to do? What would let the on-call engineer decide it in advance?
4. Hoist avoided a session signing key by storing digests of random tokens. Which planned secret could a design change remove in the same way, and what would that change cost?

Back to the [practice set](README.md) and the [Hoist engineering handbook](../README.md).
