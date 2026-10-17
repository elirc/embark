# Secrets, keys and configuration

> **Reading time:** 22 minutes
> **Prerequisites:** [Security fundamentals for web engineers](02-web-security-fundamentals.md), [Feature flags and gating](../05-delivery/04-feature-flags-and-gating.md)
> **Summary:** Separate configuration from code, keep secrets out of bundles, logs and repositories, validate configuration at startup, and design so a leaked key can be rotated in minutes.

Some of the worst failures in software come from a handful of characters: a flag set wrong on one server, an API key pasted into a commit, a test switch copied into a production deploy script. The code involved is often a single line that reads a variable, but the damage can be an outage or every customer's data in someone else's hands.

The reason is that configuration and secrets sit outside the normal safety net. Code goes through review, tests and a build. A value typed into a hosting dashboard often goes through nothing. So the defence is mostly structural: a clear split between constants, configuration and secrets; a small configuration surface that is validated before the server takes traffic; and a practised rotation, so a leak becomes a ten-minute task instead of a crisis. Hoist is the example throughout: an application that needs almost no secrets, with a clear view of where its first ones will come from.

The chapter stays at the level of one application team. Secrets shared across many services, workload identity and service-to-service credentials are in [Security and multi-tenancy at scale](../08-system-design/11-security-and-multi-tenancy.md). Cookies and password hashing are in [Security fundamentals for web engineers](02-web-security-fundamentals.md).

## Constants, configuration and secrets

Every value your program depends on belongs to one of three groups. Putting a value in the wrong group is the root of most of the problems in this chapter.

- A **constant** is a value that is the same in every deployment and changes only when the code changes. It belongs in the source code or in a checked-in data file, and it goes through code review.
- **Configuration** is a value that differs between deployments of the same code: development, a test run, staging, production. It belongs in the environment of the running process, not in the code.
- A **secret** is a value that grants power to whoever reads it: a key that lets you call a paid API, a password to a database, a key that signs tokens. It is configuration too, but with stricter rules about where it is stored, who can read it and how it is replaced.

Three questions sort any value:

1. Would changing it need a code review? If yes, it is a constant.
2. Does it differ between deployments of the same build? If yes, it is configuration.
3. Could someone who reads it do something they otherwise could not? If yes, it is a secret.

| Group | Hoist example | Where it lives | Who may read it | How it changes |
|---|---|---|---|---|
| Constant | `SESSION_DAYS = 30` and `RESET_TOKEN_MS` (one hour) in `lib/auth/accounts.ts` | Source code | Anyone with the repository | Pull request and deploy |
| Constant (product data) | Plan name, price, currency and refund window in `config/pricing.json` | Checked-in file, validated by `lib/billing/config.ts` | Anyone with the repository | Pull request and deploy |
| Configuration | `HOIST_DB_PATH`, `HOIST_PUBLIC_URL`, `BILLING_ENABLED` | The process environment | The team that runs the deployment | Change the environment and restart (or rebuild, see below) |
| Secret | None today. A payment provider's API key would be the first | A secret manager, injected at run time | Only the process that uses it, plus a small group of people | Rotate on a schedule, and at once on any suspected leak |

`config/pricing.json` looks like configuration, because it sits in a folder called `config`. But the price is the same on every deployment of a given version, and a person should review any change to it, so it is a constant in its own file. `lib/billing/config.ts` parses it with a Zod schema at import time and throws `config/pricing.json is invalid: ...` on a bad currency code or a negative price. Configuration deserves exactly that treatment, and often does not get it.

The mistakes go both ways. A constant moved into the environment "so we can change it without a deploy" becomes a value nobody reviews or tests. A secret kept as a constant ends up in every clone, fork and backup of the repository, for good.

## Hoist's configuration surface

The fastest way to find an application's real configuration surface is not to read its documentation. It is to search the code for every place it reads the environment. In Hoist that means searching `lib/`, `app/`, `components/` and `next.config.ts` for `process.env`. Leaving out the variables that only tests and scripts read (`PLAYWRIGHT_BASE_URL`, `PORT`, `CI`, `HOIST_PERF_NETWORK` and others), this is what the running application reads:

| Variable | Read in | When it takes effect | Default when unset |
|---|---|---|---|
| `NODE_ENV` | Many places, including `lib/auth/api.ts` (the `Secure` cookie flag), `lib/content/loader.ts` and `next.config.ts` (CSP and HSTS) | Set by Next.js: `development` under `next dev`, `production` for other commands | Set for you |
| `HOIST_DB_PATH` | `lib/db/client.ts` | Server start | `data/hoist.db` |
| `HOIST_PUBLIC_URL` | `lib/auth/request.ts` (`expectedOrigin`), `app/certificates/[id]/page.tsx` | Each request | The request's own scheme and `Host` header |
| `HOIST_DEV_HARNESS` | `app/dev/*/page.tsx`, `app/review/page.tsx`, `lib/mail/index.ts` | Build time for static pages such as `/review`, run time elsewhere | Off |
| `BILLING_ENABLED` | `lib/access/flags.ts` | Build time for static pages, run time for dynamic ones | Off: all content open |
| `BILLING_PROVIDER` | `lib/billing/provider.ts` | Each call to `getBillingProvider` | The "not configured" provider |
| `HOIST_MAILER` | `lib/mail/index.ts` | Each call to `getMailer` | In production, a mailer that drops messages |
| `HOIST_DIST_DIR` | `next.config.ts` | Build and start | `.next` |
| `NEXT_PUBLIC_ENABLE_SW` | `lib/offline/register.ts` | Build time, inlined into browser code | Off in development; production always registers the worker |
| `NEXT_PUBLIC_HOIST_DEV_HARNESS` | `lib/editor/test-hook.ts` | Build time, inlined into browser code | Off |

Ten variables, and none required. The README's "Environment variables" section opens with "None are required. Everything below has a safe default." That is a good property: a new developer can clone the repository and run `npm run dev` without asking anyone for anything.

### Passing the environment in

Look at how several of these functions are declared:

```ts
// lib/access/flags.ts
export function isBillingEnabled(env: Env = process.env): boolean {
  return env.BILLING_ENABLED === "true";
}
```

`getBillingProvider` in `lib/billing/provider.ts`, and `getMailer` and `devMailEnabled` in `lib/mail/index.ts`, follow the same pattern: the environment is a parameter whose default is the real one. Production code calls them with no argument. Tests pass a plain object instead, as `tests/unit/auth-helpers.test.ts` does:

```ts
expect(devMailEnabled({ NODE_ENV: "production", HOIST_DEV_HARNESS: "1" })).toBe(true);
expect(getMailer({ NODE_ENV: "production" })).toBeInstanceOf(NullMailer);
```

This is dependency injection in its smallest form. The test does not have to set `process.env`, restore it in a `finally` block (as some tests in `tests/unit/access-entitlement.test.ts` do), or worry that another test sees the change. [Writing testable code](../03-quality/03-writing-testable-code.md) covers the general idea.

### What is missing: one place that reads and checks it all

The weakness of Hoist's surface is that it is spread out. Each module reads its variables when it needs them and decides for itself what a bad value means. Two examples show the cost.

`HOIST_PUBLIC_URL` is parsed in two places, `lib/auth/request.ts` and `app/certificates/[id]/page.tsx`. Both catch the error from `new URL(...)` on a malformed value and fall back to the request's `Host` header. So if an operator sets `HOIST_PUBLIC_URL=hoist.example.com`, with no scheme, nothing complains. The server goes back to trusting a header the client controls: the host-header poisoning risk the variable exists to prevent. `DECISIONS.md` ("Password reset and mail") is explicit that production must set it, "or the link would follow the request's Host header". A typo turns a security setting off without a single log line.

`BILLING_ENABLED` is handled better. `lib/access/flags.ts` accepts only the exact string `"true"`, and its comment explains why `z.coerce.boolean()` is not used: it reads `"false"` as true. But a typo such as `ture` still quietly means "off" rather than stopping the server.

The fix is to read every variable once, in one module, validate it with a schema, and refuse to start on a bad value. [Feature flags and gating](../05-delivery/04-feature-flags-and-gating.md#read-configuration-once-validate-it-fail-loudly) walks through that pattern with a Zod sketch, so it is not repeated here. The "Try it" exercise at the end of this chapter asks you to extend it to Hoist's whole surface.

## The client bundle boundary

A Next.js application is two programs built from one source tree: a server program and a browser program. Anything in the browser program is public, because anyone can open the developer tools and read it.

The rule, from Next's own guide (`node_modules/next/dist/docs/01-app/02-guides/environment-variables.md`), is this. By default, environment variables are available only on the server. A variable whose name starts with `NEXT_PUBLIC_` is different: during `next build`, Next replaces every reference to `process.env.NEXT_PUBLIC_...` in the code with the literal value from the build environment. The value is **inlined**: copied into the JavaScript files as a fixed string.

Three consequences follow, and each one has caught real teams.

**Anything with the prefix is public.** Never put a secret in a `NEXT_PUBLIC_` variable, even for a moment. If a value must stay secret, the browser must never need it. Call a route handler that uses it on the server instead.

**The value is frozen at build time.** Changing a `NEXT_PUBLIC_` variable on the server after the build does nothing, because the browser code already contains the old value. The guide warns that if you build one image and deploy it to several environments, every `NEXT_PUBLIC_` value is whatever it was during the build. This is why `DECISIONS.md` ("Full end-to-end run") says `NEXT_PUBLIC_HOIST_DEV_HARNESS=1` must never be set for a public build: removing it from the server's environment later would not remove the editor test hook from the shipped JavaScript.

**Only direct references are inlined.** The guide states that a dynamic lookup such as `process.env[name]`, or a read through a copy such as `const env = process.env; env.NEXT_PUBLIC_X`, is not replaced. This interacts with the "pass the environment in" pattern above. A function declared as `f(env = process.env)` that then reads `env.NEXT_PUBLIC_X` would work on the server and read `undefined` in the browser, with no error. Hoist avoids the trap. `editorTestHookEnabled` in `lib/editor/test-hook.ts` takes each value as its own parameter, with a direct reference as the default:

```ts
export function editorTestHookEnabled(
  nodeEnv: string | undefined = process.env.NODE_ENV,
  harness: string | undefined = process.env.NEXT_PUBLIC_HOIST_DEV_HARNESS,
): boolean {
  return nodeEnv !== "production" || harness === "1";
}
```

The function is still testable with fake values, and the default is a plain reference that the build can replace. `readRegisterEnv` in `lib/offline/register.ts` reads `process.env.NEXT_PUBLIC_ENABLE_SW` directly for the same reason.

### Server variables can be frozen too

Build-time freezing is not limited to the prefix. A page that Next renders to static HTML during the build reads server variables during the build, and the result is saved. The comment at the top of `lib/access/flags.ts` says so ("Static pages read it at build time"), and the README's "Enabling billing later" steps say to set `BILLING_ENABLED=true` "and rebuild". `DECISIONS.md` records the same for `HOIST_DEV_HARNESS` and the static `/review` page. When you document a variable, say whether it is read at build time, at start, or per request: the column people most often get wrong.

### Keeping server code on the server

The prefix rule protects variables. A second guard protects modules: a file that starts with `import "server-only"` makes the build fail if any browser code imports it. Hoist uses it in `lib/access/server.ts`, `lib/auth/api.ts`, `lib/progress/server.ts` and others. `lib/db/client.ts` deliberately does not, and its header comment says why: `tsx` scripts such as `npm run db:migrate` import it outside Next. When Hoist gains its first secret, the module that reads it should carry the guard, so a careless import from a client component becomes a build error rather than a leak.

### Checking what actually shipped

You do not have to trust your reading of the code. After a production build, search the browser output for the value itself.

*Illustrative sketch:* put a unique marker in the variable, build, then search the browser files.

```sh
grep -rl "marker-7f3a" .next/static
```

If the marker appears, the value reached the browser. Do this once for every new server-only variable.

## Dangerous defaults and failing closed

When a check cannot get the information it needs, it has to pick a side. **Failing closed** means picking the restrictive side: deny access, refuse to start, send nothing. **Failing open** means picking the permissive side: allow, continue, trust. Neither is always right, but the choice must be deliberate. For anything that protects accounts or money, the answer is almost always closed.

Hoist's configuration has examples of both, and one value that is dangerous even when it is set on purpose.

| Variable | What a missing or unexpected value does | Open or closed | Why |
|---|---|---|---|
| `BILLING_ENABLED` | Content stays open | Open, on purpose | `SPEC.md` (5.17) makes open the documented default |
| `BILLING_PROVIDER` | An unknown name logs a warning and falls back to "not configured" | Closed | No checkout can start with a provider nobody wrote |
| `HOIST_MAILER` | Production uses `NullMailer`, which logs that a message was dropped, without the link | Closed | A reset link in production logs would let anyone who reads the logs take over an account (`lib/mail/index.ts`) |
| `HOIST_PUBLIC_URL` | Trusts the request's `Host` header | Open | The README says "Set it in production"; a candidate for a startup check |
| Billing override cookie | Ignored unless `NODE_ENV` is exactly `development` or `test` | Closed | A production paywall bypass is not worth a test convenience |

### The harness switch

`HOIST_DEV_HARNESS=1` turns on the `/dev/*` pages and the `GET /api/dev/outbox` route in a production build (`app/api/dev/outbox/route.ts`). The outbox returns the last email sent to any address you name, which is how the end-to-end tests follow a reset link. On a public server, anyone could request a reset link for any account and then fetch it. `DECISIONS.md` puts it in bold: "Never set `HOIST_DEV_HARNESS=1` on a public deployment: the outbox would hand out reset links."

This variable is not a secret: its value is `1`, and anyone may know it. It is dangerous because of what it switches on. "Is this a secret?" and "is this dangerous?" are separate questions.

`HOIST_MAILER=console` has a similar edge. It makes production print every outgoing email, reset links included, to the server console, which turns the log store into a store of one-hour account takeover tokens. It is useful for debugging mail on a private server and should never stay on.

### Allow-lists beat deny-lists

Compare two checks in Hoist:

```ts
// lib/access/flags.ts
export function billingOverrideAllowed(env: Env = process.env): boolean {
  return env.NODE_ENV === "development" || env.NODE_ENV === "test";
}

// lib/mail/index.ts
export function devMailEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.NODE_ENV !== "production" || env.HOIST_DEV_HARNESS === "1";
}
```

The first is an **allow-list**: it names the environments where the dangerous thing is allowed. The second is a **deny-list**: it names the one environment where it is not. Under `next dev`, and under a plain `next start` without the harness, they agree, because Next always sets `NODE_ENV`. But run the code from a custom script where `NODE_ENV` is unset, or is `staging`, and the first stays off while the second turns on. An allow-list fails closed on a missing or surprising value; a deny-list fails open. For the paywall the allow-list is clearly right, and the comment in `flags.ts` says the override is ignored "even with `HOIST_DEV_HARNESS=1`" for that reason.

### A startup guard

A warning in a README protects nobody at three in the morning. A check that refuses to start does. Next.js calls a `register` function exported from an `instrumentation.ts` file at the project root once when a server starts, and the function must finish before the server handles requests (`node_modules/next/dist/docs/01-app/02-guides/instrumentation.md`). Hoist has no such file today. One could hold a guard like this.

*Illustrative sketch, not code from the repository.*

```ts
// instrumentation.ts (does not exist in Hoist today)
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const publicUrl = process.env.HOIST_PUBLIC_URL;
  if (process.env.NODE_ENV === "production" && !publicUrl) {
    throw new Error("HOIST_PUBLIC_URL must be set in production.");
  }
  const host = publicUrl ? new URL(publicUrl).hostname : "localhost"; // throws on a malformed URL
  const isLocal = host === "localhost" || host === "127.0.0.1";
  if (!isLocal && process.env.HOIST_DEV_HARNESS === "1") {
    throw new Error("HOIST_DEV_HARNESS=1 is not allowed on a public host.");
  }
}
```

A public deploy with the harness on, or with no public URL, would stop loudly before its first request. The README's production end-to-end run would stop too, because it sets the harness but not `HOIST_PUBLIC_URL`. Adding `HOIST_PUBLIC_URL=http://localhost:3200` to its `npm run start` line satisfies the guard, and that is a fair price: even a test deployment then states its own origin.

## Designing to need few secrets

The safest secret is one you never had to create. Before asking "where do we store this key?", ask "can we change the design so this key does not exist?" Hoist is a good study.

**Sessions.** `createSession` in `lib/auth/accounts.ts` makes a 32-byte random token with `randomToken()` from `lib/auth/tokens.ts`, puts the token in the learner's cookie, and stores only its SHA-256 hash as the session id. `validateSession` hashes the cookie value and looks the hash up. The server never stores anything that could be replayed: a copy of the database gives an attacker hashes of random tokens, which are useless. And because the token is random rather than signed, there is no signing key.

**Password resets.** `createResetToken` stores the token's hash with a one-hour expiry. Same idea.

**Passwords.** `lib/auth/password.ts` stores argon2id hashes and nothing else. No extra server-side key is mixed into the hash (an extra key like that is sometimes called a **pepper**), so there is no key to protect.

**Mail and payments.** There is no mail provider yet, so no mail API key; `getMailer` returns a console or null mailer. There is no payment provider, so no payment key. The database is a local SQLite file, so there is no database password.

So, stated accurately: Hoist sets no long-lived secret of its own today. Its database is still sensitive, since it holds email addresses and password hashes, and must be protected like any personal data. But it is data, not a key.

There is one caveat. Hoist has two Server Action modules, `app/dashboard/actions.ts` and `app/review/actions.ts`. Next's data security guide (`node_modules/next/dist/docs/01-app/02-guides/data-security.md`) says Next generates a new private key at each build to encrypt values that Server Actions capture from surrounding code, and that `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` can set it when several server instances must share one. Hoist does not set it, so the key is regenerated per build and lives in the build output under `.next/server/`. Treat that folder as sensitive, and expect this to become a secret you manage the day Hoist runs several servers from separate builds.

### Why the design choice matters: an estimate

Many frameworks keep sessions in a cookie signed with a server key, instead of looking them up in a database. Suppose Hoist did, and the key leaked. What would rotation cost?

- Every cookie signed with the old key stays valid until the session expires, unless the server stops accepting the old key.
- Sessions last `SESSION_DAYS = 30` days (`lib/auth/accounts.ts`).
- To rotate without signing anyone out, the server must accept both keys for up to **30 days**, and during those 30 days the leaked key still works for an attacker.
- To close the hole at once, the server drops the old key, and **every signed-in learner is signed out together**.

With Hoist's real design there is no key to rotate. If session tokens were exposed, `deleteUserSessions` ends one learner's sessions, and deleting the rows of the `sessions` table ends everyone's: one statement, no deploy. The trade-off to choose for Hoist is to keep opaque, hashed tokens. They cost one indexed lookup per request (the `validateSession` join, two index searches, as [Databases for application engineers](07-databases-for-application-engineers.md) shows), and in exchange no key leak can force a choice between exposure and signing everyone out.

### The first real secret

The extension point in `lib/billing/provider.ts` names it. Its header comment describes a future provider in `lib/billing/stripe.ts`, and `getBillingProvider` keeps a commented-out case:

```ts
// case "stripe": return new StripeBillingProvider(env);
```

It already receives `env`, following the injection pattern. A real payment provider brings at least two secrets. One is an API key that lets Hoist create checkout sessions. The other is a **webhook signing secret**: a shared key the provider uses to sign each "payment succeeded" message, so Hoist can check that the message really came from the provider before it calls `setPlan(db, email, "pro")`. The second matters more. Without it, anyone who finds the webhook URL can grant themselves Pro. Plan the storage and rotation of both before writing the provider, not after.

## The secret lifecycle

A secret has a life with seven stages. Most leaks happen because one stage was never planned.

| Stage | What happens | What good looks like | Common failure |
|---|---|---|---|
| Generate | The key is created | Created by the provider or a secure random source (`randomBytes` in Node), with the least power that does the job: a restricted key, not an owner key | One all-powerful key shared by every system |
| Store | The key is kept somewhere | A **secret manager**: a service that stores secrets encrypted, controls who can read each one, and records every read | A shared document, a chat message, a `.env` file on a laptop |
| Distribute | The key reaches the process | Injected into the environment, or fetched from the manager, at start | Baked into a container image or committed to the repository |
| Use | The process calls with it | Read in one server-only module, never logged, never sent to the browser | Printed by a debug line, captured in an error report |
| Rotate | A new key replaces the old | Practised, with an overlap window, ideally under ten minutes | Never done, so the first rotation happens during an incident |
| Revoke | The old key stops working | Done at the issuer, after checking nothing still uses it | Forgotten, so the old key works for years |
| Audit | Someone checks who used what | The manager's read log and the provider's usage log are reviewed | No log exists, so after a leak nobody knows what the key was used for |

### Rotation with an overlap window

**Rotation** means replacing a secret with a new one. Done carelessly it causes an outage, because for a moment one part of the system has the new key while another still expects the old one. The way around that is an **overlap window**: a period in which both the old and the new key work.

How you get an overlap depends on which side of the key you are on.

**Keys you present**, such as Hoist's future payment API key. The provider checks them; Hoist sends them. Most providers let an account hold more than one active key. The steps:

1. Create a new key at the provider. Both keys now work.
2. Store the new key in the secret manager, then deploy or restart so the servers read it.
3. Watch the provider's dashboard until requests with the old key stop.
4. Revoke the old key at the provider.

**Keys you verify**, such as the webhook signing secret. The provider signs with it; Hoist checks. Here Hoist must accept both during the window:

1. Generate a new secret at the provider.
2. Deploy Hoist so it accepts a signature made with either secret.
3. Switch the provider to signing with the new secret.
4. Once no message signed with the old secret has arrived for longer than the provider's retry period, deploy Hoist accepting only the new one.

So the verifying code must accept two keys before you need it. That costs a few lines when you write the provider and saves an emergency deploy later.

*Illustrative sketch, not code from the repository.* It reuses `safeEqual` from `lib/auth/tokens.ts`; `computeSignature` stands in for whatever signature scheme the chosen provider defines.

```ts
// A match with any secret in the list is accepted.
function verifyWebhook(body: string, signature: string, secrets: string[]): boolean {
  return secrets.some((secret) => safeEqual(computeSignature(body, secret), signature));
}

// Read once at start: "new,old" during a rotation, "new" afterwards.
const webhookSecrets = (process.env.BILLING_WEBHOOK_SECRETS ?? "").split(",").filter(Boolean);
```

Write the procedure as a **runbook**, a step-by-step document anyone on call can follow, and rehearse it on a test account. An unpractised rotation usually finds a copy of the key nobody knew about. [Exercise 23: Write and rehearse a secrets rotation runbook](../07-practice/23-secrets-rotation-runbook.md) walks you through writing one for Hoist.

## Secrets in CI

Continuous integration (CI) runs code from many people, including code nobody has reviewed yet. That makes it one of the most exposed places a secret can be.

Hoist's workflow, `.github/workflows/ci.yml`, is a good starting point. It declares, at the top level:

```yaml
permissions:
  contents: read
```

On GitHub Actions, every job gets a short-lived token that can act on the repository. This line limits it to reading the code, so a compromised step, such as a dependency with a malicious install script, cannot use it to push commits or change releases. The file also uses no repository secrets: none of its three jobs (`ci`, `build` and `e2e`) contains a `secrets.` reference, and the end-to-end job writes its synthetic accounts to `data/ci.db`.

The best secret for CI is no secret. When one is needed, for example to deploy, these rules apply.

**Least privilege.** Give each secret only to the job that needs it, not to the whole workflow. GitHub's deployment environments can hold secrets that only a job naming that environment can read, optionally after a person approves the run. A deploy key belongs there, not in a repository-wide secret that every test run can read.

**Never print it.** CI systems hide the exact text of a known secret in their logs, but that masking is a convenience, not a guarantee. A secret that is base64-encoded, split or printed one character at a time is not recognised. Do not turn on shell tracing (`set -x`) in a step that has secrets in its environment, and do not print the environment to debug a failure.

**Pull requests from forks.** With the `pull_request` trigger, which Hoist uses, a pull request from a fork runs without the repository's secrets and with a read-only token. That is safe by default. The `pull_request_target` trigger is different: it runs in the context of the target repository, with its secrets. Never check out and run a fork's code in a `pull_request_target` workflow. Doing so hands your secrets to anyone who can open a pull request.

**Uploaded artifacts.** Hoist's `e2e` job uploads only `playwright-report/` and `test-results/` on failure. Never upload the whole workspace, which can contain credentials. `actions/checkout`, for example, writes the job's token into the repository's git configuration unless `persist-credentials: false` is set.

**Third-party actions.** Hoist uses `actions/checkout@v4`, `actions/setup-node@v4` and `actions/upload-artifact@v4`, pinned by version tag. Whoever controls an action can move a tag to different code. For any job that will see a secret, pin actions by full commit hash instead. [Dependency management](../05-delivery/03-dependency-management.md) covers the same supply-chain risk for packages.

## Leaks and response

Assume a secret will leak at some point, and know where it is most likely to happen.

| Where | How it happens | How to prevent it |
|---|---|---|
| Git history | A key committed, then "removed" in a later commit | Ignore `.env` files; scan commits before they are pushed |
| Logs | A debug line prints a request, a config object or a URL with a token in it | Never log whole objects in auth or billing code; log what happened, not the values, as `NullMailer` does |
| Error reports | An error-tracking tool captures request headers, local variables or the environment | Configure the tool to drop headers such as `Cookie` and `Authorization`; review a sample report |
| Client bundles | A secret read from a `NEXT_PUBLIC_` variable, or a server module imported into client code | No secrets with the prefix; `import "server-only"`; search the build output |
| URLs | A token in a query string is kept in browser history and server access logs, and can be sent in the `Referer` header | Short expiry and single use; a strict referrer policy |
| Screenshots and screen sharing | A terminal or dashboard showing a key during a demo or in a bug report | Close the secrets page before sharing; redact before posting |

Hoist's reset links carry the token in the URL (`/login/reset?token=...`, built in `app/api/auth/reset-request/route.ts`), which is normal for emailed links. The mitigations are in place. The token is single use and expires in an hour, and `next.config.ts` sends `Referrer-Policy: strict-origin-when-cross-origin`, so if the learner follows a link from that page to another site, the other site receives only Hoist's origin, not the full URL with the token.

### When a secret leaks: rotate first

The order of the response matters more than its speed.

1. **Revoke or rotate the secret now.** Do this before you investigate, before you clean up, before you write a message. A leaked key stays dangerous until the issuer stops accepting it.
2. **Check what it was used for.** Read the provider's usage log and your own access logs for the period since the leak.
3. **Remove the copy that leaked**, from the log store, the ticket or the commit.
4. **Find out how it got there** and fix that, in a blameless review ([Incident response and postmortems](../05-delivery/05-incident-response-and-postmortems.md)).

Teams often swap steps 1 and 3 when the leak is in git. Rewriting history does not make a committed key secret again: every clone made since the push still has it, and so do forks, CI caches, the host's own caches, and any scanner that read a public repository in the meantime. Rewriting history can stop the key spreading further, but only after revoking it, never instead.

### Secret scanning

**Secret scanning** means automatically searching code for strings that look like credentials. Run it in two places: in a pre-commit hook on the developer's machine, and on the server for every push, to catch what slipped past the first. Keys with a recognisable vendor prefix make scanners more reliable. Hoist's repository configures no scanner in its own files today: `.github/` holds only `workflows/ci.yml`. Whether the hosting provider scans pushes is a repository setting, so check it there rather than assume.

## Local development

Developers need configuration on their own machines too, and that is where `.env` files come in. According to Next's guide, Next loads `.env` files from the project root into `process.env` and takes the first value it finds in this order: the real environment, then `.env.$(NODE_ENV).local`, `.env.local` (skipped when `NODE_ENV` is `test`), `.env.$(NODE_ENV)`, and finally `.env`.

Hoist's `.gitignore` has these lines:

```gitignore
# env files
.env
.env.*
!.env.example
```

Every `.env` file is ignored except `.env.example`, which may be committed. By convention the example lists every variable with a placeholder or a safe value, so a new developer knows what exists without seeing anyone's real values. Hoist has no `.env.example` file today, and does not need one yet: no variable is required, and the README's table documents them all. The day the first secret arrives, add the example file, with the variable's name and an empty value, in the same pull request. The same `.gitignore` also ignores `*.pem`, which keeps private key files from being committed by accident.

A few habits keep local secrets from spreading:

- Use the provider's test mode and a personal test key for local work. Never put a production key on a laptop.
- Share a secret through the secret manager or a password manager, never in chat or email, where it stays searchable for years.
- When someone leaves the team, rotate every secret they could read. A secret manager's read log tells you which ones those are.

## Further reading

- *The Twelve-Factor App*, by Adam Wiggins, especially the factor on storing configuration in the environment.
- *Secrets Management Cheat Sheet*, in the OWASP Cheat Sheet Series, by the OWASP Foundation.
- *How to use environment variables in Next.js* and *Data Security*, in the Next.js documentation by Vercel (a copy ships in `node_modules/next/dist/docs/`).
- *Security hardening for GitHub Actions*, in the GitHub documentation, by GitHub.

## Key takeaways

- Sort every value into constant, configuration or secret with three questions: does changing it need review, does it differ between deployments, and does reading it grant power. Each group has a different home and a different change process.
- Read configuration in one place, validate it at startup, and refuse to start on a bad value; a malformed `HOIST_PUBLIC_URL` quietly falling back to the `Host` header shows the cost of not doing so.
- Anything prefixed `NEXT_PUBLIC_` is copied into browser code at build time, so it is public and frozen; server variables read by statically rendered pages are frozen too, so document when each variable is read.
- Decide for each value whether it fails open or closed, prefer allow-lists to deny-lists for dangerous switches, and guard values like `HOIST_DEV_HARNESS`, which are dangerous without being secret, with a check that refuses to start.
- Design to need few secrets (Hoist stores hashes of tokens and passwords and holds no long-lived key of its own); for the secrets you do need, plan every stage of the lifecycle, keep CI free of secrets where you can, and rotate first when anything leaks.

## Try it

Allow about forty-five minutes.

1. Search `lib/`, `app/`, `components/` and `next.config.ts` for `process.env` and list every variable the running application reads. Compare your list with the README's "Environment variables" table and note any differences.
2. For each variable, record: constant, configuration or secret; read at build time, at start or per request; and whether it reaches the browser bundle.
3. Write a Zod schema that validates the server-side variables at startup, extending the sketch in [Feature flags and gating](../05-delivery/04-feature-flags-and-gating.md#read-configuration-once-validate-it-fail-loudly). Use exact enums, require `HOIST_PUBLIC_URL` to parse as a URL with a scheme when `NODE_ENV` is `production`, and reject `HOIST_DEV_HARNESS=1` with a public URL that is not local. Keep it outside the repository: it is an illustrative sketch, not a change to Hoist.
4. Write three unit tests that pass fake environment objects: a valid production setup, a malformed `HOIST_PUBLIC_URL`, and the harness on with a public host.
5. In two sentences, say which of Hoist's current variables your startup check should refuse and which should only produce a warning, and why.

## Senior signals

- When a new environment variable appears in a pull request, they ask whether it is a constant, configuration or a secret, when it is read, whether it reaches the browser, and what a missing or misspelled value does.
- They prefer designs that remove a secret over designs that store it well, and when a secret cannot be avoided they write the rotation runbook and the two-key verification code before the first deploy.
- When a secret leaks, they revoke it before anything else, and they treat history rewriting, log cleanup and the blameless review as follow-ups, not substitutes.

---

Next: [Containers and orchestration for app engineers](11-containers-and-orchestration-basics.md)
