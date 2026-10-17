# API gateways and the edge

> **Reading time:** 17 minutes
> **Prerequisites:** [From one box to many](02-from-one-box-to-many.md), [Caching layers and invalidation](04-caching-and-invalidation.md), [Service boundaries and contracts](07-service-boundaries-and-contracts.md), [Security fundamentals for web engineers](../04-systems/02-web-security-fundamentals.md)
> **Summary:** What the layers in front of your code can see and decide (CDN compute, API gateways, edge auth, routing and edge rate limits), and how little of Hoist's logic belongs there.

A request from a learner's browser passes through several machines before it reaches your code. Each of them can make a decision about it: answer it, reject it, redirect it, change it, or pass it on. Decisions made early are cheap. They happen close to the learner, and they use none of your server's time. But each layer knows less than the one behind it, and a decision made without enough information is a guess.

This chapter argues one rule: **put each decision at the outermost layer that has the information to make it correctly.** "Outermost" means closest to the learner. "Correctly" is the hard part. An outer layer that rejects a request your code would have accepted has created a bug that none of your app's tests will ever see.

Two terms first. The **edge** is the set of machines a provider runs close to users, usually the locations of a content delivery network (CDN). The **origin** is your own server: for Hoist, the one Next.js process described in [From one box to many](02-from-one-box-to-many.md).

That chapter covered the CDN for prerendered pages and content-hashed assets, layer 4 versus layer 7 balancing, health checks and draining. [Caching layers and invalidation](04-caching-and-invalidation.md) covered CDN caching and purging. [Service boundaries and contracts](07-service-boundaries-and-contracts.md) covered rate limits as part of an API contract, and [Exercise 15](../07-practice/15-design-a-rate-limiter.md) designs a rate limiter. This chapter does not repeat them. It asks a different question: which decisions belong at which layer?

## The layers in front of your code

A CDN location is called a **point of presence** (POP): a building in a city with the provider's servers in it. Most CDNs use **anycast**: every POP announces the same IP address, and the internet's routing sends each learner to a nearby one. A **web application firewall** (WAF) is a set of rules that blocks requests matching known attack patterns. A **bot filter** tries to tell scripts from people. An **API gateway** is a reverse proxy that sits in front of your API and applies the same policies to every call; the next section covers it.

Here is what each layer can see and decide. "TLS" is the encryption between the browser and the server. A layer that does not end TLS sees only addresses and the hostname, which the browser sends unencrypted at the start of the TLS handshake.

| Layer | Ends TLS? | Headers and cookies | Body | User identity | Your database | Decides well |
|---|---|---|---|---|---|---|
| DNS | No | No; only the hostname and the address of the learner's DNS resolver | No | No | No | Which addresses, and so which region or provider, a hostname points to |
| Anycast CDN POP | Yes | Yes, plus the real address of the connection | Only if it buffers it | Only if the token proves itself | No | Serving cached responses, redirects, blocking by path or address |
| Edge function | Yes (runs in the POP) | Yes | Yes, with size limits | Only if the token proves itself | No; it is far away | Small per-request decisions: rewrite, redirect, assign, reject |
| WAF and bot filter | Yes | Yes, plus signals from many sites: address reputation, request patterns, a fingerprint of the client's TLS handshake | Partly, for pattern rules | No | No | Blocking known attack shapes and obvious automation |
| API gateway | Yes | Yes | Yes | Yes, if given a key or an identity service | Rarely | Routing to services, authentication, quotas, schema checks, telemetry |
| L7 load balancer | Usually | Yes | Not usually | No | No | Which healthy instance gets the request |
| The app | Yes | Yes | Yes | Yes | Yes | Everything |

Read the table by its last two columns. Only the app sits next to the database, so only the app can answer questions about state: is this session still live, does this learner own this certificate, is this sync batch newer than what is stored? Every outer layer works on facts carried by the request itself: its path, its headers, its size, the address it came from.

Hoist today has none of these layers in its repository. There is no CDN configuration, no gateway and no `proxy.ts` file. The README's security notes say that before a public launch the app must sit behind a proxy that overwrites `X-Forwarded-For`. So these are choices still to make, which is the best time to make them.

### Four requests, four answers

Take four real requests and ask where each should be decided.

| Request | Outermost layer that can decide it | Evidence | Why not further out or further in |
|---|---|---|---|
| `GET /_next/static/chunks/<hash>.js` | CDN POP, from cache | The path | The file name changes when its content changes, so the POP never needs to ask |
| `POST /api/auth/login` with no `Origin` header | CDN POP or edge rule, as a rejection | A missing header | `guardMutation` in `lib/auth/api.ts` would answer 403 anyway; the edge only saves the trip |
| `GET /api/progress` with no `hoist_session` cookie | CDN POP or edge rule, as a rejection | A missing cookie | `requireSession` must fail without a cookie, so the answer is always 401 |
| `POST /api/progress/sync` with a cookie | The app | None that the edge has | Only the `sessions` table knows whether the cookie is live, and only `applySync` in `lib/progress/server.ts` knows how to merge |

The second and third rows are "could", not "should". The section on authentication below explains what it takes to do them safely.

## What an API gateway does

An API gateway does six jobs. Each is a policy that applies to many routes, which is why people want it in one place.

| Job | What it means | Hoist's version today |
|---|---|---|
| Routing | Map a path, and sometimes a version, to the service that handles it | Next.js file routing under `app/api/` |
| Authentication | Establish who is calling | `requireSession` and `currentSession` in `lib/auth/api.ts`, which call `validateSession` in `lib/auth/accounts.ts` |
| Request validation | Refuse malformed or oversized requests before the handler runs | `readBody` in `lib/auth/api.ts`: a size cap (16 KiB by default, 4 MiB for saved code, 8 MiB for sync), then a Zod schema |
| Quotas | Limit how much each caller may do | `guardMutation` with `AUTH_RATE_LIMITS` in `lib/auth/rate-limit.ts` |
| Transformation | Rewrite requests or responses, for example between API versions or protocols | None |
| Telemetry | Record each call: route, status, duration, caller | None beyond the server's own logs |

Notice the third column. Hoist already has a gateway. It is a handful of functions in `lib/auth/api.ts` that every route handler calls in its first few lines. This **in-process gateway** has real advantages: no extra network hop, one deploy, and the same TypeScript types on both sides of the check. When `SyncRequestSchema` in `lib/progress/sync-schema.ts` changes, the check changes with it in the same commit.

A separate gateway product is worth adding when one of three things is true. There are several services deployed separately, and each would otherwise rebuild authentication and quotas. There are outside developers calling your API with their own keys, and you need per-key quotas, key rotation and usage reports. Or several teams own different services and need one place to see all traffic. None is true for Hoist, which [Service boundaries and contracts](07-service-boundaries-and-contracts.md) argues should stay a modular monolith.

### The trap: a second monolith

A gateway is easy to change. Its rules are configuration, often edited in a web console, often deployed without the app's review process. So when a team needs a quick rule, the gateway is the tempting place for it. Over a year, it fills with business rules, and you now have two monoliths: your app, and a second one written in configuration with no tests.

Two Hoist examples show how this happens.

**Pro gating.** `checkAccess` in `lib/access/server.ts` decides whether a learner may open a Pro item. It needs the billing flag, the item's `access` field from the content, and the learner's plan from the database. To make that decision in a gateway, you would copy the content index and the plans into it, and keep the copies in step on every content release and every upgrade.

**Body validation.** Suppose the gateway validates sync bodies too, from an exported copy of `SyncRequestSchema`. Then the client gains a new optional field. [Service boundaries and contracts](07-service-boundaries-and-contracts.md) says readers must accept new fields before writers send them. The app's schema is updated; the gateway's copy is not. The gateway now rejects valid syncs, and the error it returns is its own, not Hoist's.

That last point matters more than it looks. Every Hoist error body has the shape `{ error: { code, message, fields? } }` (`apiError` in `lib/auth/api.ts`), and clients branch on the status. The sync queue in `lib/progress/sync.ts` pauses on a 401 and retries most other failures later. A gateway that answers 401 with its own HTML page, or answers 403 where the app would answer 401, changes how the client behaves. **An outer layer's errors are part of your contract.**

One test tells you whether a rule belongs in the gateway: **it may decide on facts about the request, never on facts about the domain.** Who is calling, how big the request is, how often this caller has called, which service handles this path: request facts. What the learner owns, whether a lesson is unlocked, whether a streak continues: domain facts. Three warning signs that the line has moved:

- a gateway rule names a product concept, such as a plan, a lesson or a track;
- a release needs a gateway change and an app change deployed together;
- on-call engineers cannot tell from a response which layer produced it.

## Edge compute

An **edge function** is code that a CDN runs at its POPs, on each request that matches a pattern you set. It can rewrite the request, answer it directly, or pass it on. It is the most flexible layer in the table, and the one with the tightest limits.

| Constraint | What it means | Effect on design |
|---|---|---|
| Cold starts | The first request at a POP after a quiet spell waits while your code loads | Adds latency to some requests; assume tens of milliseconds and measure |
| Limited runtimes | Often a subset of the web platform APIs, with no native modules | Hoist's `better-sqlite3` and `argon2` are native (`serverExternalPackages` in `next.config.ts`); neither could run there |
| No nearby database | Your data lives in one region; a POP on another continent pays the full trip to read it | A database read at the edge usually costs more time than it saves |
| Per-request pricing | Each run is billed, so cost grows with every matched request | The match pattern decides the bill (see the estimate below) |
| Small per-request limits | CPU time, memory and body size are capped | Only short, simple work fits |

Good uses share one property: they need only the request.

- **Redirects.** Moving an old URL to a new one, or `http` to `https`, needs the path and nothing else.
- **Geolocation.** The POP knows roughly which country an address is in. That is enough to choose a home region ([Multi-region and geo-distribution](15-multi-region-and-geo-distribution.md)) or show a regional notice. Hoist does neither today.
- **Header rewrites.** Setting a trusted client-address header, covered below, is the most important one for Hoist.
- **Experiment assignment.** Giving each new visitor a bucket cookie once, so later layers can vary by it. [Experimentation and feature platforms](21-experimentation-and-feature-platforms.md) covers assignment. Be careful: a cached page that varies by cookie splits into one cached copy per bucket.
- **Early rejection.** Refusing requests that would certainly fail at the origin, so the origin never spends time on them.

### Next.js `proxy.ts`

In Next.js 16, the file convention that used to be called `middleware` is renamed `proxy`. Read `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/proxy.md`. The facts that matter here:

- A `proxy.ts` file in the project root exports a function named `proxy` (or a default export), plus an optional `config.matcher` that limits which paths it runs on.
- It **defaults to the Node.js runtime**, and the `runtime` option is not available in a proxy file; setting it throws an error.
- Without a matcher it runs on **every** request, including `/_next/static` files and everything in `public/`.
- The guide says a proxy may, "in optimized cases", be deployed to a CDN, so it should not rely on shared modules or globals. It also says Next.js recommends using it only when nothing else will do, which is part of why it was renamed.

So a proxy file is code in front of your routes. It is not necessarily at the edge: on a self-hosted Node.js server, it runs in the same process as the app.

Hoist has no proxy file, and that is connected to a decision already in the repository. The comment above the Content-Security-Policy in `next.config.ts` explains that `script-src` keeps `'unsafe-inline'` because a nonce (a random value per response that marks which inline scripts are allowed) "would need a proxy and dynamic rendering of every page". A per-response nonce means every page is rendered per request, which would end the 910 prerendered pages that [From one box to many](02-from-one-box-to-many.md) relies on. Adding a proxy file is not a small change for Hoist.

Here is what an early-rejection proxy could look like. It is shown to make the next section concrete, not as a recommendation.

*Illustrative sketch, not code from the repository.*

```ts
// proxy.ts
import { NextResponse, type NextRequest } from "next/server";

// Routes whose handlers start with requireSession: no cookie always means 401.
// Not /api/auth/session (it answers { user: null }) and not /api/billing/* (see below).
const SESSION_ONLY_GET = ["/api/progress", "/api/certificates"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (request.method === "GET" && SESSION_ONLY_GET.includes(pathname)) {
    if (!request.cookies.get("hoist_session")) {
      // Must match apiError(401, "unauthorized", ...) in lib/auth/api.ts exactly.
      return NextResponse.json(
        { error: { code: "unauthorized", message: "Log in to continue." } },
        { status: 401, headers: { "cache-control": "no-store" } },
      );
    }
  }
  return NextResponse.next();
}

export const config = { matcher: ["/api/progress", "/api/certificates"] };
```

## Authentication at the edge

Hoist's sessions are **opaque**: the token carries no information. Log-in makes 256 random bits and sends them in the `hoist_session` cookie. The `sessions` table stores only the SHA-256 hash of the token. On each request, `validateSession` in `lib/auth/accounts.ts` hashes the cookie, looks the hash up joined to `users`, deletes the row if it has expired, and slides the expiry forward when less than half of the 30 days is left.

That means **the edge cannot validate a Hoist session.** To do so, a POP would send a query to the database in the origin's region. With the assumed figures used later in this chapter, that trip is 150 ms from a distant POP, which is the whole cost the edge was meant to save. And `validateSession` sometimes writes, so the edge would need write access to the sessions table too.

There are two ways forward.

**Signed short-lived tokens.** The origin could issue a token that carries claims ("user 7f3c…, expires in five minutes") signed with a private key, and the edge could check the signature with the public key. [Security and multi-tenancy at scale](11-security-and-multi-tenancy.md) works through the revocation trade-off: a signed token cannot be taken back before it expires. Today, changing the password deletes every other session at once (`deleteUserSessions` in `lib/auth/accounts.ts`). With five-minute tokens at the edge, a stolen session keeps working for up to five minutes after the change. And what would the edge do with the identity? Hoist has no per-user responses that a CDN should cache. The gain is small and the loss is real.

**Cheap checks only.** The edge can reject a request it can prove will fail, using evidence in the request:

| Check | Evidence at the edge | Safe to reject on? | Safe to allow on? |
|---|---|---|---|
| No `hoist_session` cookie, on a route that starts with `requireSession` | The `Cookie` header | Yes: the origin answers 401 | Not applicable |
| Cookie is not 43 URL-safe base64 characters | The pattern in `looksLikeToken`, `lib/auth/tokens.ts` | Yes: `validateSession` returns null first | No |
| Cookie is well formed | Nothing more | No | No: only the `sessions` table knows if it is live |
| `POST`, `PUT`, `PATCH` or `DELETE` without a same-site `Origin` | The `Origin` header, compared as `isSameOrigin` in `lib/auth/request.ts` does | Yes: the origin answers 403 `forbidden_origin` | No |

Cookie presence never proves identity. It is evidence for "no", never for "yes".

Even the cheap checks are easy to get wrong, because the edge must know each route's contract, including the **order** of its checks:

- `GET /api/auth/session` without a cookie returns 200 with `{ user: null }`. A blanket "no cookie, 401" rule breaks every guest page load that asks who is signed in.
- `POST /api/billing/checkout` runs `guardMutation`, then answers 409 `billing_disabled` while billing is off, and only then looks at the session. Without a cookie it can return 403, 409, 401, or carry on, depending on the provider. An edge rule that answers 401 changes the contract.
- `PATCH /api/account` runs the Origin check before the session check. A request with no `Origin` and no cookie gets 403 from the origin. If the edge checks the cookie first, it answers 401, and the client sees a different error for the same request.

From this comes the rule for every edge check: **the edge may reject only requests the origin would also reject in that environment, with the same status and the same body.** An edge rule should be a weaker copy of an origin rule, never a stricter one. Keep the origin check as well. The edge copy is a speed-up, not the defence.

## Rate limiting at the edge

A CDN can count requests at each POP and refuse callers who exceed a limit. The catch is that each POP counts alone, unless the provider shares counts between POPs, which takes time.

The arithmetic for counters that do not talk to each other: if a limit allows L requests per window, and a caller's traffic reaches N POPs that each allow L, the caller gets up to **N × L**. Take Hoist's log-in rule, 10 attempts and then one every 30 seconds (`AUTH_RATE_LIMITS` in `lib/auth/rate-limit.ts`), copied to 30 POPs:

| | One counter | 30 POP counters |
|---|---|---|
| Burst | 10 attempts | 30 × 10 = 300 attempts |
| Steady rate | 1 per 30 s | 30 per 30 s = 1 per second |
| Attempts per day after the burst | 86,400 ÷ 30 = 2,880 | 86,400 × 1 = 86,400 |

When does one caller reach many POPs? Anycast usually sends one address to one POP, so a per-address limit leaks less than the table suggests, though routes do change during the day. The real danger is a limit keyed on something other than the address. `SECURITY.md` recommends a per-email log-in bucket so that an attacker with many addresses cannot guess one account's password from all of them at once. That attacker's addresses are spread across the world, so they reach many POPs. A per-email limit counted per POP is weakened by exactly the factor it was meant to remove. That limit must live at the origin, in one shared store.

Sharing counts between POPs helps less than you might hope. If each POP believes it has the whole budget until the next exchange, the overshoot during one exchange interval is still close to N times the budget for that interval. So treat edge limits as **coarse guards against floods**: set them well above any legitimate use and let the origin enforce the exact limits. "Well above" matters for Hoist: [Service boundaries and contracts](07-service-boundaries-and-contracts.md) showed 30 learners on one school network sharing one address. An edge limit sized for one person blocks a classroom.

### Where the client address becomes trustworthy

`clientIp` in `lib/auth/request.ts` takes the first `X-Forwarded-For` entry, then `X-Real-IP`. Those are headers, and a client can send any header it likes. The README and `SECURITY.md` record that a `HOIST_TRUST_PROXY` setting, to read the header only when a trusted proxy sets it, is **not implemented**, and that the limiter trusts `X-Forwarded-For` today. The end-to-end suites depend on this: `tests/e2e/access-helpers.ts` sends a random `X-Forwarded-For` so that each test gets its own bucket.

The POP is the first machine that sees the learner's network connection. The address of that connection is the only client address in the whole path that the client did not write. So the edge is exactly where the address becomes trustworthy, or does not. Making it trustworthy takes three steps, and all three are needed:

1. **The CDN removes** any `X-Forwarded-For` and `X-Real-IP` the client sent, and **sets** a header from the connection address. Overwriting is the point; [Networking for application engineers](../01-foundations/07-networking-for-application-engineers.md) shows why appending is not enough.
2. **The origin accepts traffic only from the CDN.** Otherwise an attacker sends requests straight to the origin, with any header they like. Allow only the CDN's published address ranges at the firewall, or require a secret header the CDN adds, or use mutual TLS between them.
3. **The app reads the header only when told to.** This is the `HOIST_TRUST_PROXY` switch. With it off, as in the end-to-end suites, behaviour stays as it is today.

## Routing

Routing decisions need only the request, so they fit the edge well. Here are the kinds Hoist would use.

| Route by | Hoist example | Evidence | Where |
|---|---|---|---|
| Path | `/_next/static/*` from cache; `/api/*` always to the origin; `/dev/*` and `/api/dev/*` answered 404 in production | The path | CDN rule |
| Host | The sandbox hostname that `SECURITY.md` designs must "answer only `/sandbox/*`" and "never set cookies" | The `Host` header | CDN rule: refuse other paths, remove any `Set-Cookie` |
| Cookie or header | A canary: a small share of learners on a new build | A cookie set once | CDN rule or L7 balancer |
| Region | Each learner to a nearby region | The address, or DNS | DNS or anycast; see [Multi-region and geo-distribution](15-multi-region-and-geo-distribution.md) |
| Version in the URL | The sandbox runtime at a versioned URL | The path | CDN; see [From one box to many](02-from-one-box-to-many.md) and [Exercise 29](../07-practice/29-design-a-cdn-strategy-for-the-sandbox-runtime.md) |

The `/dev/*` rule is safe because it copies an origin rule exactly. Every page under `app/dev/` (for example `app/dev/check/page.tsx`) calls `notFound()` in production unless `HOIST_DEV_HARNESS` is `"1"`, and `devMailEnabled` in `lib/mail/index.ts` makes `app/api/dev/outbox/route.ts` do the same. If a staging site ever turns the harness on behind the same CDN, it needs its own rule set. That is the "in that environment" part of the rule above.

A **canary** sends a small share of traffic to a new build to see whether it breaks before everyone gets it. Assign it per learner, not per request. Two builds have different server function keys and different asset files, as [From one box to many](02-from-one-box-to-many.md) explains. A learner who flips between builds from one request to the next can load a page from one build and its scripts from another. So the edge sets a cookie once, on the first request, and routes by it from then on. [Zero-downtime migrations and progressive rollouts](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md) covers how to widen the share.

## Headers and TLS at the edge

With a CDN in front, TLS ends at the POP. The POP then opens its own connection to the origin, often across the public internet. That second connection must also use TLS with the certificate checked, or the request travels the longest part of its trip unencrypted. Ending TLS early also means the origin sees the CDN's connection, not the browser's, so the scheme of the request may say `http`. That is why a CDN deployment should set `HOIST_PUBLIC_URL`: `expectedOrigin` in `lib/auth/request.ts` prefers it over the scheme and host of the request.

`next.config.ts` sets security headers on every path (`source: "/:path*"`):

| Header | Value | What breaks if the CDN drops or changes it |
|---|---|---|
| `Content-Security-Policy` | `APP_CSP`: `default-src 'self'`, `script-src 'self' 'unsafe-inline' blob:`, `worker-src 'self' blob:`, `frame-ancestors 'none'` and more | Injected scripts run; or, if the CDN adds a second, different policy, the browser enforces both and the sandbox's `blob:` workers may be refused |
| `X-Content-Type-Options` | `nosniff` | Browsers may guess a file's type and run it as script |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Full URLs may leak to other sites |
| `X-Frame-Options` | `DENY` | Older browsers allow the app to be framed by another site |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), payment=(), usb=()` | Pages regain access to device features they never use |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains`, production only | Browsers may try plain `http` first, open to tampering |

`/sw.js` also gets `Service-Worker-Allowed: /` and `Cache-Control: no-cache, must-revalidate`, so a service worker update is never held back by a cache.

A CDN can break these in three ways. It can **strip or replace** them; some providers add their own security headers, and if those differ from Hoist's you now have two owners. It can **rewrite HTML** to add its own scripts, such as analytics or page-speed features; Hoist's CSP refuses scripts from other hosts, and loosening the policy to let them in is the wrong fix. And it can **store** a response with its headers, so a mistake lives on until the next purge.

**HSTS** (HTTP Strict Transport Security) tells the browser to use only `https` for this site. Hoist sets it at the origin for 63,072,000 seconds, which is 63,072,000 ÷ 86,400 = 730 days, two years. Keep one owner for it: either the origin or the CDN, not both with different values. Remember what `includeSubDomains` covers: every subdomain, including the sandbox hostname `SECURITY.md` designs. That is fine while every subdomain serves `https`. A subdomain that only works over `http` will fail in a browser for up to two years after it last saw the header, because each visit restarts the count.

Prove the headers survive. `tests/e2e/security-headers.spec.ts` already lists routes and checks each one's headers, and `playwright.config.ts` takes its base URL from `PLAYWRIGHT_BASE_URL`. Pointing those route checks at the CDN hostname after each CDN change is a cheap test of the whole path.

## A worked estimate

Three questions, with assumptions marked. Replace them with measurements before you rely on the answers.

### Latency saved by answering at the POP

- Round trip from the learner to the POP: 10 ms. *Assumption.*
- Round trip from the learner to the origin, for a learner far from Hoist's one region: 150 ms. *Assumption.*
- Learners: 100,000 a day, each loading 30 pages that reach the server, as in [From one box to many](02-from-one-box-to-many.md). *Same assumptions.*
- 5% of page loads hit a redirect: old links, a missing trailing slash, `http` to `https`. *Assumption.*

| Step | Arithmetic | Result |
|---|---|---|
| Page loads a month | 100,000 × 30 × 30 days | 90,000,000 |
| Redirects a month | 90,000,000 × 0.05 | 4,500,000 |
| Time saved per redirect | 150 ms − 10 ms | 140 ms |
| Learner waiting saved a month | 4,500,000 × 0.14 s | 630,000 s, about 175 hours |

Per learner, 140 ms is one noticeable pause removed. Rejections save the same 140 ms per request, but that is not their main value. Say rejecting a junk request at the origin costs 0.5 ms of the Node.js thread (*assumption*). Ten million junk requests a month cost 10,000,000 × 0.5 ms = 5,000 seconds of thread time: under two hours in a month, nothing. But a flood of 2,000 requests a second costs 2,000 × 0.5 ms = 1,000 ms of every second: the one Hoist thread is fully busy, and real learners wait. **Edge rejection protects capacity during spikes; on average it saves almost nothing.**

### Leakage of per-POP limits

Shown above: a limit of L per window copied to N independent POPs allows up to N × L. For Hoist's log-in rule across 30 POPs, that is 86,400 attempts a day instead of 2,880, thirty times the intended rate. Hence the choice: coarse limits at the edge, exact ones at the origin.

### Edge function cost

- Price: $0.50 per million runs. *A round planning assumption, not any provider's price.*
- One page load makes about 20 requests, counting scripts, styles, fonts and API calls. *Assumption.*
- With a narrow matcher, the function runs on about 3 requests per page load: the page itself and two API calls. *Assumption.*

| Option | Runs a month | Cost a month |
|---|---|---|
| Function on every request | 90,000,000 × 20 = 1.8 billion | 1,800 × $0.50 = $900 |
| Function on pages and API only | 90,000,000 × 3 = 270 million | 270 × $0.50 = $135 |
| Plain CDN rules, no function | 0 | Usually part of the CDN plan (*assumption*) |

The matcher changes the bill by a factor of almost seven, and the proxy guide's warning about running on every static file is a cost warning as much as a correctness one. Every matched request also risks a cold start. Fixed CDN rules (strip a header, set a header, block a path, count by address) do the jobs Hoist needs without either cost.

## What I would choose for Hoist

**A CDN in front of the whole site,** as [From one box to many](02-from-one-box-to-many.md) chose, on the same domain so the CSP stays as it is.

**No separate gateway product while Hoist is one deployable.** The in-process gateway in `lib/auth/api.ts` already does authentication, validation and quotas with the app's own types. [Service boundaries and contracts](07-service-boundaries-and-contracts.md) keeps Hoist a modular monolith, and a gateway in front of one service is a second place to keep in step, with nothing to share.

**A thin edge rule set, made of fixed rules rather than code:**

1. Remove client-supplied `X-Forwarded-For` and `X-Real-IP`, set a trusted client-address header, and lock the origin so only the CDN can reach it. Then build `HOIST_TRUST_PROXY`.
2. Add coarse per-address abuse limits across the whole site, sized for a full classroom behind one address.
3. Cache as chapters 02 and 04 describe, and pass `/api/*` through untouched.
4. Answer `/dev/*` and `/api/dev/*` with 404 in production.

**Keep at the origin:** session validation, authorisation, Pro gating, body validation, and every exact rate limit, including the per-email log-in bucket. No `proxy.ts` either: nothing needs it today, and it would put code in front of every page. Add the cheap rejections (no cookie, no `Origin`) only if a measured spike shows the origin needs them, and then copy each route's check order exactly.

Revisit when one of three things happens: a second deployable service appears, outside developers need API keys, or Hoist runs in a second region.

## Key takeaways

- Put each decision at the outermost layer that has the information to make it correctly; outer layers see the request, and only the app sees the database.
- An API gateway should decide on facts about the request (who, how big, how often, which route), never on domain facts such as plans or lessons; Hoist's in-process gateway in `lib/auth/api.ts` already does this job for one deployable.
- Hoist's opaque sessions cannot be validated at the edge without a database trip, so the edge may only reject requests the origin would also reject, with the same status, body and check order.
- Per-POP rate limits leak: N independent counters allow up to N times the limit, so edge limits are coarse guards against floods and exact limits stay at the origin.
- The edge is where the client address becomes trustworthy, but only if the CDN overwrites the forwarding headers, the origin accepts only CDN traffic, and the app is told to trust the header; the security headers in `next.config.ts` must pass through unchanged.

## Try it

List every route under `app/api/` (there are 16 `route.ts` files) and every method each one exports. Classify each method as one of: **cacheable at the edge**, **rejectable at the edge** (and on what evidence: path, header, cookie or size), or **must reach the origin**, with one reason each. Read the first lines of each handler to get the order of its checks right; `app/api/billing/checkout/route.ts` and `app/api/auth/session/route.ts` are the traps. Then list which headers from `next.config.ts` a CDN must pass through unchanged, including the two set only on `/sw.js`, and for each write one line on what goes wrong if it is lost. Allow 50 minutes.

## Senior signals

- Before adding a rule to a gateway or CDN, they name the evidence the rule uses and show that the origin would give the same answer, with the same status and body, for every request the rule touches.
- They keep business rules out of gateways and edge functions, and can explain why a gateway product is not worth it for a single deployable.
- They treat the client address as untrusted until they can show the three steps that make it trustworthy, and they size edge limits with the per-POP leakage and shared-address arithmetic written down.

---

Next: [Real-time systems](17-real-time-systems.md)
