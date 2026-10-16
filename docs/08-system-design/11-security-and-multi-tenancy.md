# Security and multi-tenancy at scale

> **Reading time:** 16 minutes
> **Prerequisites:** [Security fundamentals for web engineers](../04-systems/02-web-security-fundamentals.md), [Threat modelling the Hoist sandbox](../04-systems/03-threat-modelling-the-sandbox.md), [Service boundaries and contracts](07-service-boundaries-and-contracts.md)
> **Summary:** Identity and authorisation across services, secrets, abuse at scale, tenant isolation in data, and what it would take to run untrusted code on servers instead of in browsers.

The earlier security chapters looked at one app on one server. This chapter asks what changes as the system grows in three ways, each of which breaks a different assumption.

- **Many services.** Today one process reads the session cookie and knows who you are. After a split, a service that never sees the cookie still has to know.
- **Many tenants.** A **tenant** is a unit whose data must be kept apart from every other unit. In Hoist each learner is a tenant. One forgotten filter in one query leaks one learner's code to another.
- **Server-side execution.** Hoist runs learner code in the learner's own browser. If it ever runs that code on its own machines, the attacker's code runs next to everyone else's.

## Identity across services

### Today: one opaque session

Hoist uses **opaque server-side sessions**. "Opaque" means the token carries no information. It is a random key into a table. `lib/auth/tokens.ts` makes 256 random bits, and the browser keeps them in the `hoist_session` cookie (`SESSION_COOKIE` in `lib/auth/api.ts`), set with `httpOnly`, `sameSite: "lax"` and, in production, `secure`. The `sessions` table in `lib/db/schema.ts` stores the SHA-256 of the token as the row id, the `user_id`, an expiry and a creation time, never the token itself. `lib/auth/accounts.ts` gives a session 30 days and slides it forward when less than half is left.

Each request that needs a learner looks the hash up: `validateSession` in `lib/auth/accounts.ts` for route handlers, and the read-only `lookupSessionUser` in `lib/access/session.ts` for server components. Both join `sessions` to `users`. Logging out deletes the row, and changing the password deletes every row for that user and issues a fresh one. Revocation is instant, because the next lookup finds nothing.

### After a split: two options

Suppose Hoist splits out a code-execution service, as [Service boundaries and contracts](07-service-boundaries-and-contracts.md) suggests it might. The runner needs to know who is calling, to apply quotas. It has two ways to find out.

**Token introspection.** The runner passes the opaque token to the identity service and asks "who is this?" on each request. Only the identity service reads the `sessions` table.

**Signed short-lived tokens.** The identity service issues a token that carries **claims**, such as "user 7f3c…, plan pro, expires 12:05", signed with a private key. Any service with the public key can check the signature locally, with no network call. A JSON Web Token (JWT) is the common format.

| | Introspection | Signed short-lived token |
|---|---|---|
| Cost per request | One call to the identity service | A signature check in memory |
| Identity service down | Every service fails closed | Services keep working until tokens expire |
| Revocation | Immediate: delete the row | Delayed: a token stays valid until it expires |
| Freshness of facts like `plan` | Always current | As old as the token |
| Data exposure | The token reveals nothing | Claims are readable by anyone holding it (signed, not encrypted) |

### The revocation trade-off

The table hides one hard choice. A signed token cannot be taken back. If a learner logs out, changes a stolen password, or cancels Pro, every token already issued keeps working until it expires. You choose how long that window is.

Here is the arithmetic. Say Hoist has 2,000 signed-in learners active at peak, and each makes one API call every 10 seconds. That is 2,000 ÷ 10 = 200 requests per second.

- With introspection, the identity service answers 200 extra lookups per second. Each is a cheap primary-key read, but the identity service is now on every request's critical path.
- With five-minute tokens, each learner refreshes once every 300 seconds: 2,000 ÷ 300 ≈ 7 refreshes per second, about 30 times fewer calls. The price is that a stolen token works for up to five minutes after the password changes.

The usual compromise is to combine them: short-lived signed tokens for ordinary calls, and a fresh check against the identity service for actions where a stale answer is dangerous, such as deleting an account or starting a paid run. A small **deny list** of revoked token ids, pushed to every service, can close the window in an emergency.

### Service-to-service identity

A user token answers "on whose behalf?". It does not answer "which service is calling?". Without that, any process inside the network can call the runner and claim to be the web app.

**Mutual TLS (mTLS)** answers it. In ordinary TLS, only the server shows a certificate; in mutual TLS, both sides do. Each service gets a short-lived certificate from an internal certificate authority, renewed automatically, and each server accepts only the callers it expects. A **service mesh** (a proxy running beside each service) can do this without code changes, at the cost of another moving part.

The runner should check both identities: "this call comes from the web app" (mTLS) and "on behalf of learner 7f3c…" (the user token). Either alone is not enough.

## Authorisation as a policy function

**Authentication** asks who you are. **Authorisation** asks what you may do. Hoist keeps the second question in one small, pure function. `canAccess` in `lib/access/entitlement.ts` takes an item, a user and the billing flag, and returns a boolean:

```ts
// From lib/access/entitlement.ts (comments removed)
export function canAccess(
  item: { access: Access },
  user: { plan: Plan } | null | undefined,
  billing: boolean = isBillingEnabled(),
): boolean {
  if (!billing) return true;
  if (item.access === "free") return true;
  return user?.plan === "pro";
}
```

Because it is pure, with no database, cookies or clock inside, it is easy to test with a table of cases and safe to call in client code to draw a lock icon. The client's answer is only a hint. The answer that counts comes from `checkAccess` in `lib/access/server.ts`, which reads the session on the server, calls `canAccess`, and lets the server component decide whether to render the content at all. The comment in `entitlement.ts` states the rule: the server components "never send a locked item's content to the browser". A learner who edits the client code gets a lock screen with nothing behind it.

This is the shape to keep at scale: **the policy is a pure function, and the enforcement point is on the server, next to the data.**

### Roles or attributes

There are two common ways to write the policy.

| | Role-based (RBAC) | Attribute-based (ABAC) |
|---|---|---|
| Rule looks like | "Pro users may open Pro items" | "Allow if `user.plan` is pro, or the item is free, or billing is off" |
| Inputs | The user's roles | Any facts about the user, the resource and the context |
| Easy to audit | Yes: list who has each role | Harder: you have to read the rules |
| Handles ownership | Poorly: "may edit **their own** code" is not a role | Naturally: compare `resource.userId` with `user.id` |

`canAccess` is already attribute-based: it reads the item's `access`, the user's `plan` and the context's `billing`. Most real systems mix the two, with roles for broad powers such as "support staff" and attributes for ownership and plan.

### Central policy or local checks

With many services, you choose between two designs.

- **Central policy service.** Every service asks "may user U do action A on resource R?". There is one source of truth and one audit log, but every decision costs a network call.
- **Shared library, local checks.** Every service imports the same policy package, like `lib/access/entitlement.ts`, and evaluates it in process. It is fast and survives other outages, but each service must upgrade when the policy changes, and for a while they may disagree.

For a coarse rule like Hoist's, the shared library wins: a few lines that change rarely and need only facts the caller already has. Move to a central service when policies change weekly, differ by customer, or need one audit trail for a regulator.

## Tenant isolation in data

Every Hoist table that holds learner data has a `user_id` column: `completions`, `saved_code`, `review_cards`, `activity_days`, `certificates` and more (`lib/db/schema.ts`). The queries in `lib/progress/server.ts` filter on it; `getCode`, for example, matches `userId`, `scope` and `scopeId`.

Just as important is where the user id comes from. In the route handlers under `app/api/`, it is `auth.session.user.id`, from the session lookup, never from the URL or the body. The request has no place to name someone else.

The one deliberate exception is `GET /api/certificates/[id]`, which is public so anyone with a link can verify a certificate. It looks up an unguessable id and returns only the display name, track title and date. The privacy section comes back to that id.

### Making forgetting impossible

Today, isolation depends on every author remembering the filter. That fails the day someone writes an admin report or a quick fix under pressure. Two techniques move the rule from memory into structure.

**Repository helpers.** Expose data access only through functions that take the user id first, so there is no unscoped function to call by mistake.

*Illustrative sketch, not code from the repository.*

```ts
export function forLearner(db: Db, userId: string) {
  return {
    getCode: (scope: SavedCodeScope, scopeId: string) =>
      getCode(db, userId, scope, scopeId),
    deleteCode: (scope: SavedCodeScope, scopeId: string) =>
      deleteCodeRow(db, userId, scope, scopeId),
  };
}
// Route handlers receive forLearner(db, session.user.id), never `db` itself.
```

A lint rule that forbids importing the raw `db` client in `app/api/` closes the remaining gap.

**Row-level security (RLS).** SQLite has no such feature, but Postgres does, and [From one box to many](02-from-one-box-to-many.md) plans that move. RLS makes the database itself add the filter.

*Illustrative sketch, not code from the repository.*

```sql
ALTER TABLE saved_code ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_code FORCE ROW LEVEL SECURITY;

CREATE POLICY learner_owns_row ON saved_code
  USING (user_id = current_setting('app.user_id')::uuid)
  WITH CHECK (user_id = current_setting('app.user_id')::uuid);

-- At the start of each request's transaction:
-- SET LOCAL app.user_id = '7f3c...';
```

Now a query that forgets `WHERE user_id = …` returns only the current learner's rows instead of everyone's. Three details matter. The app must connect as a role that is not the table owner and cannot bypass RLS. `SET LOCAL` must run inside the request's transaction, so a pooled connection never carries the last learner's id into the next request. And jobs that legitimately work across tenants, such as a nightly export, need their own role with their own audit trail.

### Tests that try to break in

Write tests that act like the attacker. Sign up learner A and learner B. As A, save code, sync progress and earn a certificate. Then, as B, call every read and write route with A's scope ids, and assert that B sees nothing of A's and changes nothing of A's. `tests/unit/security-auth.test.ts` already runs a matrix over every route for the Origin check and for 401 when logged out. A cross-tenant matrix belongs next to it, and every new route should be added to all three.

## Secrets and configuration

A **secret** is a value that grants power to whoever reads it: a database password, a payment provider's API key, a token signing key. A **flag** is a value that changes behaviour but grants nothing by itself. The difference decides where each one lives.

| | Secret | Flag or setting |
|---|---|---|
| Hoist example today | None yet; a billing provider key would be the first | `BILLING_ENABLED`, `HOIST_PUBLIC_URL`, `HOIST_DB_PATH` |
| Where it lives | A secret manager, injected at run time | Environment or config file, in version control if harmless |
| Who can read it | Only the process that needs it | Anyone on the team |
| Change process | Rotate on a schedule and on any suspected leak | Deploy or toggle |
| If logged by mistake | An incident: rotate now | Usually harmless |

Hoist has almost no secrets, by design. Session and reset tokens are stored as hashes, so the database holds nothing an attacker could replay. A real billing provider (`lib/billing/provider.ts` names Stripe as the example) would bring the first ones: an API key and a webhook signing secret.

**Rotation** means replacing a secret without downtime, using an overlap: add the new key, accept both, switch every writer to the new one, wait until nothing uses the old one, then remove it. For signing keys, put a key id in each token so services know which public key to check against. Practise rotation before you need it; the first one usually finds a hard-coded key.

### Configuration can be a hole too

Some of Hoist's most dangerous values are not secrets at all. `HOIST_DEV_HARNESS=1` turns on the `/dev/*` pages and `GET /api/dev/outbox`, which returns the last email sent to an address, including password-reset links. `NEXT_PUBLIC_HOIST_DEV_HARNESS=1` installs an editor test hook in the browser bundle. `DECISIONS.md` ("Full end-to-end run") records that the end-to-end suite needs both for a production build, and that "Neither variable may be set for a public build."

A `NEXT_PUBLIC_` variable is inlined into the JavaScript at build time, so unsetting it on the server later changes nothing. And a flag copied from a test pipeline into a deploy script looks harmless in review. Hoist already has one good defence: the billing override cookie is honoured only when `NODE_ENV` is `development` or `test` (`lib/access/flags.ts`), so not even `HOIST_DEV_HARNESS=1` turns it on in a production build. For the harness flags, the next step is a startup check that refuses to boot when `HOIST_PUBLIC_URL` names a public host and either flag is set. A server that will not start is a smaller problem than one that hands out reset links.

## Abuse at scale

Abuse is not breaking in. It is using the system's normal features at a volume, or for a purpose, you did not plan for. Rate-limit mechanics and keys are in [Service boundaries and contracts](07-service-boundaries-and-contracts.md); this section is about the attacks.

### Credential stuffing

**Credential stuffing** is replaying email and password pairs leaked from other sites, betting that people reuse passwords. Hoist's log-in bucket allows 10 attempts, then one every 30 seconds, per IP address (`AUTH_RATE_LIMITS` in `lib/auth/rate-limit.ts`). Work out what that allows an attacker who rents 1,000 IP addresses:

| Step | Arithmetic | Result |
|---|---|---|
| Attempts per IP per day | 86,400 s ÷ 30 s | 2,880 |
| Attempts per day, 1,000 IPs | 2,880 × 1,000 | 2.88 million |
| Accounts taken, if 1 pair in 1,000 is reused (assumption) | 2,880,000 ÷ 1,000 | about 2,900 a day |
| Server CPU for argon2id at about 50 ms per check | 2,880,000 ÷ 86,400 × 0.05 s | about 1.7 cores busy all day |

The per-IP limit slows one machine, not a distributed attacker, and the hashing cost makes the attack a resource problem too. The defences stack: a per-account bucket, as `SECURITY.md` already recommends; checking new passwords against breached-password lists; a second factor; and an alert on the overall failure rate, which jumps during an attack even when each IP looks quiet.

### Sign-up spam and enumeration

Sign-up spam creates accounts to abuse whatever an account unlocks: storage, free quotas, or a place to host links. The sign-up bucket (5, then one every two minutes, per IP) limits a single machine. A verified email before anything costly is unlocked raises the price of each account.

**Enumeration** is learning whether a fact is true by watching how the system answers. Hoist's password reset answers the same way for known and unknown emails, and log-in checks a dummy hash for unknown emails so the timing matches. Sign-up does reveal it: `app/api/auth/signup/route.ts` returns 409 with code `email_taken`, which `SECURITY.md` accepts for usability. That is fair at small scale. At large scale, a list of which emails have accounts is worth something to a phisher. The common fix is for sign-up to always say "check your email", then send either a welcome or "you already have an account".

### Trusting the client's address

`clientIp` in `lib/auth/request.ts` takes the first `X-Forwarded-For` entry. That header is text the client can send. It is only trustworthy behind a proxy you control that **overwrites** it; if the proxy appends, the first entry is still the attacker's choice, and with no proxy an attacker gets a fresh bucket per request. `SECURITY.md` recommends reading the header only when a `HOIST_TRUST_PROXY` flag says a proxy sets it.

### Resource abuse

The account routes are limited, but sync and code saves are not. `PUT /api/code/[scope]/[id]` accepts bodies up to 4 MiB, and the scope id is any string up to 300 characters (`lib/progress/limits.ts`), so one account can create many rows. Estimate the worst case for one script on one account, sending one upload per second:

- Per day: 4 MiB × 86,400 ≈ 337 GiB.
- Time to fill a 100 GiB disk: 102,400 MiB ÷ 4 MiB per second = 25,600 s, about seven hours.

The fix is a per-learner storage quota checked on write, plus a write rate limit. For every endpoint, ask "what does it cost if one account calls this as fast as it can?"

## Isolating a code-execution service

Today, learner code never runs on Hoist's machines. The README's "Runner" paragraph describes the boundary: an opaque-origin `srcdoc` iframe with `sandbox="allow-scripts allow-forms"`, never `allow-same-origin`, whose first element is a Content-Security-Policy that includes `default-src 'none'` and `connect-src 'none'` (`lib/runner/srcdoc.ts`). Console mode runs in a Web Worker that the frame creates, so it inherits the opaque origin. The host owns a 5-second timeout (`DEFAULT_TIMEOUT_MS` in `lib/runner/constants.ts`). Hostile code runs on its author's own CPU, inside a browser built to contain hostile pages.

Running code on servers, for example to teach Python, changes the threat model in three ways.

1. **The asset is now yours.** A sandbox escape reaches your network, your cloud credentials and other learners' runs, not one browser tab.
2. **The cost is now yours.** Every CPU-second an attacker burns is on your bill.
3. **There is no browser sandbox.** You must build the walls yourself.

### Choosing the wall

| Option | What isolates the code | Start-up | Strength of the boundary | Notes |
|---|---|---|---|---|
| Containers | Linux namespaces and cgroups (kernel features that limit what a process can see and use) on a shared kernel | Fast | Weakest: one kernel bug can let code escape | Needs a seccomp filter (an allow-list of system calls) and a non-root user at minimum |
| User-space kernel (gVisor) | A kernel written in Go handles system calls before they reach the host kernel | Fast | Stronger: much less of the host kernel is reachable | Some system calls are slower or missing |
| MicroVM (Firecracker) | A minimal virtual machine with its own guest kernel | About 125 milliseconds to boot, by the project's own figure | Strong: hardware virtualisation | Needs hosts that allow virtualisation; more operational work |
| WebAssembly runtime | The runtime's memory limits and capability model | Very fast | Strong for what it supports | Only languages compiled to WebAssembly; no file or network access unless granted |

For short programs written by strangers, a microVM or gVisor is the sensible floor. Plain containers are not enough for code you know will sometimes be hostile.

### Controls that apply whatever you choose

- **No network egress.** The run gets no network interface, or one whose firewall drops everything. This mirrors `connect-src 'none'` and keeps the run away from internal APIs and the **cloud metadata service**, the local HTTP endpoint that hands a cloud machine its credentials.
- **Quotas on CPU, memory and time**, such as one CPU, 256 MiB and 5 seconds, enforced by the host, not by code inside the sandbox. This is the server-side kill switch.
- **A read-only file system**, with a small scratch area thrown away after the run.
- **A fresh environment per run**, so one run cannot leave files or processes behind for the next learner.
- **Noisy neighbours.** A **noisy neighbour** is one tenant slowing others on shared hardware. Give each run a fixed CPU share and cap its disk input and output, so one learner's busy loop does not make another's run time out.
- **Defence in depth.** Put the sandbox hosts in their own network segment, with no cloud credentials, no route to the database, and a separate cloud account from the web app, so one broken layer does not give an attacker everything.

Quotas are only as strong as the unit they count. Suppose each free account may run one program at a time, on one core. An attacker with 200 spam accounts can keep 200 cores busy all day: 200 × 86,400 = 17.28 million core-seconds a day. That is why sign-up spam and the runner belong in the same design review. [Four worked case studies](12-case-studies.md) designs this service end to end.

## Privacy and data minimisation at scale

**Data minimisation** means collecting and keeping only what a feature needs. At scale it is a security control: data you do not hold cannot leak, and does not need deleting when a learner asks.

Hoist already does a lot here. Shared playground links keep the code in the URL fragment, which the browser never sends to the server, so Hoist does not store other people's shared code. Guests keep progress only in their own browser. Deleting an account cascades through every child table (`deleteUser` in `lib/auth/accounts.ts`). The public certificate endpoint returns a display name, a track and a date, but not the email.

The certificate id shows how to reason about minimisation with numbers. It is 10 base32 characters, which is 50 random bits (`lib/progress/certificates.ts`), and the public endpoint has no rate limit. Suppose 100,000 certificates exist and an attacker makes 1,000 guesses per second:

- Chance that one guess hits: 100,000 ÷ 2^50 ≈ 100,000 ÷ (1.13 × 10^15) ≈ 8.9 × 10^-11.
- Expected hits per second: 1,000 × 8.9 × 10^-11 ≈ 8.9 × 10^-8.
- Expected time to the first hit: 1 ÷ (8.9 × 10^-8) ≈ 11.3 million seconds, about 130 days.

So a determined guesser would find a few certificates a year. That is acceptable only because a certificate holds nothing the learner did not choose to make public. If it ever showed an email, it would need a longer id and a rate limit. The protection an identifier needs depends on what it unlocks.

Three habits keep minimisation working as the system grows.

- **Logs.** Never log tokens, passwords, email contents or learner code. Logs are copied to more places, and kept longer, than any database.
- **Retention.** Give every table a deletion date. `createSession` already prunes the learner's expired sessions, and `lib/progress/server.ts` drops code-deletion markers older than `CODE_DELETION_TTL_MS`; do the same for used and expired reset tokens.
- **Copies.** Every replica, backup, analytics export and support tool holds tenant data. Count them, and make deletion reach all of them.

## What I would choose for Hoist

Keep opaque sessions while Hoist is one deployable; they give instant revocation at no extra cost. If a runner service is split out, call it over mTLS with a five-minute signed learner token, and re-check the session for anything destructive. Keep `canAccess` as a shared pure library. Add the cross-tenant test matrix now, and turn on row-level security as part of the move to Postgres. Before a public launch, add the per-account log-in bucket, the trusted-proxy flag, storage quotas and a startup check for the harness flags. And keep running learner code in the browser for as long as JavaScript is the only language taught: it is the cheapest and strongest sandbox Hoist will ever have.

## Key takeaways

- Opaque sessions give instant revocation at the cost of a lookup per request; signed short-lived tokens remove the lookup but stay valid until they expire, so choose the lifetime on purpose.
- Keep authorisation as a pure policy function, like `canAccess`, and enforce it on the server next to the data; client-side checks are only hints.
- Take the tenant id from the session, never the request, and make forgetting the filter impossible with scoped repository helpers and row-level security, proven by tests that try to read another learner's rows.
- Some configuration is as dangerous as a secret; flags like `HOIST_DEV_HARNESS` need guards that refuse to start, not just a warning in the README.
- Running untrusted code on servers moves the asset and the cost to you; use a strong boundary such as a microVM or gVisor, with no egress, hard quotas, a fresh environment per run, and quotas tied to accounts that are costly to create.

## Try it

Imagine Hoist adds a server-side runner for Python. In under an hour, list the five most valuable things an attacker could do with it, ranked by harm. For each, write the asset at risk, the control that stops it, and a test that attempts the attack and asserts it fails. Start from these candidates: stealing credentials from the cloud metadata service; attacking internal services or third parties; mining cryptocurrency; reading another learner's run; and escaping onto the host. Mark each control as the real boundary or only a helpful layer, as [Threat modelling the Hoist sandbox](../04-systems/03-threat-modelling-the-sandbox.md) does for the loop guard and the kill switch. [Exercise 10: Threat-model the sandbox](../07-practice/10-threat-model-the-sandbox.md) gives a format you can reuse.

## Senior signals

- They ask "how long does a revoked credential keep working?" for every token design, and write the answer into the design document as a number.
- They insist that tenant isolation is enforced by structure (scoped helpers, row-level security) and proven by a test per route, not by reviewers remembering a `WHERE` clause.
- For every new endpoint, they estimate the worst case of one account using it as fast as possible, and they treat the cost of creating an account as part of every quota.

---

Next: [Four worked case studies](12-case-studies.md)
