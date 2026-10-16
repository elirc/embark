# Resilience patterns

> **Reading time:** 17 minutes
> **Prerequisites:** [Offline and resilience](../04-systems/05-offline-and-resilience.md), [Asynchronous work: queues, workers and the outbox](05-asynchronous-work.md), [Error handling as design](../02-design/05-error-handling-as-design.md)
> **Summary:** Timeouts, retries with backoff and jitter, circuit breakers, bulkheads, load shedding and graceful degradation, and how Hoist keeps teaching when parts of it fail.

[Offline and resilience](../04-systems/05-offline-and-resilience.md) covers the dramatic failure: the learner's network is gone. This chapter covers the quieter, more common ones. The database is locked for eight seconds. The email provider answers, but only after 40 seconds. A deploy restarts the server and every open tab retries at once. Nothing is fully down, and yet the app feels broken.

**Resilience** is the ability of a system to keep doing its most important work while some of its parts fail. It comes from a handful of small patterns applied at every boundary where one part calls another, and from deciding in advance which features matter most.

## Partial failure and why slow is worse than down

A **partial failure** is a failure of one part of a system while the rest keeps running. Once your app calls a database, a mail provider and a CDN, some calls succeed and some do not, and the caller often cannot tell which.

The most dangerous partial failure is a dependency that is slow, not one that is down. A dependency that is down usually refuses the connection in milliseconds; the caller handles the error and moves on. A slow one accepts the request and holds it, and while it does, the caller holds whatever it allocated: a database connection, memory, a socket, the user's patience.

Here is the arithmetic. Suppose a future Hoist on Postgres has a pool of 10 database connections, and a typical request holds one for 20 ms. These numbers are estimates for illustration.

- Normal capacity: 10 connections ÷ 0.02 s per request = 500 requests per second.
- Now a code path holds its connection while it waits for the mail provider, and the provider takes 30 s to answer.
- Ten such requests fill the pool. Once full, it serves 10 ÷ 30 s ≈ 0.33 requests per second.

A third of a request per second, down from 500, and every route that needs the database queues behind those 10. One slow dependency has taken down pages that never send email. Had the provider been down instead, each call would have failed at once and the pool would never have filled.

Hoist designs for this on the client. On a signed-in page load, `bootAccount()` in `lib/progress/sync.ts` asks the server who is signed in before the page reads saved code. If the request fails at once because the device is offline, the device copy is shown straight away. If the server is slow, the page waits no longer than `BOOT_READ_GATE_MS`, which is 4 seconds. Down costs nothing; slow costs at most four seconds. That cap is the first pattern.

## Timeouts everywhere

A **timeout** is the longest a caller will wait for an answer before giving up. Every call that crosses a process or network boundary needs one, and you should choose it rather than inherit a library default.

### Timeout budgets across a call chain

When calls nest, their timeouts must nest too. A **deadline** is the time by which the whole operation must finish, and a **timeout budget** is how that time is shared out along the chain. The rule: each inner timeout is shorter than the timeout of whoever waits for it, with room left to report the result. If the browser gives up after 10 seconds and the server gives the mail provider 30, the server keeps working on an answer nobody will read, and the user's retry doubles the load.

Hoist's runner is a clean worked example. One run has a 5-second budget, and the host owns it (README, "Runner"; `DEFAULT_TIMEOUT_MS` in `lib/runner/constants.ts`). Every timer inside is smaller.

| Timer | Value | Where | What it stops |
|---|---|---|---|
| Loop guard | 3 s per loop | `LOOP_GUARD_MS`, `lib/runner/constants.ts` | One loop that never ends |
| Settle cap | At most 3 s, and never past the run's deadline | `SETTLE_CAP_MS`; `Math.min(SETTLE_CAP_MS, remaining())` in `lib/runner/sandbox/executor.ts` | Timers and mock requests still pending after the program body |
| Sandbox deadline | Run budget minus 400 ms: 4.6 s | `remaining()` in `executor.ts` | A top-level `await` that never settles |
| Host timer | Run budget plus 250 ms: 5.25 s | `HOST_GRACE_MS`, `lib/runner/host.ts` | A sandbox thread that is blocked and cannot report at all |
| Frame boot | 10 s | `BOOT_TIMEOUT_MS`, `lib/runner/frame-transport.ts` | A sandbox frame that never starts (counted before the run starts) |

The sandbox stops itself at 4.6 s so it has 400 ms to send its result. The host waits until 5.25 s, so it fires only when the sandbox could not report, for example because an endless promise loop blocked its thread (DECISIONS.md, "Run semantics"). The inner layer always gets the chance to fail politely before the outer layer cuts it off.

`remaining()` is **deadline propagation**: each step asks how much of the overall budget is left instead of taking a fixed timeout. A settle step that starts at 4 seconds gets 0.6 seconds, not 3. Between services, the deadline travels in a request header, so a downstream service does not start work its caller has already abandoned.

### The account timers

| Timer | Value | Where | What happens when it fires |
|---|---|---|---|
| Read gate | 4 s | `BOOT_READ_GATE_MS`, `lib/progress/sync.ts` | Reads go ahead with the device copy |
| Boot signal fallback | 10 s from the header's mark | `BOOT_SIGNAL_FALLBACK_MS`, `lib/progress/boot-signal.ts` | Reads go ahead even if the sync engine's chunk never loaded |
| Saved code fetch | 4 s | `SERVER_CODE_TIMEOUT_MS`, `lib/progress/latest-code.ts` | The device copy is used |
| Snippet save | 10 s | `SYNC_TIMEOUT_MS`, `lib/playground/snippets.ts` | The snippet is kept "on this device" |
| `api()` wrapper | None | `lib/auth/client.ts` | Waits for the browser's own limit |

The 10-second fallback comes from a real regression (DECISIONS.md, "Milestone 12 — sync regression fix"). The sync engine became a lazily loaded chunk, and if that chunk fails to load, its 4-second gate is never set. The fallback is a timeout on the timeout: when a safety mechanism lives in code that might not load, you need a second one that does not.

The last row is a gap. `api()` sets no timeout, and `flush()` reuses a flush already in flight. So a sync request that hangs, rather than fails, holds the queue until the browser gives up, and browsers' limits are long and vary. Adding `AbortSignal.timeout()` to `api()`, say 15 seconds for sync, turns a hang into an ordinary failure that the backoff already handles.

## Retries that help instead of hurt

A **retry** sends a failed request again in the hope that the failure was brief. Retries rescue requests from dropped packets, restarts and short lock waits. They also cause some of the worst outages, because a retry is extra load sent exactly when a system is struggling.

### Which failures to retry

Retry only when a second attempt might succeed and cannot do harm.

| Failure | Retry? | Why |
|---|---|---|
| Network error, connection reset | Yes, with backoff | Often brief |
| Timeout | Yes, if the operation is idempotent | The server may have done the work |
| 500, 502, 503, 504 | Yes, with backoff | The server or something in front of it is struggling |
| 429 Too Many Requests | Yes, after `Retry-After` | The server told you when |
| 400, 404, 422 | No | The same request fails the same way |
| 401 | No; pause and ask the user to sign in | Retrying cannot fix an expired session |

Idempotency is the precondition for every "yes". A request is **idempotent** when sending it twice has the same effect as sending it once. A timed-out request may have succeeded, so retrying one that is not idempotent can apply it twice. Hoist's sync events describe states rather than changes, so they are safe to resend ([Asynchronous work](05-asynchronous-work.md), "Idempotent consumers").

Hoist's `flush()` follows the table. A 401 pauses sync and keeps queueing. A 400 starts the one-event-at-a-time walk that drops only rejected events. Everything else backs off, starting at 1 second and doubling to a cap of 60 seconds (`MAX_BACKOFF_MS`); [Offline and resilience](../04-systems/05-offline-and-resilience.md) gives the full-jitter formula. One difference: Hoist treats 429 like any other failure and ignores `Retry-After`, which is harmless only because the sync route is not rate limited.

### Jitter and the reconnect wave

Hoist's backoff has no jitter. The code is `Math.min(MAX_BACKOFF_MS, Math.max(1000, run.backoff * 2))`, so clients that failed at the same moment retry at the same moment: 1, 2, 4, 8, 16, 32, 60, 60 seconds.

Usually learners fail at different times, so this is fine. A deploy is different. Every tab that syncs during a restart fails within a second or two, and from then on they retry in step. A **thundering herd** is many clients hitting a server at the same instant because something synchronised them.

Estimate it. Suppose 6,000 signed-in tabs are syncing and a restart takes 90 seconds. These are assumptions, not measurements.

- Without jitter, once the delays reach the cap, the herd arrives as one wave every 60 seconds: about 6,000 requests within about 2 seconds, or 3,000 per second.
- Assume each sync costs 5 ms of SQLite write time. SQLite has one writer, so it applies about 1 ÷ 0.005 = 200 syncs per second.
- The wave is 6,000 × 5 ms = 30 seconds of write work arriving in 2 seconds. Most requests wait, many time out, and the failures feed the next wave.
- With full jitter over 60 seconds, the same 6,000 requests arrive at about 6,000 ÷ 60 = 100 per second, half of what the writer can do.

Same clients, same work, same server; only the timing differs. Jitter costs one call to `Math.random()`.

### Retry amplification and budgets

**Retry amplification** happens when several layers each retry. If the browser tries 3 times, the server tries the mail provider 3 times per request, and the provider's client library tries 3 times as well, one click becomes 3 × 3 × 3 = 27 calls to a provider that is already failing. Two rules contain it:

- **Retry at one layer only**, normally the one closest to the user, because it knows whether anybody is still waiting. Inner layers fail fast and report.
- **Use a retry budget**: a cap on retries as a share of normal traffic, such as "retries may add at most 10% to this client's requests". When most calls fail, the budget runs out and the client stops adding load, which is exactly when stopping matters.

Hoist's sync is close to this already: only the client retries, each tab has one request in flight, and the delay grows to a minute.

## Circuit breakers

Backoff makes one client patient. A **circuit breaker** makes a whole server patient on behalf of all its callers. It wraps calls to one dependency and counts failures. Past a threshold, it stops calling for a while and fails calls at once, so the dependency can recover and callers stop waiting on calls that will fail.

| State | Calls | Moves to |
|---|---|---|
| Closed | Pass through; failures are counted | Open, when failures cross the threshold |
| Open | Fail immediately, without calling the dependency | Half-open, after a cool-down period |
| Half-open | One trial call is allowed through | Closed if the trial succeeds; open again if it fails |

Hoist puts all outgoing mail behind the `Mailer` interface in `lib/mail/index.ts`, whose only method is `send(message)`. Today's implementations, `ConsoleMailer` and `NullMailer`, finish at once. When a real provider arrives, a breaker fits as one more `Mailer` wrapping another, and the reset route does not change.

*Illustrative sketch, not code from the repository. No real provider or breaker exists in Hoist today.*

```ts
import type { Mailer, MailMessage } from "@/lib/mail";

export class BreakerOpenError extends Error {}

export class BreakerMailer implements Mailer {
  private failures = 0;
  private openedAt = 0;
  private trialInFlight = false;

  constructor(
    private readonly inner: Mailer,
    private readonly threshold = 5,         // consecutive failures before opening
    private readonly coolDownMs = 30_000,   // how long to stay open
    private readonly timeoutMs = 3_000,     // the provider's share of the request budget
    private readonly now = () => Date.now(),
  ) {}

  async send(message: MailMessage): Promise<void> {
    const open = this.failures >= this.threshold;
    if (open && this.now() - this.openedAt < this.coolDownMs) {
      throw new BreakerOpenError("Mail provider unavailable; not trying.");
    }
    if (open && this.trialInFlight) throw new BreakerOpenError("Trial call in progress.");
    this.trialInFlight = open; // half-open: let exactly one call through
    try {
      await withTimeout(this.inner.send(message), this.timeoutMs);
      this.failures = 0; // success closes the breaker
    } catch (error) {
      this.failures += 1;
      if (this.failures >= this.threshold) this.openedAt = this.now();
      throw error;
    } finally {
      this.trialInFlight = false;
    }
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error("timeout")), ms)),
  ]);
}
```

Four details decide whether a breaker helps.

1. **A timeout counts as a failure.** Otherwise the breaker never opens for a slow provider, which is the case that matters most.
2. **Opening must not lose work.** The reset route catches mail errors and logs them, so an open breaker would silently drop reset emails. Pair it with the outbox from [Asynchronous work](05-asynchronous-work.md): the request writes an outbox row, and the relay checks the breaker before sending. Open means "wait", not "discard".
3. **The state is per process**, like the in-memory rate limiter whose header comment in `lib/auth/rate-limit.ts` names the same limit. Each instance learns about an outage separately, which is usually acceptable, since each needs only `threshold` failures to learn.
4. **One breaker per dependency.** A shared one would open for the database when only the mail provider is failing.

## Bulkheads

A ship's bulkheads divide the hull into compartments so one leak floods one compartment. In software, a **bulkhead** gives each kind of work its own limited share of a resource, so one slow dependency uses up its own share and no more.

In the pool example, mail calls and page requests shared 10 connections and mail took them all. With a bulkhead, mail gets at most 2 concurrent provider calls, enforced by a **semaphore**, a counter that refuses or queues the third. When the provider slows down, 2 requests are stuck and 8 connections keep serving everything else.

**Hoist's server is one compartment today.** `lib/db/client.ts` opens SQLite through `better-sqlite3`, which runs queries synchronously on Node's single JavaScript thread. A slow query stops that process from doing anything else, including answering requests that never touch the database. Lesson pages are prerendered (`generateStaticParams` in `app/lessons/[track]/[lesson]/page.tsx`), so they could move to a CDN and leave that thread entirely; the API routes cannot. When Hoist grows, the natural first bulkhead is running sync in separate processes from page and auth routes, so a burst of large guest snapshots cannot delay a login.

**Every run gets its own sandbox.** The host creates a new frame for every run (`lib/runner/README.md`) and disposes of the old one. Learner code runs in a `srcdoc` iframe with an opaque origin and a Content-Security-Policy that blocks network requests; console-mode code runs in a Web Worker on its own thread. That is a bulkhead between learner code and the app: a thrown error or a memory-hungry array damages only that run, the loop guard stops an endless loop after 3 seconds, and if something still blocks the sandbox thread, the host removes the frame at 5.25 seconds. [Threat modelling the sandbox](../04-systems/03-threat-modelling-the-sandbox.md) looks at the same walls from the security side.

## Load shedding and admission control

When work arrives faster than you can do it, something will be dropped. **Load shedding** means choosing what to drop, early and cheaply, instead of letting everything slow down until all of it fails. **Admission control** is the check at the door that decides whether a request is accepted.

A rate limit is the simplest admission control. Hoist's auth routes each have a token bucket per client IP (`AUTH_RATE_LIMITS` in `lib/auth/rate-limit.ts`): login allows 10 attempts then one every 30 seconds; reset requests allow 5 then one every 5 minutes. An empty bucket answers 429 with `Retry-After` (`guardMutation` in `lib/auth/api.ts`) before the body is read or the database touched. Refusing that early costs almost nothing, which is what makes it shedding rather than failing.

A rate limit stops one noisy client, not many ordinary clients arriving together, as in the reconnect wave. For that, shed by **priority**. For Hoist, the order follows from what each kind of client does when refused.

| Priority | Work | If refused |
|---|---|---|
| Keep | Static lessons, assets, the sandbox runtime | Nothing replaces them; the learner cannot learn |
| Keep | Running code and checks | Already in the browser; costs the server nothing |
| Keep if possible | Login, session checks | The learner is blocked; the read gate caps the wait at 4 s |
| Shed first | Progress sync | The client keeps the queue in IndexedDB and retries with backoff; nothing is lost |

Sync goes first because its client already behaves the way you want a refused caller to: it keeps the work, backs off and returns. A 503 on sync costs the learner a delay, not data. Shedding login costs them the session.

*Illustrative sketch, not code from the repository:* count sync requests in flight and refuse above a limit.

```ts
let inFlight = 0;
const SYNC_LIMIT = 8;

export async function withSyncAdmission(run: () => Promise<Response>): Promise<Response> {
  if (inFlight >= SYNC_LIMIT) {
    return new Response(JSON.stringify({ error: { code: "busy", message: "Try again soon." } }), {
      status: 503,
      headers: { "content-type": "application/json", "retry-after": "30" },
    });
  }
  inFlight += 1;
  try {
    return await run();
  } finally {
    inFlight -= 1;
  }
}
```

Where does 8 come from? Requests in flight equal the arrival rate multiplied by the time each takes. At 200 syncs per second and 40 ms each, about 200 × 0.04 = 8 are in flight in the steady state. A higher limit only adds waiting requests, each closer to its caller's timeout. [Capacity, cost and SLOs](10-capacity-cost-and-slos.md) shows how to measure the real figures.

## Graceful degradation in Hoist

**Graceful degradation** means that when a part fails, the product keeps its most important features working and is honest about the rest. The other patterns buy time and capacity; degradation decides what the learner sees.

**Lessons do not need the database.** Lesson pages are built at build time, and `checkAccess` in `lib/access/server.ts` reads the session only for a Pro item while billing is on. Running and checking code happen in the browser. With the database down, a learner can read every free lesson, run every example and pass every check, and guest progress lands in IndexedDB as usual. Pro pages make the opposite choice: `currentUser()` catches a database error and returns `null`, so the page shows the lock screen. It fails closed, protecting paid content at the cost of a paying learner seeing a lock during the outage.

**Offline mode keeps the learner signed in.** PROGRESS.md, "App review — core learner flows", records the fixes that define it:

- An offline page load used to show a signed-in learner as a guest. Now `bootAccount()` sees a network error (`ApiError` status 0), checks that the device owner matches the last profile, and sets the auth status to `"offline"` (`setOffline` in `lib/auth/client.ts`). The session is checked again on the `online` event.
- Logging out offline used to wipe the queue while the session cookie stayed valid. Now `logOut()` in `lib/progress/sync.ts` rethrows a network error without wiping, and the menu shows "Log out (needs a connection)", disabled (`components/auth/AuthLinks.tsx`).
- Progress made offline is queued in IndexedDB and sent when the connection returns.

The service worker (`lib/offline/caching.ts`) serves visited pages from cache, sends never-visited ones to `/offline`, and stays out of `/api/**`, so it never serves one learner's data to another. The banner in `components/offline/OfflineUi.tsx` says what is true: "You're offline. This lesson still works, and your progress is saved on this device."

**A failed search load can be retried.** `loadSearchIndex()` in `lib/search/client.ts` keeps one loading promise per page but forgets it when the load fails. The palette is mounted only while open (`components/layout/SearchButton.tsx`), so reopening it tries again.

| If this fails | The learner can still | What they lose | Where |
|---|---|---|---|
| Database | Read free lessons, run code, pass checks, keep guest progress | Login, sync, Pro pages while billing is on | `lib/access/server.ts`, `lib/progress/local.ts` |
| Network | Open visited lessons, run code, earn progress on the device | New pages, log out, sync until reconnect | `lib/offline/`, `lib/progress/sync.ts` |
| Service worker (not installed, or storage evicted) | Use everything online as usual | Offline access to visited pages | `lib/offline/register.ts`, `lib/offline/caching.ts` |
| Search index | Browse tracks and lessons; reopen the palette to retry | Search while it is down | `lib/search/client.ts` |
| Sync engine chunk | Use the device copy after at most 10 s | That page load's pull from the account | `lib/progress/boot-signal.ts` |
| Sandbox frame start | See an error after 10 s and run again | That run | `lib/runner/frame-transport.ts` |
| Mail | Get the same "a reset link is on its way" answer | The email itself | `app/api/auth/reset-request/route.ts` |

Look twice at the mail row. The learner sees a success message and receives nothing. The route is right not to reveal whether an account exists, but here "degrades gracefully" means "fails silently", and only the server log knows. When a real provider arrives, that log line needs an alert ([Operating what you ship](../05-delivery/08-operating-what-you-ship.md)).

## Testing resilience

Failure-handling code runs rarely in production, so it is the code most likely to be broken when you need it.

**Fault injection** means causing a failure on purpose to watch the response. The cheapest kind is a unit test, and Hoist is built for it: `loadSearchIndex(fetcher)` and `api()` accept a `fetcher` that can reject or hang, `setMailer()` in `lib/mail/index.ts` installs a mailer that throws, and the runner host takes `setTimeout` as a dependency, so timeout paths run without waiting five real seconds.

**Network faults end to end.** `tests/e2e/offline-lesson.spec.ts` calls Playwright's `context.setOffline(true)`, reloads a lesson, runs its example and checks the offline banner. A second test completes a section offline, checks the event is queued in IndexedDB, reconnects and checks the queue drains. To fail one URL instead, `page.route()` can answer `/search-index.json` with a 500.

**Chaos experiments.** A **chaos experiment** injects a fault into a running environment, usually staging, to test a written hypothesis. The prediction is what separates it from breaking things: a wrong prediction is the finding.

- **Hypothesis:** if SQLite stays locked for 10 seconds while 50 simulated learners sync, lessons keep loading in under a second, no sync event is lost, and every queue drains within 2 minutes of the lock ending.
- **Method:** hold a write transaction open from a script against the staging database while a load script completes sections in 50 browser contexts.
- **Measure:** lesson response times, sync status codes, queue lengths afterwards.
- **Stop condition:** abort if production traffic is affected or a queue loses an event.

Start small, with a person watching. [Exercise 12](../07-practice/12-incident-drill-and-postmortem.md) practises the human side of such a drill.

### What I would choose for Hoist

1. **Now: a timeout in `api()` and full jitter in the sync backoff.** Each is a few lines, each closes a real gap, and the reconnect estimate shows jitter matters at a size Hoist could reach.
2. **Now: the degradation table in the repository**, with one fault-injection test for each row that lacks one.
3. **Later: a breaker, outbox and bulkhead for mail**, when a real `Mailer` provider ships. Today's mailers cannot fail slowly, so a breaker now would be untested code.

The trade-off: the sync route stays without admission control until load gives a reason. I accept that because sync clients back off and keep their queues, so an overloaded sync route delays progress rather than losing it.

## Key takeaways

- A slow dependency is worse than a dead one, because it holds resources while it waits; put a timeout on every call that crosses a boundary, and treat a missing timeout as a bug.
- Nest timeouts so that each inner layer fails before its caller gives up, and pass the remaining budget down, as Hoist's runner does with `remaining()` inside its 5-second run.
- Retry only failures that might pass on a second try and only idempotent operations, at one layer, with backoff, jitter and a budget; without jitter, a restart turns clients into a synchronised wave.
- Circuit breakers stop callers from waiting on a failing dependency, and bulkheads stop one dependency from using every shared resource; neither may silently discard work.
- Decide in advance what to shed and what to keep: for Hoist, keep lessons, code and checks, and shed sync first because its clients queue and retry.

## Try it

Write Hoist's degradation table yourself, without copying the one above, in about 45 minutes.

1. Make one row per dependency: database, search index, mail, service worker, network. Use the columns "what fails", "what the learner can still do", "what they lose", "what they are told" and "the file that decides it".
2. Fill each row from the code, not from memory: find the line that handles the failure.
3. Verify two rows by hand. For the network row, run `npm run build` and `npm start`, open a lesson, run its example, switch the DevTools Network panel to "Offline" and reload. For the search row, block `/search-index.json` with DevTools request blocking, open search and note the message, then unblock it, reopen the palette and check that search works.
4. For each row you could not verify, write down the fault-injection test that would.

Compare your table with the one in "Graceful degradation in Hoist". Where they disagree, settle it by reading the code again.

## Senior signals

- They ask "what happens if this call is slow, not just if it fails?" for every new dependency, and they set its timeout as a share of the caller's budget.
- They count retries across every layer of a call chain before approving one more, and they add jitter by default.
- They can say, for each dependency, what the user can still do when it fails, and they have a test or a drill that proves it.

---

Next: [Capacity, cost and SLOs](10-capacity-cost-and-slos.md)
