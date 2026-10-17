# Four worked case studies

> **Reading time:** 25 minutes
> **Prerequisites:** [Approaching a system design](01-approaching-a-design.md), [Caching layers and invalidation](04-caching-and-invalidation.md), [Asynchronous work: queues, workers and the outbox](05-asynchronous-work.md), [Consistency and coordination](06-consistency-and-coordination.md), [Resilience patterns](09-resilience-patterns.md), [Security and multi-tenancy at scale](11-security-and-multi-tenancy.md)
> **Summary:** The method from chapter 1 applied end to end to four designs: short share links, learner notifications, a collaborative playground, and a remote code-execution service for Hoist.

Each earlier chapter in this section taught one building block. This chapter puts them together in four designs for features Hoist does not have, using the method from [Approaching a system design](01-approaching-a-design.md). Every case uses the same headings, and links to the chapter that teaches a building block instead of teaching it again.

The user numbers come from chapter 1: 1,000,000 registered learners, 100,000 daily learners, 70% of them signed in, and a peak three times the average. They are **assumptions**, and so is every number below that does not cite a file. Three designs are left to the [practice set](../07-practice/README.md): a rate limiter, search at scale and sync at scale.

Try each case for 20 minutes before reading it, then compare ([How to use this material](../00-how-to-use-this.md) explains why).

## Case 1 (warm-up): short links for shared programs

### Requirements

Today sharing needs no server. `encodeShare` in `lib/share/encode.ts` turns `{ mode, files, helpers? }` into JSON, compresses it with raw DEFLATE, encodes it as base64url and adds the prefix `v1.`. The result goes after the `#` in `/playground#v1.…`. Browsers never send this part of a URL (the **fragment**) to the server, so Hoist never sees shared code. `decodeShare` refuses fragments longer than `MAX_SHARE_LENGTH` (1,000,000 characters) and validates the payload with Zod.

The weakness is length. A **short link** is a short URL, such as `/s/k3f9q2xw7a`, that stands for a long one. The feature:

- Anyone who opens a short link sees the same playground. The creator can delete it; a moderator can disable it.
- A link opens within 300 ms at the 95th percentile, from anywhere.
- Nobody can list all links, and a link does not reveal who made it.
- Deleting an account deletes its links (SPEC 5.16: "delete account with all data").

### Estimates

| Input | Value | Source |
|---|---|---|
| Learners who create a link in a day | 2% of 100,000 | Assumption |
| Typical program | 4 KB of source | Assumption |
| Compression ratio | about 2.7 to 1 | Assumption; measure it with `encodeShare` |
| Opens per link | 5 on average | Assumption |

```text
Links a day:     100,000 × 0.02 = 2,000                    (730,000 a year)
Stored payload:  4 KB ÷ 2.7 ≈ 1.5 KB, × 4/3 for base64url ≈ 2 KB
Storage a year:  730,000 × 2 KB ≈ 1.5 GB
Reads a day:     2,000 × 5 = 10,000                         ≈ 0.12 a second
One hot link:    100,000 opens in an hour ÷ 3,600 s         ≈ 28 a second, all on one key
Link length:     fragment link ≈ 2,000 characters; short link ≈ 30
```

The load is tiny. Chapter 1 puts a SQLite read of a cached row at about 10 microseconds, so even the hot link costs well under a millisecond of database time a second. The pressures here are abuse, privacy and distance, not throughput.

### API and data

*Illustrative sketch of the API.*

```text
POST   /api/links        { payload: "v1.…" }   → 201 { id, url: "/s/<id>" }
GET    /api/links/<id>                         → 200 { payload } | 404 | 410
DELETE /api/links/<id>   (creator only)        → 204
GET    /s/<id>           static page: fetch the payload, decodeShare, open the playground
```

One table, `share_links`: `id`, `payload`, `creator_id` (foreign key to `users`, cascade on delete), `created_at`, `last_opened_day` and `status`. Store the encoded `v1.…` string, not the files. A short link is then a pointer to a fragment link, with one format and one decoder, which the server also runs to validate the payload before storing it.

| Id scheme | Good | Bad |
|---|---|---|
| Counter (1, 2, 3…) | Shortest | Anyone can walk every link; it leaks how many exist |
| Hash of the payload | Same program, same id | Two creators share one row, so one deleting removes it for both; anyone can test whether a known program was shared |
| Random | Unguessable, independent rows | Slightly longer; needs a uniqueness check |

Use random ids, reusing a scheme Hoist already has: `newCertificateId` in `lib/progress/certificates.ts` makes 10 random characters of lower-case base32, which is 50 bits.

```text
Id space:                    32^10 = 2^50 ≈ 1.1 × 10^15
Links after 10 years:        730,000 × 10 = 7.3 × 10^6
Chance a new id clashes:     7.3 × 10^6 ÷ 1.1 × 10^15 ≈ 7 in a billion → unique index, retry once
Guesses per valid id found:  1.1 × 10^15 ÷ 7.3 × 10^6 ≈ 1.5 × 10^8
At 1,000 guesses a second:   1.5 × 10^5 s ≈ 43 hours per link found
```

Random ids make guessing slow, not impossible. Rate-limit the read route, and never tell learners a short link is private.

### Design

```text
creator's browser                     server                           opener's browser
encodeShare(files) ── POST /api/links ──> Origin check, body cap,
                                          rate limit (signed in only),
                                          decodeShare to validate,
                                          INSERT with random id, retry on clash
                  <── 201 /s/k3f9q2xw7a ──
                                                    CDN (5-minute TTL)
                                          GET /api/links/k3f9q2xw7a <── /s/k3f9q2xw7a (static shell)
                                                     ──> payload ──> decodeShare ──> sandbox
```

Once the opener has the payload, everything works as it does for a fragment link. Nothing in `lib/runner` changes.

### Deep dive: caching an immutable payload

A payload never changes, so it caches well. The only invalidation events, deletion and moderation, are exactly the ones that must take effect. [Caching layers and invalidation](04-caching-and-invalidation.md) explains why "just purge it" fails at a CDN, so do not cache for a year and purge. Give `GET /api/links/<id>` a 5-minute time-to-live (TTL) at the CDN (content delivery network) instead. A takedown then works everywhere within 5 minutes with no purge, and the hot link costs a few origin reads a minute instead of 28 a second. Cache 404 answers for 60 seconds too: new ids are random, so no honest client asks for one before it exists.

One trap: do not write `last_opened_day` on every read. For the hot link that is 28 writes a second to one row, against SQLite's single writer, and a read-heavy system has quietly become write-heavy. Write it at most once per link per day.

### Failure modes

| Failure | What happens | Response |
|---|---|---|
| Server down | Short links stop opening | The CDN serves cached payloads when the origin fails; "Copy full link" stays next to "Copy short link" |
| Abuse | A dom-mode playground can draw a fake prize notice or ask the reader to phone a number, now served from Hoist's own domain | Report button, moderation queue, disable switch, signed-in creation only, size cap |
| Old links | Storage grows forever | Expire links not opened for 12 months; reads check expiry; a scheduled job deletes in small batches ([Asynchronous work](05-asynchronous-work.md)) |

The abuse row is the real change: with fragment links, the attacker's link carries the content and Hoist hosts nothing. The sandbox cannot send what a reader types ([Threat modelling the Hoist sandbox](../04-systems/03-threat-modelling-the-sandbox.md)), but a scam that asks for a phone call needs no network.

### What we would build first

Possibly nothing.

| Property | Fragment link (today) | Short link |
|---|---|---|
| Server cost | None | Small, plus a table, a route and moderation work |
| Privacy | Code never reaches Hoist | Hoist stores every shared program |
| Offline | Works | Fails; the service worker stays out of `/api/**` |
| Lifetime | Forever | Until expiry or deletion |
| Takedown | Not possible, but Hoist hosts nothing | Within 5 minutes |
| Length | About 2,000 characters | About 30 characters |

Measure first: run `encodeShare` over the templates in `lib/playground/templates.ts` and some lesson projects, and see how long real links get. If length is a real problem, add short links for signed-in learners, with the fragment link still the default. The trade-off: we keep fragment links as the default, giving up short URLs, because they cost nothing, need no moderation and keep learner code off the server.

## Case 2: streak and daily-goal reminders

### Requirements

Hoist already has the inputs. In `lib/progress/goals.ts`, `todaysGoal` says whether today's activity meets the goal of 10, 20 or 40 minutes (`DAILY_GOAL_CHOICES`). In `lib/progress/streaks.ts`, `computeStreak` returns `current`, `freezes` and `activeToday`. Both are pure functions the server can run too. The only mail today is password reset, through the `Mailer` interface in `lib/mail/index.ts`.

- Opt-in. A learner picks a local time between 06:00 and 22:00 and a channel: email through `Mailer`, or **web push** (a notification the browser shows even when Hoist is closed).
- At most one reminder per learner per local day. This is the hard requirement.
- Delivered within 15 minutes of the chosen time, never in quiet hours, and not once today's goal is met, as far as the last sync shows.
- One click turns reminders off, with no login.
- **Not nagging:** after 5 ignored reminders in a row, drop to weekly and say so. After 4 ignored weekly ones, stop, and say that too.

### Estimates

```text
Opted in:              1,000,000 × 20%                             = 200,000   (assumption)
Due on a day:          200,000 × 60% not yet active at their time  = 120,000   (assumption)
Busiest minute:        15% due at 19:00 in the largest time zone   = 18,000    (assumption)
Rate if sent at once:  18,000 ÷ 60 s                               = 300 a second
Provider limit:        100 a second (assumption)                   → 3 minutes to drain
Spread over 10 min:    18,000 ÷ 600 s                              = 30 a second
```

The provider is not the only reason to spread. Deciding a reminder is one write transaction. At chapter 1's assumed 2 ms each, 300 × 2 ms = 600 ms of every second: 60% of SQLite's single writer, on top of the 60% sync already uses at peak. Spread over 10 minutes it is 30 × 2 ms = 60 ms a second, or 6%. The spread is a database decision as much as a mail one.

### API and data

*Illustrative sketch of the API.*

```text
PUT  /api/reminders/settings  { enabled, channel: "email" | "push", localTime: "19:00",
                                timeZone: "Europe/Lisbon", quietStart: "21:30", quietEnd: "08:00" }
POST /api/push/subscriptions  { endpoint, keys }
GET  /r/off?token=…           signed token; one click turns reminders off
```

| Table | Columns | Why |
|---|---|---|
| `reminder_prefs` | user_id (key), channel, local_time, time_zone, quiet hours, cadence, ignored_in_row, next_due_at (indexed) | The scheduler reads by `next_due_at` |
| `reminder_sends` | user_id, local_day, kind; unique on (user_id, local_day) | The once-a-day rule, enforced by the database |
| `outbox` | As in chapter 5 | Keeps "decided to send" and "sent" in step |
| `push_subscriptions` | user_id, endpoint, keys | One per browser that allowed notifications |

Hoist stores no time zone today. `localDay()` in `lib/progress/local.ts` builds the day string from the device clock. In the browser, `Intl.DateTimeFormat().resolvedOptions().timeZone` returns an **IANA time zone name** such as `Europe/Lisbon`: a key into the shared database of every region's offsets and daylight-saving rules. The client sends it with the settings, and again whenever it changes.

### Design

1. Every minute, a scheduler claims up to 200 rows whose `next_due_at` has passed, holding a lease so a second copy cannot take the same rows ([Consistency and coordination](06-consistency-and-coordination.md)).
2. For each learner it works out today's date in their zone and calls `todaysGoal` and `streakFromActivity`, the functions the dashboard uses.
3. It skips the learner if the goal is met, `activeToday` is true, it is quiet hours, or the cadence says not today. Otherwise it sends "streak at risk" when `current > 0` and `freezes === 0`, and "daily goal" otherwise. With a freeze in hand, a missed day costs nothing.
4. In one transaction it inserts `reminder_sends`, inserts an `outbox` row, and sets `next_due_at` to the next local occurrence of the chosen time plus a random 0 to 10 minutes. If the insert hits the unique index, another run already decided, so it stops.
5. A relay sends outbox rows through `getMailer()` or a push service ([Asynchronous work](05-asynchronous-work.md)).
6. A reminder day with no activity adds one to `ignored_in_row`; any activity resets it.

### Deep dive: scheduling in each learner's time zone

Do not store a UTC offset. A learner in `America/New_York` picks 19:00, which in October is 23:00 UTC. On Sunday 1 November 2026 the clocks there go back an hour, and 23:00 UTC becomes 18:00 local. A stored offset sends every reminder an hour early all winter. Store the zone name and the local time, and compute each `next_due_at` from the time zone database when you schedule it.

On the night clocks go forward, some local times do not exist; on the night they go back, some happen twice. Most regions change at night, so allowing only 06:00 to 22:00 avoids both. For the exceptions, a missing time moves to the next valid minute, and a repeated time uses its first occurrence.

Accept one mismatch. The device decides which day an activity counts for; the server decides when to send. A learner who flies to Tokyo writes Tokyo dates while the server thinks in Lisbon time until the client reports the new zone. The error affects only that learner, so, as with chapter 6's clock rules, tolerate it.

Deduplication has three layers:

| Layer | Stops | Mechanism |
|---|---|---|
| Decision | Two scheduler runs deciding twice | Unique index on (user_id, local_day) |
| Delivery | The relay sending twice after a crash | The outbox row id as the provider's **idempotency key**, a value that makes a repeated request do nothing |
| Display | One push showing twice on the same device | The same notification `tag` on every send, so a later one replaces an earlier one |

**Fan-out**, one decision producing several deliveries, is where duplicates breed. Keep it small: one decision, a handful of push subscriptions at most.

### Failure modes

| Failure | Response |
|---|---|
| Scheduler stopped for two hours | Send only reminders within 2 hours of their time and outside quiet hours; skip the rest. A late nag is worse than none |
| Mail provider down | A circuit breaker stops calls ([Resilience patterns](09-resilience-patterns.md)); outbox rows expire at the learner's local midnight instead of sending late |
| Stale progress (practised offline) | Word messages so they never accuse: "If you have already practised today, well done" |
| Dead push subscription (404 or 410) | Delete the subscription |
| No mailer configured | `getMailer()` returns `NullMailer`, which only logs; that log line needs an alert, as chapter 9 says of resets |

### What we would build first

Email only, one message (daily goal), a fixed 10-minute spread, and an `outbox` table in the same SQLite file, as chapter 5 recommends. Off by default. The trade-off: we chose one channel and one message, giving up the streak-at-risk nudge, because the first question is whether reminders help at all, and every extra channel is another way to annoy someone.

## Case 3: a collaborative playground

### Requirements

The playground has one user today: its working copy is a `Files` record (path to source) kept in `localStorage` by `lib/playground/draft.ts`. [State management and local-first sync](../02-design/04-state-management-and-local-first-sync.md) notes that Hoist needs no special merge structure because one learner edits one file at a time. This case removes that assumption.

- Two to eight signed-in learners edit one playground at once, joining by link.
- Each sees the others' names and cursors: **presence**, short-lived information about who is here and where they are looking.
- An edit reaches the others within 200 ms at the 95th percentile, on the same continent.
- No keystroke is lost if a server restarts, and a learner offline for a minute can keep typing and merge on return.
- Each participant runs the code in their own browser sandbox. Nothing runs on a server.

### Estimates

```text
Rooms open at peak:  2,000 rooms × 3 learners = 6,000 connections        (assumption for growth)
Edit messages:       batched every 100 ms → at most 10 a second per typing learner
Cursor messages:     capped at 5 a second
Per room:            one learner typing at a time → 15 messages a second in
Fleet:               in 2,000 × 15 = 30,000 a second; out, to 2 others each, 60,000 a second
Bandwidth out:       60,000 × 100 bytes = 6 MB/s ≈ 48 Mbit/s
Servers:             90,000 messages a second ÷ 20,000 per server (assumption; measure) ≈ 5; 8 with headroom
Snapshots:           at most once a minute per room → 2,000 ÷ 60 ≈ 33 writes a second × 2 ms ≈ 7% of the writer
```

Relaying needs only a handful of servers. Saving needs care: every room every 10 seconds would be 200 writes a second, 40% of a single SQLite writer.

### API and data

*Illustrative sketch of the API and messages.*

```text
POST /api/rooms           { mode, files }   → 201 { roomId, joinUrl }
GET  /rooms/<id>/socket   upgrades to a WebSocket; session cookie and membership checked first

Messages on the socket, each with v: 1
  hello     { lastSeenVersion }       client → server, on every connect
  update    { bytes }                 both ways: an encoded change to the shared document
  presence  { name, colour, cursor }  both ways; never stored
  runAll    { seed }                  optional: ask everyone to run the current files
```

A **WebSocket** is a long-lived, two-way connection that starts as an HTTP request and then upgrades. Tables: `rooms`, `room_members` and `room_snapshots` (room_id, version, state, saved_at).

### Design

```text
learner A ──┐                               ┌── room directory: room → server, held with a lease
learner B ──┼── WebSocket ── load balancer ─┤
learner C ──┘   (routes /rooms/<id>)        └── room server 3: holds the document in memory
                                                  ├─ forwards each update to the others
                                                  ├─ keeps presence in memory only
                                                  └─ snapshots after 5 s of quiet, at most once a minute
each browser: document → Files → createSandbox(mode).run(...)   (lib/runner, unchanged)
```

1. The join link opens a WebSocket, and the load balancer sends it to the server that owns the room.
2. On first join, the owner loads the latest snapshot.
3. Each edit is applied locally first, with no waiting, then sent; the owner applies it and forwards it.
4. Each browser turns the document into `Files` and runs it with the existing runner.

### Deep dive: operational transformation versus CRDTs

**Operational transformation (OT)** treats each edit as an operation at a position, and transforms concurrent operations against each other so every copy ends with the same text. Take the text `abc`. A inserts `X` at position 1; at the same moment, B deletes position 2, the `c`. The server applies A's edit and gets `aXbc`. Applying B's delete at position 2 unchanged would remove `b`. Transformed against the earlier insert, it shifts to position 3 and correctly removes `c`, giving `aXb`. The transform rules multiply with each kind of operation and are hard to prove correct, and most designs need one server to order everything.

A **CRDT** (conflict-free replicated data type) gives each character a unique id, such as a client id plus a counter, and places inserts relative to ids, not positions. A deleted character becomes a **tombstone**, a marker kept so later edits can still find their place. The merge is commutative, associative and idempotent, the same three properties as Hoist's progress merge in `lib/progress/merge.ts`, so updates can arrive in any order, or twice, and every copy ends the same.

| | OT | CRDT |
|---|---|---|
| Needs a central order | Usually | No |
| Offline editing, then merge | Hard | Built in |
| A resent edit | Must be detected | Harmless |
| Memory | The text | Text plus ids and tombstones, several times larger |
| Where the difficulty lives | Transform rules | Metadata growth and cleanup |

The choice for Hoist is a CRDT from an established library such as Yjs or Automerge, not one written in-house. The offline requirement and harmless resends match Hoist's sync, which already prefers merges that converge. It costs memory, which the estimate shows is affordable, and a dependency.

The room still has one owning server, because forwarding inside one process is cheap and one writer per room keeps snapshots simple. Route rooms with a directory that maps each room to a server under a lease, and a **fencing token**, a number that rises with each new lease, so a paused old owner cannot overwrite a newer snapshot ([Consistency and coordination](06-consistency-and-coordination.md)). Consistent hashing ([Data at scale](03-data-at-scale.md)) also works, but adding a server then moves rooms even when nothing is wrong.

Running stays local, with consequences. Two participants can see different output, because `Math.random`, `Date` and timing differ per browser. Share run requests, never results: `runAll` carries a seed, which `RunRequest.seed` in `lib/runner/types.ts` already supports. Live preview reruns dom and canvas code after a 400 ms pause in typing (SPEC 4), so a collaborator's typing runs in your sandbox. That is the same trust as opening a shared link, made acceptable by the guarantees in [Threat modelling the Hoist sandbox](../04-systems/03-threat-modelling-the-sandbox.md).

### Failure modes

| Failure | Response |
|---|---|
| A room server crashes | Its 750 or so learners reconnect with backoff and jitter, not all in one second ([Resilience patterns](09-resilience-patterns.md)); a new owner takes the lease and loads the snapshot; clients resend unacknowledged updates, and duplicates merge harmlessly |
| A slow participant | Cap their outgoing buffer; drop their presence messages first, then disconnect them to catch up from a snapshot |
| A huge paste | Apply the sync limits in `lib/progress/limits.ts`: 50 files (`MAX_FILES`) of 200,000 characters (`MAX_FILE_CHARS`) |
| A deploy | Drain servers one at a time ([From one box to many](02-from-one-box-to-many.md)) |

### What we would build first

Two participants, one server process, a CRDT library, snapshots in the existing database, and no `runAll`. Add the directory and more servers only when one process is measured full. The trade-off: we chose a single room server, giving up surviving a crash without a reconnect, because that crash costs a few seconds and loses no edits.

## Case 4: a remote code-execution service for Hoist

### Requirements

SPEC 3 lists "Server-side code execution" as out of scope, and [Capacity, cost and SLOs](10-capacity-cost-and-slos.md) rejects it on cost, security and offline grounds. Two product needs could change that.

**Server-graded certificates.** `maybeIssueCertificates` in `lib/progress/certificates.ts` issues a certificate when stored progress shows a track complete. Those completions arrive through sync, from checks that ran in the learner's browser, so a determined person can send them without passing anything. Chapter 6's rule applies: a lie that affects only the client can be trusted within limits; one that affects other people is decided on the server. A streak flatters only its owner. A certificate is shown to others at a public URL.

**Server-side JavaScript tracks.** SPEC 3 excludes Node.js lessons for now, and a browser cannot give learners a real file system, processes or an HTTP server.

- Accept the same `RunRequest` the browser runner takes (`lib/runner/types.ts`), stream `console`, `helperCall` and `error` messages, and finish with the same `RunResult`.
- For graded work, run the lesson's checks on the server and record the outcome there.
- First output within 1 second at the 95th percentile when a warm runner is free.
- Each run isolated from other runs, Hoist's data and the network; limited to 5 seconds (`DEFAULT_TIMEOUT_MS`), one vCPU and 256 MiB (assumption).
- A daily quota per learner. The browser runner stays the default and keeps working offline.

### Estimates

Both scenarios use chapter 10's assumptions: 0.5 vCPU-seconds per run and $0.04 per vCPU-hour.

```text
A. Grading certificate projects only
Runs a day:     5,000 submissions × 3 attempts = 15,000                  (assumption)
Rate:           15,000 ÷ 86,400 ≈ 0.17 a second; peak × 3 ≈ 0.5 a second
In flight:      Little's law, L = λ × W, with W = 2 s per run → 0.5 × 2 ≈ 1 run
CPU a day:      15,000 × 0.5 = 7,500 vCPU-seconds ≈ 2 vCPU-hours

B. A server-side JavaScript track
Runs a day:     100,000 × 20% on the track × 40 runs = 800,000           (assumption)
Rate:           800,000 ÷ 86,400 ≈ 9.3 a second; peak × 3 ≈ 28 a second
In flight:      28 × 1.5 s ≈ 42 runs → about 50 warm runners at peak
CPU at peak:    28 × 0.5 = 14 vCPUs busy; kept under 70% → 20 vCPUs
Monthly:        20 × 720 hours × $0.04 ≈ $576
Per run:        $576 ÷ (800,000 × 30) ≈ 2.4 cents per thousand runs
```

Scenario A needs four runners and costs almost nothing. Scenario B nearly doubles chapter 10's option A bill of about $610 a month. The product question decides which system you are building.

### API and data

The browser runner already talks through an interface. `lib/runner/frame-transport.ts` defines `Transport` (`ready`, `send`, `onMessage`, `onFailure`, `dispose`), and `createHostSandbox` in `lib/runner/host.ts` receives one through `HostDeps.createTransport`. So shape the API around the transport.

*Illustrative sketch of the API.*

```text
POST /api/runs                 { mode }          → 201 { runId }   claims a warm runner or queues
POST /api/runs/<id>/messages   HostMessage       → 202             run, evalRequest: protocol v1, unchanged
GET  /api/runs/<id>/events                       → Server-Sent Events, each carrying one protocol v1 message: ready, console, error, done …
POST /api/submissions          { itemId, files } → 202             the server runs the item's own checks
```

**Server-Sent Events** (SSE) is a one-way stream of messages from server to browser over an ordinary HTTP response. `RunRequest.id` is already unique per run, so it doubles as the idempotency key for a resent `run`. Tables: `runs`, `run_quota` (user_id, day, count), and a nullable `verified_at` on `completions`, set only by server grading.

*Illustrative sketch, not code from the repository:* a remote transport that plugs into the existing host.

```ts
import type { Transport } from "@/lib/runner/frame-transport";
import { parseSandboxMessage, type HostMessage } from "@/lib/runner/types";

export function createRemoteTransport(runId: string): Transport {
  const events = new EventSource(`/api/runs/${runId}/events`);
  let markReady!: () => void;
  const transport: Transport = {
    ready: new Promise<void>((resolve) => (markReady = resolve)),
    send(message: HostMessage) {
      void fetch(`/api/runs/${runId}/messages`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(message),
      });
    },
    onMessage: null,
    onFailure: null,
    dispose: () => events.close(),
  };
  events.onmessage = (event) => {
    const message = parseSandboxMessage(JSON.parse(event.data));
    if (!message) return; // the same rule as the frame: drop anything invalid
    if (message.type === "ready") markReady();
    else transport.onMessage?.(message);
  };
  events.onerror = () => {
    // The browser reconnects on its own; only a closed stream is a failure for good.
    if (events.readyState === EventSource.CLOSED) transport.onFailure?.("Lost the connection to the runner.");
  };
  return transport;
}
```

The browser still validates every message with `parseSandboxMessage`. A remote runner is as untrusted as the iframe.

### Design

```text
browser ── POST /api/runs ──> API: session, quota, RunRequestSchema
                              INSERT runs row + queue message in one transaction (outbox)
                                   │
                              dispatcher ──> idle warm runner (fresh, isolated, no network)
                                              runtime preloaded; executes; emits protocol v1 messages
                                   │
browser <── SSE events ───── API instance <── per-run channel (pub/sub)
                              stores the final RunResult; the runner is destroyed and replaced
```

1. The API checks session and quota, validates the request, and writes the run and its queue message together ([Asynchronous work](05-asynchronous-work.md)).
2. A dispatcher hands the job to an idle warm runner.
3. The runner streams messages to a channel for that run ([Event-driven architecture and streaming](08-event-driven-architecture.md) covers pub/sub), and the API instance holding the learner's stream validates and forwards them.
4. The runner is destroyed after one run, and the pool starts a replacement.

### Deep dive: isolated runners, warm capacity and the migration

**Isolation.** [Security and multi-tenancy at scale](11-security-and-multi-tenancy.md) sets a microVM or gVisor as the floor for strangers' code, with a fresh environment per run, no network, a read-only image and hard resource limits. The threat-model chapter's lesson carries over: the loop guard helps, but `worker.terminate()` is the boundary. On a server, the boundary is the host killing the runner. Put nothing secret inside.

**Warm capacity.** A **warm runner** is already started and waiting. Assume a cold start of half a second to two seconds against a warm hand-off of about 50 ms, so the 1-second requirement needs warm runners: about 50 at peak (Little's law gave 42 in flight) and 10 at night. Scale on the age of the oldest queued run, which is what the learner feels, not on CPU.

**Quotas.** Allow, say, 500 server runs per learner a day (assumption). Chapter 11 shows why that only works if accounts are costly to create in bulk. Over quota, ungraded runs fall back to the browser.

**Migration.** Because `Transport` already exists, every step is small and can be switched off:

1. Add the remote transport behind a flag, console mode only. dom and canvas modes would need a headless browser per run, at several times the cost.
2. Run in **shadow mode**: the browser grades as today while the server re-runs the same request in the background, and differences between the two `RunResult`s are logged. Requests with `seed` and `fakeClock` set are repeatable, so the comparison is fair.
3. Make the server authoritative for certificates only. The browser still gives instant feedback.
4. Add server-only tracks.

`PROTOCOL_VERSION` stays 1, and every change is additive, like the fields already marked "Milestone 2 (additive)" in `lib/runner/types.ts`.

### Failure modes

| Failure | Response |
|---|---|
| Pool exhausted | Queue age rises; ungraded runs move to the browser, and graded submissions show their place in the queue |
| A runner hangs | The outer timeout kills it at 5 seconds plus a grace period, as the browser host allows `HOST_GRACE_MS` (250 ms) in `lib/runner/host.ts` |
| An escape succeeds | Assume it will one day; the damage is one disposable runner with no network and no secrets |
| Mining or other abuse | Per-run CPU limits, the 5-second cap and quotas bound it |
| The service is down | Learning continues in the browser and offline; only grading waits, queued on the device like sync events |

### What we would build first

Not the general service. Build server grading for the final project of each track: a background job that re-runs that project's checks on the code the server already stores in `saved_code`, in console-mode runners, before issuing the certificate. No streaming, a pool of four, shadow mode first, and a check of the track's project modes, because a dom-mode capstone needs a headless browser. The trade-off: we grade only certificate projects on the server, giving up server-side tracks for now, because that closes the one trust gap other people rely on at a small fraction of the cost.

## Comparing the four

| Case | Dominant constraint | What it decided | Building blocks that mattered | Build first |
|---|---|---|---|---|
| Short links | Trust and abuse, not load | Random ids, short CDN TTL, moderation | [Caching](04-caching-and-invalidation.md), [Security](11-security-and-multi-tenancy.md) | Probably nothing; measure link length |
| Reminders | Time: zones, daylight saving, not over-sending | Per-learner schedule, unique per day, outbox | [Async work](05-asynchronous-work.md), [Consistency](06-consistency-and-coordination.md), [Resilience](09-resilience-patterns.md) | Email, daily goal only |
| Collaborative playground | Latency and concurrent edits | CRDT, one owner per room with a lease | [Consistency](06-consistency-and-coordination.md), [Data at scale](03-data-at-scale.md), [Resilience](09-resilience-patterns.md) | Two learners, one process |
| Remote execution | Isolation and cost per run | Disposable runners, warm pool, same protocol | [Security](11-security-and-multi-tenancy.md), [Capacity and cost](10-capacity-cost-and-slos.md), [Async work](05-asynchronous-work.md) | Server grading of final projects |

In none of the four was raw throughput the deciding factor at Hoist's scale. The estimates mostly proved the load small, which freed attention for the real constraint, and still caught three problems: the hot link's write on every read, the reminder burst against the single writer, and the snapshot interval.

## Key takeaways

- Run the same steps every time, in order: requirements as numbers, labelled estimates, API and data, a sketch, a deep dive, failure modes and a first version.
- An estimate that shows the load is small is a result: it moves design time to abuse, time zones, concurrency or isolation.
- Look for the hidden write. Recording "last opened", deciding a reminder or saving a snapshot can make a read-heavy design write-heavy against a single writer.
- Reuse what the codebase has: `newCertificateId` for ids, `computeStreak` for reminders, `RunRequest.seed` for matching runs, and the `Transport` interface for a remote runner.
- "Build nothing" and "build the narrowest version" are real answers; fragment links and browser execution are strong designs to beat.

## Try it

Pick one case and change one requirement by a factor of 10: 20,000 links a day instead of 2,000, reminders for 2,000,000 learners, rooms of 80 instead of 8, or 8 million server runs a day. Redo the estimate with the arithmetic shown, then write under 300 words on which parts of the design change, which stay the same, and the new dominant constraint. End with one sentence: "we chose X, giving up Y, because Z". Label every number with a source or "assumption", and compare your note with the [system design doc template](../templates/system-design-doc.md).

## Senior signals

- They let the estimate decide where to spend design time, and they say out loud when the numbers show the hard part is not scale.
- They name what the existing design already does well before proposing a replacement, and "build nothing yet" is an answer they are willing to give.
- They plan the first version and the migration, not only the end state: a flag, a shadow run, and a way back at every step.

---

Next: [Storage internals an engineer must know](13-storage-internals.md)
