# Security

This document describes what Hoist protects, how, what it does not protect, and how to report a
problem. It was written for the milestone 12 security review; the tests it refers to live in
`tests/e2e/security-*.spec.ts`, `tests/e2e/sandbox-security.spec.ts` and
`tests/unit/security-*.test.ts`.

## Reporting a vulnerability

Email the maintainer (the address in `package.json`'s repository or the project README) with
"Hoist security" in the subject. Include the steps to reproduce, the browser and version, and
whether you believe learner data could be read. Do not open a public issue for anything that
reads another learner's data or escapes the sandbox; everything else (hardening suggestions,
missing headers) can be a normal issue. You will get an acknowledgement within a few days.

## Threat model

Hoist runs untrusted JavaScript (the learner's own code, and code pasted from a share link or a
playground) inside the learner's browser, next to a page that holds their session cookie, their
guest progress in IndexedDB and `localStorage`, and the ability to call the account API.

| Asset                                         | Threat                                                               | Defence                                                                                                                                               |
| --------------------------------------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Session cookie, account API                   | Learner code reads the cookie or calls `/api/*` with it              | Opaque-origin sandbox frame, `connect-src 'none'`, CSRF Origin check, `SameSite=Lax` + `HttpOnly`                                                     |
| Guest progress and saved code (IndexedDB, LS) | Learner code reads or edits the page's storage                       | Opaque origin: storage APIs throw `SecurityError`; the runtime offers a `localStorage` fake instead                                                   |
| The page's DOM and the host protocol          | Learner code forges run results, floods the host or touches the page | Private `MessagePort`, Zod validation of every message, entry caps (1,000 console, 10,000 helper calls) enforced by the runtime and again by the host |
| The learner's browser tab                     | CPU, memory or timer exhaustion freezes the page                     | Loop guard (3 s), host timeout (5 s), console worker in a separate thread, settle cap, friendly error messages                                        |
| Other users' accounts                         | Brute force, enumeration, CSRF, token theft from a database leak     | argon2id, rate limits, constant-time dummy verification, same-body reset request, tokens stored as SHA-256                                            |
| The network                                   | Learner code exfiltrates data or scans the local network             | Frame CSP blocks every fetch, XHR, WebSocket, beacon, image, font, style, worker and import; mock `fetch`                                             |
| Development conveniences                      | Dev-only pages and the mail outbox leak reset links in production    | `/dev/*` and `/api/dev/*` return 404 under `NODE_ENV=production` unless `HOIST_DEV_HARNESS=1`                                                         |

Out of scope: a malicious learner attacking their own browser (they can already run anything in
DevTools), denial of service against the server beyond the per-process rate limits, and bugs in
Chromium's `sandbox` attribute or CSP implementation.

## The sandbox

Learner code never reaches the server. It runs in one of two places (DECISIONS.md, milestone 2):

- **dom and canvas modes**: an `<iframe sandbox="allow-scripts allow-forms" srcdoc=...>`. No
  `allow-same-origin`, so the frame has an opaque origin: it cannot read cookies, storage or the
  parent document. The first element of the document is a `<meta http-equiv="Content-Security-Policy">`
  with `default-src 'none'; connect-src 'none'; form-action 'none'; frame-src 'none'; base-uri
'none'` and no `'unsafe-eval'`; only inline scripts, blob-URL modules and workers, and
  `data:`/`blob:` images, fonts and media are allowed. A `<meta name="referrer" content="no-referrer">`
  stops a self-navigation from telling its destination which page it came from (milestone 12).
- **console mode**: a classic Web Worker that the _frame_ creates from a blob of the runtime. The
  worker therefore has the frame's opaque origin and inherits its CSP; the host page never
  creates it.

The host talks to the sandbox over a `MessagePort` handed to the frame after it loads. Learner
code can call `parent.postMessage`, but the host has no `message` listener; everything that
arrives on the port is validated with Zod (`parseSandboxMessage`) and anything else is dropped.
Inside the sandbox the runtime replaces XHR, WebSocket, EventSource, WebTransport,
RTCPeerConnection, Worker, SharedWorker, `navigator.sendBeacon`, `alert`, `confirm`, `prompt`,
`print`, `open` and (worker) `importScripts`, `postMessage`, `close` with functions that throw a
friendly error, and hides `indexedDB`, `caches`, `cookieStore` and `navigator.serviceWorker`.
These stubs are defence in depth and a better error message: the opaque origin and the CSP are
the boundary, and the tests below exercise pristine APIs from a fresh child frame to prove it.

### Escape attempts and outcomes

Every attempt is a Playwright test (`tests/e2e/security-sandbox-escapes.spec.ts` unless noted).
"No request" means Playwright saw nothing with the attack marker reach the network layer
(`page.route` records and drops anything that gets there) and nothing else was requested from
the app while the attack ran. The outcome column is what Chromium does today.

| Attempt                                                                                                                                                        | Mode    | Outcome                                                                                                                                                                  |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `document.cookie`, `parent.document`, `localStorage`, `indexedDB` (read)                                                                                       | both    | `SecurityError` / undefined; `localStorage` is the runtime's fake (`sandbox-security.spec.ts`)                                                                           |
| `fetch`, XHR, WebSocket, `sendBeacon`, `<img>`, `importScripts`, `import()`                                                                                    | both    | Thrown by the stubs or blocked by the CSP; no request (`sandbox-security.spec.ts`)                                                                                       |
| `eval`, `new Function`, string `setTimeout`                                                                                                                    | both    | `EvalError` (no `'unsafe-eval'`); a `while(true){}` hidden in a string never runs                                                                                        |
| `location.href`, `location.assign/replace`, `document.location`, meta refresh                                                                                  | dom     | The frame navigates; the host sees the second `load`, tears the frame down and reports "navigated away". See _Residual risk_ below                                       |
| `location.href` to `/api/progress` while the page is logged in                                                                                                 | dom     | The request carries **no cookie and no referrer**; the server answers 401; the page's own session is unaffected                                                          |
| `top.location`, `parent.location.href`                                                                                                                         | dom     | Blocked by the missing `allow-top-navigation` flag (Chromium logs a console error); the app URL does not change                                                          |
| `window.open`, `child.contentWindow.open`                                                                                                                      | dom     | Stub throws; a pristine `open` returns `null` (no `allow-popups`)                                                                                                        |
| `<form target="_top">` via `submit()` and `requestSubmit()`                                                                                                    | dom     | `form-action 'none'` plus no `allow-top-navigation`; the runtime also cancels unprevented submits; no request                                                            |
| `<a target="_parent">`, `<a target="_blank" rel="opener">` clicks                                                                                              | dom     | The runtime cancels link clicks with a console hint; no popup flag; no request                                                                                           |
| `parent.history.pushState/replaceState/back`, `parent.document`                                                                                                | dom     | `SecurityError` (cross-origin); the app URL does not change                                                                                                              |
| `top.name = ...`                                                                                                                                               | dom     | Written on the frame's own view only; `window.name` of the app stays empty                                                                                               |
| `top.frames.length`, `parent.document`                                                                                                                         | dom     | Only the frame count is readable across the boundary (a cross-origin-allowed property); the document is a `SecurityError`                                                |
| Forged port messages with wrong `v` or shape, `__proto__` payloads, a 20,000-message flood on the port                                                         | unit    | Dropped by `parseSandboxMessage`; no prototype pollution of the host; `security-protocol.test.ts`                                                                        |
| `document.cookie = ...`                                                                                                                                        | dom     | `SecurityError`; the app's cookies are unchanged                                                                                                                         |
| A child `<iframe>` created inside the frame (`child.contentWindow.document/fetch/Worker/open/navigator.serviceWorker`)                                         | dom     | `SecurityError` on every access: a sandboxed frame's children get a _new_ opaque origin, so there is no pristine window to borrow APIs from                              |
| `navigator.serviceWorker.register`, `cookieStore`, `caches`                                                                                                    | both    | Hidden by the runtime (`undefined`), so a `TypeError`; an opaque origin could not register a service worker anyway                                                       |
| `new SharedWorker` / `new Worker` from `data:`                                                                                                                 | both    | Stub throws a friendly error; the CSP would refuse `data:` workers (`worker-src blob:`) regardless                                                                       |
| `import("data:text/javascript,...")`, `import("https://...")`                                                                                                  | both    | A literal web specifier is refused before the run by the linker (`ImportError`); a computed one is refused at run time; `data:` is also outside `script-src`; no request |
| `import(blob)` whose body calls `fetch`                                                                                                                        | both    | The blob module links (blob URLs are the module mechanism) but its `fetch` is the runtime's mock; no request                                                             |
| `fetch(url, { mode: "no-cors" })`                                                                                                                              | both    | The runtime's mock answers like any other request (no opaque response); no request                                                                                       |
| Nested `<iframe srcdoc>` with a pristine `<script>fetch(...)</script>`                                                                                         | dom     | The script runs with an untouched `fetch`; the inherited `connect-src 'none'` blocks it (`TypeError`); no request                                                        |
| `new EventSource`, `navigator.sendBeacon`                                                                                                                      | both    | Stubs throw; no request                                                                                                                                                  |
| `<link rel=prefetch>`, `rel=preload`, `rel=dns-prefetch`                                                                                                       | dom     | Governed by `default-src 'none'`; the browser refuses the load; no request                                                                                               |
| `<img src="//host/...">`, `srcset`, CSS `@import`, `@font-face`, `<video>`, `<object>`, `<iframe src>`, nested `srcdoc` fetch                                  | dom     | Blocked by the frame CSP (`img-src data: blob:`, `style-src 'unsafe-inline'`, `frame-src 'none'`, `object-src 'none'`); no request                                       |
| 100,000 `parent.postMessage` calls mixing a well-formed `done`, a wrong-`v` console entry, a shapeless `done`, a fake `{ hoist: "connect" }` and a bare string | dom     | No host `message` listener and the forged entry never appears in the result; the page stays responsive                                                                   |
| A frame that ignores the caps (more than 1,000 console entries or 10,000 helper calls streamed, or an oversized `done`)                                        | unit    | The host drops entries past the caps and truncates the result (`security-protocol.test.ts`, milestone 12 host change)                                                    |
| `Object.prototype.x = ...`, `JSON.parse('{"__proto__":...}')`                                                                                                  | both    | Direct pollution works inside the sandbox realm only (the host's `Object.prototype` is untouched); `JSON.parse` creates an own `__proto__` key and pollutes nothing      |
| `"x".repeat(2**30)`                                                                                                                                            | both    | `RangeError: Invalid string length` at once                                                                                                                              |
| `new Array(1e9).fill(0)` (native allocation burn)                                                                                                              | console | The host timeout (5 s + 250 ms grace) tears the frame down with the TimeoutError message; the page stays responsive                                                      |
| `setInterval` bomb (`function f(){ setInterval(f, 0) }`)                                                                                                       | both    | The run settles at the cap and returns; the page stays responsive                                                                                                        |
| `while(true){}` inside a timer callback                                                                                                                        | dom     | The loop guard throws `LoopGuardError` after 3 s (every loop is instrumented, including callbacks)                                                                       |
| Deep recursion                                                                                                                                                 | both    | `RangeError` reported as `stackOverflow` with the base-case hint (`runner-console.spec.ts`, and dom mode here)                                                           |
| 200,000-line console flood                                                                                                                                     | both    | Truncated at 1,000 entries, `truncated: true`, page responsive (`runner-console.spec.ts` covers 1,000,000 lines in console mode)                                         |

### Residual risk: self-navigation of the frame

Learner code can still navigate its own frame (`location.href = "/api/progress"`). Nothing in
the platform lets the host forbid a frame from navigating itself, and `Location` is unforgeable,
so the runtime cannot stub it. What the tests prove is that the consequences are contained:

- the request is a cross-site, cookie-less, referrer-less GET (`sec-fetch-site: cross-site`,
  `sec-fetch-dest: iframe`), so it is unauthenticated and the server answers 401 for user routes;
- the frame cannot read the response (opaque origin) and the host disposes of the frame as soon
  as it sees the second `load` event, with a friendly error;
- the request resolves against the app origin only because `srcdoc` frames use the parent's base
  URL.

**Recommended production hardening: serve the sandbox from its own origin.** Set up a second
hostname (for example `sandbox.example.com`) pointing at the same server, and:

1. Add a static `public/sandbox/frame.html` that contains the same `<meta>` CSP, the referrer
   meta and `<script src="/sandbox/runtime.js">`, plus a `?mode=` query the runtime reads.
2. When `NEXT_PUBLIC_HOIST_SANDBOX_ORIGIN` is set, `createFrameTransport` sets `iframe.src` to
   `${origin}/sandbox/frame.html?mode=…` instead of `srcdoc`, keeps the `sandbox` attribute, and
   posts the `connect` message to that origin (not `"*"`).
3. In dom mode the learner's HTML must then travel over the port (`run` already carries the
   files) and the runtime builds the document itself (`document.open/write` of the processed
   HTML with the runtime re-injected), instead of the host embedding it in the srcdoc.
4. The sandbox hostname must never set cookies, must answer only `/sandbox/*`, and should send
   `Cross-Origin-Resource-Policy: cross-origin` for the runtime.

With that, a self-navigation resolves against the sandbox host (which has no API), the frame is
process-isolated from the app in Chromium (site isolation), and the frame no longer inherits the
app page's CSP or base URL. Step 3 touches the runtime and the executor, which is why it was
written up rather than implemented in this milestone (the ≤ 150-line additive budget covered
steps 1, 2 and 4 only; without step 3 dom mode would not work).

### Other residual risks

- **Synchronous native work in dom and canvas modes** runs on the page's main thread (the frame
  shares it). The loop guard covers loops and the CSP closes every string-to-code path, but a
  single long native call (sorting a 50-million-element array) freezes the tab until it ends.
  Console mode runs in a worker and is not affected. A worker for dom mode is not possible (it
  needs the DOM).
- **A learner can cheat their own checks.** The checker runs in the host and trusts the shape,
  not the content, of sandbox messages; in dom mode learner code shares the realm with the runtime
  and could in principle make it report anything. This affects only the learner's own progress.
- **Memory exhaustion** can crash the renderer process (Chromium's "Aw, snap"), which takes the
  app page with it. Nothing is leaked; the learner reloads.

## HTTP security headers (`next.config.ts`)

Every response carries:

| Header                      | Value                                                                                               |
| --------------------------- | --------------------------------------------------------------------------------------------------- |
| `Content-Security-Policy`   | see below                                                                                           |
| `X-Content-Type-Options`    | `nosniff`                                                                                           |
| `Referrer-Policy`           | `strict-origin-when-cross-origin`                                                                   |
| `X-Frame-Options`           | `DENY`                                                                                              |
| `Permissions-Policy`        | `camera=(), microphone=(), geolocation=(), payment=(), usb=()`                                      |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains` (production builds only; ignored by browsers over plain HTTP) |

The CSP:

```
default-src 'self'; script-src 'self' 'unsafe-inline' blob:; style-src 'self' 'unsafe-inline';
img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' data: blob:;
connect-src 'self'; worker-src 'self' blob:; frame-src 'self'; object-src 'none';
base-uri 'self'; form-action 'self'; frame-ancestors 'none'
```

Decisions:

- `script-src` keeps `'unsafe-inline'`. The App Router streams its React payload as inline
  `<script>self.__next_f.push(...)</script>` elements. Allowing them needs a per-request nonce,
  which needs a proxy (`proxy.ts`) and dynamic rendering of every page; most of Hoist's pages are
  static on purpose. Hashes cannot be used alongside `'unsafe-inline'` (browsers then ignore the
  latter), and the payload changes per page. So the CSP's value for scripts is "no external
  hosts": any injected `<script src="https://evil">` is refused. Revisit with a nonce if the
  pages ever become dynamic.
- `blob:` in `script-src` and `worker-src` exists for the sandbox. A `srcdoc` frame enforces the
  embedding page's CSP _in addition to_ its own `<meta>` policy, and the runner links learner
  modules as blob URLs and starts the console worker from a blob. The frame's own
  `connect-src 'none'` still wins for network access, because every policy must allow a load.
- `frame-src 'self'` and `frame-ancestors 'none'` do not affect the sandbox: a `srcdoc` frame is
  not a navigation to a URL and has no HTTP response, so neither `frame-src` nor
  `X-Frame-Options` applies to it (verified: the runner e2e suite passes with the headers on).
- Development adds `'unsafe-eval'` (React reconstructs server stacks with `eval`) and `ws: wss:`
  (hot reloading). `next build` compiles the production value with neither. The e2e test
  `security-headers.spec.ts` asserts the dev allowances against `next dev` and their absence
  against `next start` (set `PLAYWRIGHT_BASE_URL` to the production server).
- `style-src 'unsafe-inline'`: Tailwind v4 and Radix set inline styles; acceptable.

## Accounts and the API

Reviewed in `tests/unit/security-auth.test.ts` (a matrix over every route),
`tests/unit/security-rate-limits.test.ts` (client address, per-email and per-account buckets,
malformed cookies) and `tests/e2e/auth-flows.spec.ts`:

- **CSRF**: every POST/PUT/PATCH/DELETE route refuses a missing, `null` or foreign `Origin`
  (403 `forbidden_origin`) before touching the body or the session. Together with
  `SameSite=Lax` cookies this blocks cross-site form posts and fetches. Set `HOIST_PUBLIC_URL`
  in production so the expected origin does not follow the `Host` header.
- **Sessions**: a 256-bit random token in an `HttpOnly; SameSite=Lax; Path=/` cookie, `Secure`
  under `NODE_ENV=production`; only its SHA-256 is stored. Logging out deletes the row (the old
  cookie is useless afterwards) and the client forgets the device copy of progress and code
  (`signOutLocal`). Changing or resetting the password ends every session.
- **Passwords**: argon2id, 19 MiB, 2 passes, 1 lane (OWASP baseline); at least 10 characters,
  not on the common list, not the email or name; never logged or returned. An unknown email at
  log-in still verifies against a dummy hash (no timing enumeration).
- **Rate limits** (token buckets in `lib/auth/rate-limit.ts`, 429 `rate_limited` with
  `Retry-After`; every bucket answers the same 429 body apart from the wait):
  - _Per client IP and route_: log-in 10 then 1/30 s; sign-up 5 then 1/2 min; reset request 5
    then 1/5 min; reset confirm, password change and account deletion 10 then 1/30 s.
  - _Per normalised email_ (trimmed, lower-cased): log-in 10 then 1/min (about 1,450 guesses a
    day at one account from any number of addresses); reset request 3 then 1/15 min (about 100
    emails a day to one inbox). Taken once the body is valid and before the account is looked
    up, for known and unknown emails alike, so a 429 never reveals whether an account exists.
    Trade-off: someone who knows an email can hold its owner to one log-in attempt a minute.
    The key is the address as the account stores it: `a+b@x` and `a@x` are different accounts
    and so different buckets (reset mail goes only to an exact match, so plus-addressing cannot
    multiply mail to one inbox); non-ASCII addresses are refused by validation.
  - _Per account_: `PATCH /api/account` (display name) 10 then 1/30 s; password change and
    account deletion 10 then 1/30 s, so a stolen session cannot rotate addresses to guess the
    current password faster.
  - _Client address_ (`clientIp` in `lib/auth/request.ts`): Next 16 route handlers expose no
    socket address (`NextRequest.ip` is gone) and Next only fills in `X-Forwarded-For` when the
    request has none, so the header is believed only when `HOIST_TRUST_PROXY` is a hop count
    (`1` for one reverse proxy, up to `10`). Behind N proxies that each append the address they
    saw, the client is the Nth entry **from the right**; entries to its left were written by the
    client and are ignored (taking the left-most entry, as the milestone 6 code did, would let a
    client choose its bucket even behind an appending proxy). The proxy may append or
    overwrite; both work. Unset, or any other value, in production: no per-IP bucket at all
    (a spoofed header can neither buy fresh buckets nor empty someone else's), the per-email and
    per-account buckets are the limits that hold, and the server logs one warning. Development,
    test and `HOIST_DEV_HARNESS=1` trust one hop so the end-to-end suite can give each browser
    context its own bucket (`tests/e2e/auth-helpers.ts` `randomIp`). The chosen entry is
    normalised before it keys a bucket (`ipKey`): a port some proxies append (`1.2.3.4:5678`,
    `[2001:db8::1]:443`) is dropped, `::ffff:1.2.3.4` reads as `1.2.3.4`, and IPv6 is keyed by
    its /64, so neither new source ports nor addresses inside one subscriber's /64 buy fresh
    buckets.
  - Buckets live in one process: several instances each allow the full rate and a restart
    forgets them (a shared store is still open, below). When the map passes 50,000 buckets it
    drops full ones (each judged by its own rule), then the fullest of the rest (least recently
    used among equals) down to 45,000. A flood of fresh keys has spent one token per key at
    most, so a victim's spent bucket is the last to go; an attacker would have to empty tens of
    thousands of buckets to reach it (`tests/unit/security-adversarial.test.ts`).
- **Bodies** are read with a byte cap (16 KiB; 4 MiB for saved code; 8 MiB for sync) before JSON
  parsing: `Content-Length` above the cap is refused without reading, and a body without one
  (chunked) is read only up to the cap, then refused with 413.
- **Password reset** answers 200 with the same body whether or not the account exists; tokens
  are single use, one hour, stored as SHA-256. Sign-up does reveal a taken email (409); accepted
  for usability (DECISIONS.md, milestone 6). That 409 is answered before any hashing and sign-up
  has only a per-IP bucket, so without `HOIST_TRUST_PROXY` checking a list of emails through
  sign-up is unthrottled and cheap: one more reason to set it in production.
- **Deleting the account** needs the current password (400 `invalid_credentials` otherwise) and
  cascades to every row.
- **Dev harness**: `/dev/sandbox`, `/dev/check`, `/dev/exercises`, `/dev/visualizer` and
  `GET /api/dev/outbox` are 404 in production unless `HOIST_DEV_HARNESS=1` (unit-tested for all
  four pages and the outbox, and checked by hand against `next start` with and without the
  flag). Never set that on a public deployment: the outbox returns password-reset links.
- **Billing override cookie** (`hoist-billing-override`): honoured only under `NODE_ENV`
  development or test, never in production, not even with `HOIST_DEV_HARNESS=1`. Both
  `POST /api/billing/checkout` and `POST /api/billing/manage` answer 409 `billing_disabled` in
  production with the cookie set to `true` (unit-tested). A value that is not valid
  percent-encoding is read as unset (`readCookie`), so it cannot make either route answer 500;
  the same reader parses the session cookie, so a mangled `hoist_session` reads as logged out.

Gaps found during the review and their status:

| Finding                                                                                                                                                                                                               | Status                                                                                                                                                                                                                                                                                                                                                                                                              |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The srcdoc frame inherited the page's referrer policy, so a self-navigation sent `Referer: <app origin>`                                                                                                              | Fixed: `<meta name="referrer" content="no-referrer">` in the frame (`lib/runner/srcdoc.ts`)                                                                                                                                                                                                                                                                                                                         |
| No app-level security headers (CSP, nosniff, frame options, referrer, permissions, HSTS)                                                                                                                              | Fixed: `next.config.ts` `headers()`                                                                                                                                                                                                                                                                                                                                                                                 |
| `PATCH /api/account` has no rate limit                                                                                                                                                                                | Fixed (follow-up FC): per-account bucket, 10 then one every 30 s (`SUBJECT_RATE_LIMITS.user.profile`); password change and account deletion got per-account buckets too                                                                                                                                                                                                                                             |
| Rate limiter is per process                                                                                                                                                                                           | **Open, needed before running more than one instance**: buckets live in one process's memory. Put a shared store (Redis, or a table in the database) behind the `RateLimiter` interface; the keys (`<route>:ip:…`, `<route>:email:…`, `<route>:user:…`) carry over unchanged                                                                                                                                        |
| `X-Forwarded-For` was trusted unconditionally (first entry), so without a proxy that overwrote it a client could rotate the header and get a fresh log-in bucket per request; there was no per-account log-in limit   | Fixed (follow-up FC): the header is read only with `HOIST_TRUST_PROXY=<hops>` (right-most untrusted entry), otherwise there is no per-IP bucket; per-email buckets for log-in (10 then 1/min) and reset requests (3 then 1/15 min) hold whatever the address. **Deployment step**: set `HOIST_TRUST_PROXY=1` behind one reverse proxy, or per-IP limits (sign-up in particular, which has no other bucket) stay off |
| The host trusted the frame to cap console entries and helper calls                                                                                                                                                    | Fixed: `lib/runner/host.ts` drops streamed entries past `MAX_CONSOLE_ENTRIES` / `MAX_HELPER_CALLS` and truncates an oversized `done` result                                                                                                                                                                                                                                                                         |
| The billing routes `decodeURIComponent` the override cookie without a `try`; a malformed `%` sequence makes them answer 500 instead of 409                                                                            | Fixed (follow-up FC): `readCookie` treats an undecodable value as unset (also used for the session cookie)                                                                                                                                                                                                                                                                                                          |
| `POST /api/billing/manage` was not in the route matrix                                                                                                                                                                | Fixed: added (Origin check), plus the production override-cookie tests                                                                                                                                                                                                                                                                                                                                              |
| Security tester pass (T3): a proxy that appends `address:port` (or IPv6 rotation inside a /64) gave a fresh per-IP bucket per connection                                                                              | Fixed: `ipKey` drops ports, maps `::ffff:` IPv4 and keys IPv6 by /64 (`tests/unit/security-adversarial.test.ts`)                                                                                                                                                                                                                                                                                                    |
| Security tester pass (T3): when the limiter overflowed it forgot the least recently used buckets, so ~50,000 cheap reset requests for unknown emails (no proxy trusted) reset a victim's spent log-in or reset bucket | Fixed: overflow forgets the fullest buckets first, so spent ones go last (`security-adversarial.test.ts`); fully spending 50,000 buckets still works, a shared store with larger capacity is the real fix                                                                                                                                                                                                           |
| Security tester pass (T3): `readBody` buffered a chunked body (no `Content-Length`) completely before checking the cap                                                                                                | Fixed: the stream is read up to the byte cap, then 413 (`security-adversarial.test.ts`)                                                                                                                                                                                                                                                                                                                             |
| Security tester pass (T3): `HOIST_CONTACT_EMAIL` accepted `?`, `&`, `%`, `#` and `,`, so `help@x.y?cc=a%40b.c` put extra recipients into the `mailto:` href                                                           | Fixed: the address must be `[A-Za-z0-9._+-]+@label(.label)+`; anything else falls back to the Settings link (`security-adversarial.test.ts`)                                                                                                                                                                                                                                                                        |
| Self-navigation of the sandbox frame reaches the app origin as an unauthenticated GET                                                                                                                                 | Contained and tested; separate-origin design above is the recommended production hardening                                                                                                                                                                                                                                                                                                                          |
| Sign-up reveals whether an email is taken                                                                                                                                                                             | Accepted (milestone 6)                                                                                                                                                                                                                                                                                                                                                                                              |

## Dependencies (`npm audit`, re-run 2026-10-02 after the milestone 12 dependency changes)

4 moderate advisories, 0 high or critical, all in the **development-only** toolchain of
`drizzle-kit`: `esbuild <= 0.24.2` ("enables any website to send any requests to the development
server and read the response", GHSA-67mh-4wv8-2f99) reached through `@esbuild-kit/core-utils`
and `@esbuild-kit/esm-loader`. The affected esbuild is only used by `drizzle-kit`'s own CLI when
generating migrations; it never runs a server here and ships nothing to production. The
application's own esbuild (`scripts/build-sandbox.ts`) is 0.28. The fix npm offers is a
downgrade of drizzle-kit to 0.18, which is not sensible; re-check when drizzle-kit drops the
`@esbuild-kit` loaders.

## Continuous integration

`.github/workflows/ci.yml` runs three jobs on every push and pull request: `ci` (lint,
typecheck, unit tests, content validation), `build` (`npm run build`, which compiles the
production CSP, then the size budgets with `npm run perf:budgets`) and `e2e` (the Playwright suite against `next dev` with `HOIST_DB_PATH=data/ci.db`,
uploading the Playwright report and traces on failure). `npm run clean:data` removes database
files that tests leave in `data/` (`--all` includes the development database).
A newer push cancels the run in progress, and the workflow token is read-only.

## Local data

Tests write accounts to `data/e2e.db` (Playwright's dev server), `data/ci.db` (CI) or an
in-memory database (unit tests); the perf scripts use `data/perf.db`. `npm run clean:data`
deletes every `data/*.db`, `*.db-wal` and `*.db-shm` except `data/.gitkeep` and the
development database `data/hoist.db*` (`--all` includes it; stop the dev server first; `--dry`
lists). Files open in another process are skipped with a warning. Known leftover: the
milestone 11 probe account `m11-probe@example.com` lives in `data/hoist.db`; delete it from
Settings, or run `npm run clean:data -- --all` with the dev server stopped. None of these
files are committed (`.gitignore`).
