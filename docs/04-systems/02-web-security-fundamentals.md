# Security fundamentals for web engineers

> **Reading time:** 14 minutes
> **Prerequisites:** [API design and versioned protocols](../02-design/03-api-design-and-versioned-protocols.md)
> **Summary:** The handful of web security mechanisms every product engineer must understand well enough to use correctly, illustrated with Hoist's auth and sandbox design.

Security is not a separate team's job that happens after you ship. Most real vulnerabilities come from ordinary product code: a field rendered as HTML, a cookie set with the wrong flag, an endpoint that trusts its input. This chapter covers the mechanisms you will use every week. The aim is not to make you a security specialist. It is to make you an engineer who uses these tools on purpose and knows when to ask for help.

Hoist is an unusual teaching example because it deliberately runs code written by strangers. That makes the stakes concrete. The [next chapter](03-threat-modelling-the-sandbox.md) threat-models the sandbox in detail; this one builds the vocabulary.

## Cross-site scripting (XSS)

**Cross-site scripting** is when an attacker gets their JavaScript to run in your page, with your origin's privileges. Once that happens, the attacker can do anything your own code can: read data on the page, call your API with the user's session, change what the user sees.

There are three classic shapes:

- **Stored XSS.** Attacker input is saved (in a database, a profile field, a snippet) and later rendered to other users as markup.
- **Reflected XSS.** Attacker input arrives in a request, often a URL parameter, and the server echoes it into the response.
- **DOM-based XSS.** Client-side code reads attacker-controlled data (the URL, `postMessage` data, storage) and writes it into the DOM as markup.

### What React does for you, and where it stops

React escapes strings rendered in JSX. `<p>{displayName}</p>` shows a display name of `<img src=x onerror=alert(1)>` as literal text. That default removes most XSS from typical React code.

The protection ends at the escape hatches:

- **`dangerouslySetInnerHTML`** inserts raw HTML. The name is a warning. Every use should have a comment explaining where the HTML came from and why it is safe.
- **URLs.** React does not stop every dangerous URL. An `href` built from user input could hold a `javascript:` URL. Recent React versions warn about or block these, but do not rely on that. Validate that user-supplied URLs use `http:` or `https:`.
- **Direct DOM access.** Code that uses a ref and sets `innerHTML`, or a third-party library that does, bypasses React entirely.

### Trusted content versus untrusted code

Hoist has two very different kinds of input that both look like "code".

**MDX lesson content** compiles to JavaScript and runs with full privileges in the host page. That is acceptable only because it lives in the repository, goes through code review, and passes `validate:content` at build time. It is trusted the same way application code is trusted. The rule that follows: never compile MDX from users at runtime. If Hoist ever adds user-written notes, they must be plain text or a restricted markdown rendered through a sanitizer, not MDX.

**Learner code** is untrusted, always. It may come from a shared playground link written by anyone. It must never execute in the host page, and nothing derived from it (file names, console output, error messages) should be rendered as HTML in the host. Console output that contains `<b>` should show the characters `<b>`.

## Content-Security-Policy

**Content-Security-Policy** (CSP) is a response header (or a `<meta>` tag) that tells the browser which sources of scripts, styles, images, connections and other resources a page may use. It is a second line of defense: if an XSS bug slips through, a strict CSP can stop the injected script from running or from sending data anywhere.

The directives you will use most:

| Directive | Controls |
|---|---|
| `default-src` | Fallback for most fetch directives not listed explicitly |
| `script-src` | Where scripts may load from, and whether inline scripts and `eval` may run |
| `connect-src` | Destinations for `fetch`, XHR, WebSocket and EventSource |
| `img-src`, `style-src`, `font-src`, `media-src` | Their respective resource types |
| `form-action` | Where forms may submit |
| `frame-ancestors` | Who may embed this page (header only, not `<meta>`) |

### Nonces and hashes

A strict `script-src` forbids inline scripts. Frameworks like Next.js need some inline script, so you allow specific ones in one of two ways:

- **Nonce.** The server generates a fresh random value for each response, puts it in the header (`script-src 'nonce-abc123'`) and on each allowed `<script nonce="abc123">`. An attacker who injects a script cannot guess the nonce. Nonces require per-request rendering, which conflicts with fully static pages.
- **Hash.** The header lists the hash of each allowed inline script's exact contents. This works for static pages but breaks whenever the script changes by a single character.

### Inside the Hoist sandbox

For the dom and canvas preview, the spec calls for a strict CSP that blocks all network access. A policy along these lines fits:

```
default-src 'none'; script-src 'unsafe-inline' blob:; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'
```

`'unsafe-inline'` looks alarming, but inside the sandbox the whole point is to run the learner's inline code. The protection here comes from the sandbox's opaque origin and the absence of any network destination, not from limiting which scripts run. `blob:` is there because the module linker rewrites imports to blob URLs. `connect-src 'none'` is what makes the mock `fetch` the only `fetch` that works.

Two subtleties to verify with tests rather than assume. First, a `srcdoc` iframe inherits the embedding page's policy in current browsers, and any `<meta>` policy you add inside it is enforced in addition. Policies combine so that a resource must pass all of them; they only get stricter. If the host page uses nonces, inline scripts in the frame may be blocked by the inherited policy. Second, a `<meta>` CSP only applies to content that appears after it in the document, so it must come first in `<head>`.

### Rolling out a policy

A wrong CSP breaks the site. Deploy it first with the `Content-Security-Policy-Report-Only` header, which reports violations without blocking anything. (Report-only works only as a header, not in `<meta>`.) Collect reports, fix the legitimate violations, then switch to enforcing.

## The iframe sandbox attribute

`<iframe sandbox>` with no value applies every restriction: no scripts, no forms, no popups, no top-level navigation, no modal dialogs, and an **opaque origin**. An opaque origin is a unique origin that matches nothing, not even itself on a reload. The frame cannot read the parent's cookies, storage or DOM, and its requests are treated as cross-origin to everything.

Each token you add lifts one restriction. Hoist uses `sandbox="allow-scripts"` only. As a side benefit, leaving out `allow-modals` means `alert`, `prompt` and `confirm` simply do not work, which matches the spec.

The one combination you must never use for untrusted content is **`allow-scripts` together with `allow-same-origin`** on a frame whose content is same-origin with the parent. With both, the frame's script runs with the parent's origin. It can reach `parent.document`, find its own `<iframe>` element, remove the `sandbox` attribute, and reload itself unsandboxed. The sandbox becomes decoration. The spec's "never `allow-same-origin`" rule exists for exactly this reason.

## Cookies

Hoist keeps a server-side session id in a cookie. Three attributes decide how safe that is:

- **`HttpOnly`** hides the cookie from `document.cookie`. XSS can still make requests that carry the cookie, but it cannot read and steal the value.
- **`Secure`** sends the cookie only over HTTPS. Browsers differ on whether they accept `Secure` cookies over plain `http://localhost`, so check how your framework sets the flag in development and test the login flow in each browser you support.
- **`SameSite`** controls whether the cookie is sent on requests that come from another site.

Hoist uses `SameSite=Lax`. With Lax, the cookie is sent on same-site requests and on cross-site top-level navigations that use a safe method such as GET (clicking a link to Hoist from elsewhere keeps you logged in). It is not sent on cross-site POST requests, cross-site `fetch` or XHR, or cross-site subresources like images and iframes.

What Lax does **not** stop:

- **GET requests with side effects.** A cross-site link to `GET /api/logout` would carry the cookie. Never change state on GET.
- **Same-site attacks.** "Site" means registrable domain, so `evil.example.com` and `hoist.example.com` are same-site. A compromised sibling subdomain is inside the fence.
- **XSS.** Script running on your own origin is same-site by definition.

## CSRF and the Origin check

**Cross-site request forgery** (CSRF) tricks a logged-in user's browser into sending a request the user did not intend, with their cookie attached. SameSite=Lax blocks the classic cross-site form POST, but the spec adds a second, independent layer: check the `Origin` header on every mutation.

Browsers send `Origin` on cross-origin requests and on same-origin requests with methods other than GET and HEAD. A mutation handler should require it to equal the app's own origin exactly, and reject the request when it is missing or different.

*Illustrative sketch, not code from the repository.*

```ts
const APP_ORIGIN = process.env.APP_ORIGIN ?? "http://localhost:3000";

export function assertSameOrigin(req: Request): void {
  if (req.method === "GET" || req.method === "HEAD") return;
  const origin = req.headers.get("origin");
  if (origin !== APP_ORIGIN) {
    throw new HttpError(403, "bad_origin");
  }
}

class HttpError extends Error {
  constructor(readonly status: number, readonly code: string) {
    super(code);
  }
}
```

Requiring `Content-Type: application/json` on mutations adds one more layer: a cross-origin request with that content type needs a CORS preflight, which your server will not approve. Note that requests from Hoist's opaque-origin sandbox carry `Origin: null`, so this check also rejects them, which is what you want.

## Session management

A **session** is the server's record that a particular browser is logged in. Hoist stores sessions server-side in the `sessions` table, and the cookie holds only an opaque id.

- **Generate ids from a cryptographically secure source** with enough randomness that guessing is hopeless (at least 128 bits). Use `crypto.randomBytes` or `crypto.getRandomValues`, never `Math.random`.
- **Consider storing a hash of the id**, not the id itself. A leaked database backup then does not hand out live sessions.
- **Rotate on login.** Issue a brand new session id when a user logs in, and when privilege changes. This defeats **session fixation**, where an attacker plants a known id before the victim logs in.
- **Expire.** Every row has `expires_at`. Check it on every request. Decide whether expiry slides with activity, and write that in `DECISIONS.md`.
- **Logout deletes the row.** Clearing the cookie alone is not enough; a copied cookie would still work. On password change or reset, delete all of that user's sessions except, optionally, the current one.

## Password storage

Store passwords with a slow, salted, memory-hard function designed for passwords. Hoist uses **argon2id**.

- **Salted** means each hash includes a unique random value, so identical passwords produce different hashes and precomputed tables are useless. Argon2 libraries generate and embed the salt for you.
- **Memory-hard** means each guess needs a significant amount of memory, which makes large-scale guessing on GPUs and custom hardware expensive.
- **Never roll your own.** Do not invent a scheme from SHA-256 and a salt. Use a maintained library, start from its recommended parameters, and tune them so a hash takes a noticeable but acceptable time on your server.

The spec's 10-character minimum and common-password list reflect current thinking: length matters more than composition rules, and blocking the most common passwords stops the cheapest attacks. Do not add rules like "must contain a symbol"; they push users toward predictable patterns.

## Password reset tokens

A reset link is a temporary password. Treat it that way.

1. **Random.** Generate at least 32 bytes from a secure source and encode them for the URL.
2. **Stored hashed.** Save only a hash of the token (`password_resets.token_hash`). Because the token is long and random, a fast hash such as SHA-256 is fine here; slow hashing exists to protect low-entropy human passwords.
3. **Single-use.** Set `used_at` when it is redeemed and reject any token that already has one.
4. **Short expiry.** Minutes to an hour or so, not days. Record the choice.
5. **Silent about accounts.** `reset-request` returns the same response whether or not the email exists, and should take roughly the same time. Otherwise the endpoint tells attackers which emails have accounts.
6. **Invalidate sessions** after a successful reset, as above.

## Rate limiting auth routes

Login, sign-up and reset endpoints are where attackers guess. Limit them in two dimensions:

- **Per IP**, to slow one machine trying many accounts.
- **Per account**, to slow many machines trying one account.

Prefer growing delays over hard lockouts. A hard lockout after a few failures lets an attacker lock any user out on purpose.

For storage, Hoist runs as one Node process with one SQLite file. An **in-memory** counter (a `Map` with expiring entries) is simple and fast, but it resets on every restart and would not be shared if you ever ran two processes. A **SQLite table** survives restarts and works across processes on the same machine, at the cost of a write per attempt. For a single-server deployment, in-memory is a reasonable start; log the decision and the condition that would change it, such as moving to multiple instances. Behind a proxy, make sure you read the client IP from the header your proxy sets, and only trust that header from the proxy itself.

## Validate at every boundary

A **trust boundary** is any point where data enters your code from somewhere you do not control. Validate there, with a schema, and reject anything that does not match. Hoist uses Zod, so one schema gives both the runtime check and the TypeScript type.

Hoist's boundaries include:

- every API request body (the spec requires this);
- every `postMessage` from the sandbox, including its protocol version;
- data read back from IndexedDB, which may be from an older app version or edited by hand;
- the decoded playground share link from the URL fragment;
- content files, checked at build time by the content validator.

Parse, do not just check: let the schema produce the typed value and use only that value afterward.

## Dependency risk

Your dependencies run with your privileges. A compromised or abandoned package is a direct path into your app or your build machine. Keep the dependency list short, commit the lockfile, review what a new package pulls in before adding it, and run an audit in CI. Be especially careful with install scripts, which run arbitrary code on every developer's machine. [Dependency management and upgrades](../05-delivery/03-dependency-management.md) covers the process side.

## Where this goes next

Everything above is general. The [next chapter](03-threat-modelling-the-sandbox.md) applies it to the most security-sensitive part of Hoist, the code sandbox, step by step.

## Key takeaways

- React escapes text by default; XSS comes back through `dangerouslySetInnerHTML`, unvalidated URLs and direct DOM writes. MDX is trusted repo content; learner code and anything derived from it is never trusted.
- CSP is a second line of defense. Inside Hoist's sandbox, `connect-src 'none'` and an opaque origin do the work, and policies only ever combine to become stricter.
- Never combine `allow-scripts` with `allow-same-origin` for untrusted same-origin content; together they let the frame remove its own sandbox.
- SameSite=Lax blocks cross-site POSTs but not side effects on GET, same-site attackers or XSS, so add an Origin check on every mutation.
- Sessions rotate on login and die on logout; passwords use argon2id; reset tokens are random, hashed, single-use and short-lived; auth routes are rate-limited per IP and per account.

## Try it

Take any login flow you have access to in a development environment. Using only the browser's DevTools, record: the session cookie's flags; whether the session id changes when you log in; whether an old cookie value still works after you log out (paste it back in with DevTools); whether the password reset form responds differently for a registered and an unregistered email; and whether a POST with a missing or wrong `Origin` header succeeds (use `curl`). Write each finding as a one-line pass or fail with a suggested fix.

## Senior signals

- In review, they ask "where does this string come from?" for every value rendered as HTML, used as a URL, or passed across a frame, and they block the change until the answer is a validated source.
- They roll out security headers like CSP in report-only mode first, watch the reports, and only then enforce, with a test that proves the policy blocks what it should.
- They write automated tests for security properties (logout invalidates the session row, reset tokens cannot be reused, mutations without a matching Origin are rejected) instead of relying on a one-off manual check.

---

Next: [Threat modelling the Hoist sandbox](03-threat-modelling-the-sandbox.md)
