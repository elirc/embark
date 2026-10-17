# Case study: a notification service

> **Reading time:** 28 minutes
> **Prerequisites:** [Asynchronous work: queues, workers and the outbox](../08-system-design/05-asynchronous-work.md), [Resilience patterns](../08-system-design/09-resilience-patterns.md), [Four worked case studies](../08-system-design/12-case-studies.md), [Case study: a rate limiter as a service](02-rate-limiter-service.md)
> **Summary:** A shared platform that sends push, email, SMS and in-app messages for many product teams: preferences and frequency caps, priority lanes, provider failover, deduplication and feedback loops.

Case 2 in [Four worked case studies](../08-system-design/12-case-studies.md#case-2-streak-and-daily-goal-reminders) designed one feature that sends messages: a daily reminder, at most once per learner per local day, sent through an outbox. That case was about time zones and not sending twice. This case designs the platform that many features like it call.

A **notification** is one message the company wants a person to see, such as "your password reset link", "Sam replied to your comment" or "20% off this weekend". A **channel** is the route it travels: **push** (a message the phone or browser shows even when the app is closed), **email**, **SMS** (a text message), or **in-app** (an entry in an inbox inside the product). A **provider** is the outside company or platform service that does the last step of delivery for a channel.

Once a dozen teams send through one system, two new risks dominate. The first is that one team's marketing blast delays another team's password reset. The second is that the company, taken as a whole, sends one person a push, an email, a text and two in-app messages in the same hour, because each team only counted its own. Throughput matters less than either of these. The provider, not your servers, is the narrow point, so the design is mostly about who waits in front of it, and who should not be sent anything at all.

For the platform: we chose separate queues and worker pools for each channel and priority, with a reserved share of every provider's limit, and preferences checked twice, giving up some provider capacity at quiet times and some lost promotional messages, because a delayed reset or a doubled campaign costs more trust than an idle slot.

For Hoist: we keep the `Mailer` interface and add one more lane, giving up shared caps, digests and provider failover, because one team with two kinds of message needs isolation, not a platform.

Try the design for 20 minutes before reading on, then compare.

## Requirements and non-goals

A **sending team** is a product team that calls the platform. A **template** is a registered message layout with named fields, owned by one team, with one version per channel. A **category** groups templates by purpose, such as `account-security`, `social-activity` or `promotions`, and people set preferences per category.

Every notification belongs to one of three **lanes**, which decide how urgently it travels and which rules apply:

- **Transactional:** a message the person is waiting for or must receive, such as a reset link, a sign-in code or a receipt.
- **Product:** a message about activity in the product, such as a reply, a reminder or a shared document.
- **Marketing:** a message the company wants to send, such as an offer or a newsletter.

Functional requirements:

- A team sends one notification to one person with a single API call, naming a template, a priority and the channels it allows. A team can also send a **campaign**: one template to an audience of millions.
- People choose, per category and per channel, what they receive. Security messages cannot be turned off, only routed.
- A one-click unsubscribe takes effect at once, including for messages already in a queue.
- A **frequency cap**, a limit on how many messages a person gets in a period, applies across all teams, not per team.
- Some low-priority messages can be **digested**: held for a while and merged into one message.
- Callers can see the status of every notification: sent, delivered, bounced, suppressed, capped, digested or expired.
- A notification that is too late to be useful, such as a reset link after its token expired, is dropped and reported, not sent.

Non-functional requirements:

- A transactional message reaches the provider within 5 seconds at the 99th percentile, whatever else is in flight.
- Nothing accepted is lost. A transactional message may, rarely, arrive twice; a marketing message should not.
- No team can exhaust a provider limit, a worker pool or the company's sending reputation for another team.

Non-goals:

- **Choosing when each person should get a reminder.** Scheduling in the reader's time zone is Case 2's deep dive; this platform accepts a send time and honours quiet hours, and [Time, dates and time zones](../01-foundations/09-time-dates-and-time-zones.md) covers the rules.
- **Who should receive a campaign.** Audience building and experiments belong to a separate system ([Experimentation and feature platforms](../08-system-design/21-experimentation-and-feature-platforms.md)). The platform receives a finished audience.
- **Chat delivery.** Live messages between people need ordering and sync from a cursor, which [Case study: a chat system](07-chat-system.md) designs. Chat uses this platform only for the push sent when the reader is offline.
- **Feed contents.** What appears in a home feed is [Case study: a news feed](06-news-feed.md).

## Estimates

| Input | Value | Source |
|---|---|---|
| People | 100,000,000 | Assumption |
| Notifications a day | 1,000,000,000 | Assumption |
| Channel mix | Push 60%, in-app 20%, email 19%, SMS 1% | Assumption |
| Lane mix | Transactional 5%, product 70%, marketing 25% | Assumption |
| Daily peak | 2 × the average | Assumption |
| Campaign burst | 10 × a channel's average, for 30 minutes | Assumption |
| Provider limits | Email 10,000 a second across our accounts; SMS 500 a second; push 50,000 a second | Assumption; read your contracts |
| Sign-in code lifetime | 10 minutes | Assumption |
| One send record | 400 bytes, including its status history | Assumption |

```text
Average rate:      1,000,000,000 ÷ 86,400 s ≈ 11,600 a second
Per channel:       push    600 M ÷ 86,400 ≈ 6,900 a second    daily peak ≈ 13,900
                   in-app  200 M ÷ 86,400 ≈ 2,300 a second    daily peak ≈  4,600
                   email   190 M ÷ 86,400 ≈ 2,200 a second    daily peak ≈  4,400
                   SMS      10 M ÷ 86,400 ≈   116 a second    daily peak ≈    230

An email campaign
Arrivals:          10 × 2,200 = 22,000 a second for 1,800 s ≈ 40 M emails
Left for it:       10,000 limit − 2,200 normal traffic = 7,800 a second
Queue growth:      (22,000 − 7,800) × 1,800 s ≈ 25.6 M emails waiting when the burst ends
Drain time:        25.6 M ÷ 7,800 ≈ 3,300 s ≈ 55 minutes more; 40 M ÷ 7,800 ≈ 85 minutes in all
A reset that joins one shared queue at minute 30:
                   25.6 M ahead of it ÷ 10,000 a second ≈ 2,560 s ≈ 43 minutes

An SMS campaign
Arrivals:          2 M texts, all accepted at once
Drain time:        2,000,000 ÷ 500 a second = 4,000 s ≈ 67 minutes
A sign-in code behind it is useless: it expires after 10 minutes

Storage
Send log:          1,000,000,000 × 400 B = 400 GB a day; 30 days kept hot ≈ 12 TB
Writes:            11,600 inserts + about 2 status updates each ≈ 35,000 writes a second on average
Provider callbacks: about 2 per send ≈ 2,000,000,000 a day ≈ 23,000 a second
Idempotency keys:  1,000,000,000 × 100 B, kept 48 hours ≈ 200 GB
Cap counters:      60 M people sent something today × 4 channels × 64 B ≈ 15 GB in memory
```

Three results shape the design. First, the provider limit is the narrow point. Ten thousand emails a second is far less than the platform can accept, so a campaign always builds a queue, and the question is who waits in it. A reset in the same queue waits 43 minutes; [Asynchronous work](../08-system-design/05-asynchronous-work.md#backpressure) showed the same effect at Hoist's size, and here it costs most of a reset link's life. Second, SMS is small but brittle: a modest campaign blocks the channel for an hour, and sign-in codes are almost all SMS. Third, the send log, not the queue, is the largest store, so it is partitioned by day and old days are dropped whole.

## API (illustrative)

*Illustrative sketch of the API.*

```text
POST /v1/notifications
  Idempotency-Key: 4b0e9c2a-reset-u_123-attempt-1
  { recipient:  { userId: "u_123" },
    template:   "auth.password_reset",          version is pinned by the template registry
    priority:   "transactional",                must not exceed what the template allows
    channels:   { prefer: ["email"], allow: ["email", "sms"] },
    data:       { displayName: "Ana", link: "https://…" },
    expiresAt:  "2026-10-16T10:14:00Z",
    collapseKey: null }
  → 202 { notificationId: "n_8c1f…", status: "accepted" }
  → 200 { notificationId: "n_8c1f…", status: "accepted", replayed: true }   same key, same body
  → 409 idempotency_key_reused                                              same key, different body
  → 422 template_data_invalid

POST /v1/campaigns
  { template: "promo.weekend", audienceId: "aud_77", sendWindow: { start, end } }
  → 202 { campaignId: "c_41…" }
POST /v1/campaigns/c_41…/stop                   kill switch: stops release and drops queued sends

GET  /v1/notifications/n_8c1f…
  → { lane, perChannel: [{ channel: "email", status: "delivered", provider: "A", at }] }
Caller webhook, at least once, with an event id:  notification.delivered | .failed | .suppressed | .capped

POST /v1/devices        { userId, platform, token }   register or refresh a push token
GET  /u/off?token=…     signed one-click unsubscribe; no login
```

Two details matter. The **idempotency key** is a value the caller chooses once per intended message, so that a resent request does nothing new; the platform stores it with a hash of the body and returns the original answer to a repeat. And the caller does not get to choose the lane freely. The template registry records the highest lane each template may use, and a review approves that when the template is registered. Without that rule, the first team with a slow campaign would mark it "transactional", and the lanes would mean nothing.

## High-level design

```text
sending teams ── POST /v1/notifications ──> ingest API
                                             ├─ which team; does it own this template?
                                             ├─ idempotency key: seen? return the first answer
                                             ├─ validate data against the template's fields
                                             └─ one transaction: send row + outbox row  ──> 202
campaign service ── releases sends at the marketing lane's rate ──┘
                                   │ relay (at least once)
                                   ▼
                     decide: suppression list, preferences, frequency cap,
                             quiet hours, digest buffer, channel choice
                                   │
                                   ▼
                     renderer: template version + data + locale → message per channel
                                   │
     ┌──────────── one queue per channel × lane, each with its own worker pool ────────────┐
     │ email.tx   email.product   email.mkt   push.tx   push.product   push.mkt   sms.tx ... │
     └────────────────────────────────────────────────────────────────────────────────────┘
                                   │ last check: recent opt-outs, campaign stopped, expired?
                                   │ provider tokens: a shared bucket per provider, a share per lane
                                   ▼
                     provider adapters: email A | email B   SMS by country   push services   in-app store
                                   │ result                          ▲ callbacks: delivered, bounced,
                                   ▼                                 │ complaint, token invalid
                     delivery tracker ── status → send log, caller webhooks, metrics
                                      └─ bounces, complaints, dead tokens → suppression list, device tokens
```

The path of one notification:

1. The ingest API checks the caller, the key and the data, then writes the send row and an outbox row in one transaction and answers 202. The [outbox](../08-system-design/05-asynchronous-work.md#the-dual-write-problem-and-the-outbox-pattern) means "accepted" and "will be sent" can never disagree.
2. A relay moves outbox rows to the decide stage. The decide stage may drop the notification (suppressed, opted out, capped), hold it (quiet hours, digest) or choose its channels.
3. The renderer produces one message per chosen channel and puts each on the queue for that channel and lane.
4. A worker takes a message, makes a last check, takes a token from the provider's limiter and calls the provider adapter.
5. The delivery tracker records the provider's answer, and later its callbacks, and tells the caller.

## Data model

| Store | Key and main fields | Size and access | Why it lives here |
|---|---|---|---|
| Templates | template id, version, channel, owner team, category, highest lane, field schema, body | Thousands of rows; read on every render, cached | Versions let a bad edit roll back without touching queued sends |
| Preferences | user id, category, channel, state, updated at | Only rows that differ from the category default; about 200 B a person on average, × 100 M ≈ 20 GB | Read twice per send, so cached; written by settings and unsubscribe |
| Send log | send id, team, template version, lane, user, channel, status, provider, provider message id, timestamps | 400 GB a day, partitioned by day | Status for callers and support; one place to answer "did we send it?" |
| Device tokens | user id, device id, platform, token, last seen | 100 M people × 1.5 devices ≈ 150 M rows | One row per device, so a new token replaces the old one |
| Suppression list | address or phone number (hashed), reason, scope, source, added at | Tens of millions of rows; read on every send | Bad addresses and complaints, shared by every team |
| Cap counters | user, channel, period (local day or week) → count | About 15 GB in an in-memory store, each expiring when its period ends | Atomic increments across all teams |
| Idempotency keys | team, key → body hash, notification id | About 200 GB, expiring after 48 hours | Returns the first answer to a repeated request |
| Digest buffers | user, digest category → items, flush time | Small; one entry per waiting digest | Holds low-priority items until they are merged |

A **suppression list** is a list of destinations the platform will not send to, whoever asks. It is keyed by the address, not the user, because a dead address stays dead even if the account behind it changes.

## Deep dive: priority lanes and bulkheads

A [bulkhead](../08-system-design/09-resilience-patterns.md#bulkheads) gives each kind of work its own limited share of a resource, so trouble in one share stays there. A notification platform has four shared resources, and each needs its own wall.

**Queues.** A single first-in, first-out queue makes every message wait for everything ahead of it, which is how the reset waited 43 minutes. Give each lane its own queue per channel. A reset then waits only behind other transactional emails.

**Workers.** A priority queue with one worker pool is not enough. If marketing emails are slow to render, or the marketing sending account's provider is slow, every worker ends up holding a marketing message and no worker is free for a reset. Give each lane its own pool, with its own limit on concurrent provider calls.

**Provider capacity.** Even with separate queues and pools, all lanes call the same provider, under one limit. If the marketing pool sends as fast as it can, the provider starts refusing, and it refuses resets too. So the provider's limit is split into reserved shares:

| Email lane | Typical demand | Reserved share | When it has nothing to send |
|---|---|---|---|
| Transactional | 100 to 500 a second | 1,500 a second | Others may borrow its unused share |
| Product | 1,500 to 3,000 a second | 4,000 a second | Marketing may borrow |
| Marketing | 0, or a campaign | 4,500 a second | Nothing to lend |
| **Total** | | **10,000 a second**, the provider limit | |

A **work-conserving** split lets a lane borrow capacity that another lane is not using, so nothing sits idle while there is work. Borrowing must be returnable within one refill interval. A dispatcher hands out the provider's tokens every 100 ms: first each lane up to its reserved share or its demand, whichever is smaller, then the remainder to lanes still waiting, highest priority first. On an ordinary day, the rest of the email traffic uses about 2,200 a second, so the campaign borrows the rest and runs at the same 7,800 a second as before. The lanes cost the campaign nothing until a reset arrives, and then they cost it one token.

The shared bucket per provider is the rate limiter from [Case study: a rate limiter as a service](02-rate-limiter-service.md), with the lane shares as weighted sub-limits under one parent limit.

**Reputation.** Mailbox providers decide whether to deliver a sender's mail partly on that sender's history of complaints and bounces. That history, the **sending reputation**, is a shared resource like any other. A campaign that annoys people raises complaints and can push the next reset into spam folders. So transactional mail goes from its own sending domain and its own provider account, and marketing from another. A bad campaign then damages only marketing's reputation.

Two more rules complete the lane design. First, every message carries an **expiry**, and a worker drops an expired message instead of sending it: a reset after its link has expired, or a sign-in code after 10 minutes, does harm by arriving. Second, inside the marketing lane, campaigns from different teams take turns, so one team's 40-million-email campaign cannot delay another team's 50,000-email announcement for an hour.

Campaigns also should not be pushed into the queue all at once. The estimate showed 25.6 million emails waiting at the end of a burst; at 400 bytes each that is about 10 GB of queue holding work that cannot move faster. Instead, the campaign service keeps a cursor over the audience and releases sends at the rate the marketing lane is draining. The backlog then lives as one number in the campaign row, not as millions of queue messages, and stopping a campaign means stopping the cursor.

## Deep dive: preferences, caps and quiet rules across channels

A person does not see teams. They see one company. Here is one evening for Ana, with no shared rules:

- The social team sends three pushes: "Sam liked your photo", "Lee liked your photo", "Kim liked your photo".
- The events team sends a push about a concert nearby.
- The growth team sends a push and an email asking her to finish her profile.
- Marketing sends an email and a text about a weekend offer.
- Security sends a push about a new sign-in.

That is nine messages on three channels, and the one that matters, the sign-in alert, is the one she is most likely to ignore. The platform's job is to turn this into three or four messages without any team having to know what the others sent.

The decide stage applies rules in a fixed order, cheapest and strictest first:

| Rule | Applies to | Result when it matches |
|---|---|---|
| Destination on the suppression list | Every lane | Dropped, status `suppressed` |
| Category or channel turned off | Product and marketing; security only changes channel | Dropped, status `opted_out` |
| Quiet hours in the person's time zone | Product and marketing | Held until quiet hours end |
| Category marked digestible | Product categories that opt in | Added to a digest buffer |
| Frequency cap reached | Product and marketing | Dropped, status `capped`, unless the template allows a later retry |
| Channel choice | Every lane | One primary channel; others only by escalation |

**The cap spans teams.** A cap such as "at most 2 product or marketing pushes a day, and at most 1 marketing push a week" is stored as counters keyed by person, channel and period (local day or local week), in an in-memory store with atomic increments, much like the rate limiter's buckets. The decide stage increments first and checks the result, so two sends at the same moment cannot both take the last slot. If a later step drops the message, the worker gives the slot back. Transactional messages never count against the cap, because a person must get their reset whether or not they were sent offers today.

First come, first served is the wrong rule for the last slot. Marketing traffic is planned and comes in large batches, so it would use up the cap early each day and leave nothing for a reply from a friend. Reserve headroom instead: marketing may send only while the count is below the cap minus one.

**Digests.** A **digest** merges several low-priority items into one message. The first "liked your photo" for Ana opens a buffer and sets a flush time an hour ahead. Later items join it. At the flush, the renderer produces one push: "Sam, Lee and Kim liked your photo." Three messages become one, and one cap slot is used instead of three. The digest gets its own id, built from the person, the category and the window's start time, so a flush that runs twice after a crash still produces one message. Only templates that declare a list form can be digested, because a digest needs wording for "and 4 others".

**Channel choice.** Most annoyance comes from sending one thing on every channel at once. Choose one primary channel and escalate only when the first did not work. For a product notification: always write the in-app entry, which is cheap and silent; send a push if the person has a device token and has allowed notifications; send an email only if the push was not opened within, say, 6 hours and the category allows email. SMS is for transactional messages and people who asked for it. Ana's evening ends as: the sign-in push, one digest push for the likes, the concert push, and the offer as an email. The profile nudge would be the third push of the day; its template does not allow email as a fallback, so it is dropped and reported as `capped`.

**Quiet hours** hold product and marketing messages until the person's morning. Working out when that is, with daylight-saving changes, is the same problem Case 2 solved for reminders, so this platform uses that method rather than a second one.

**The unsubscribe must work instantly.** This is harder than it looks, because a campaign's messages may already be rendered and queued. If Ana unsubscribes at minute 5 of an 85-minute campaign, a check made only at decide time will still send her the email at minute 50. So workers check again just before the provider call. They do not reread the full preference store; that would add a read per message. Instead, every opt-out is also published to a stream, and every worker keeps the last 24 hours of opt-outs in memory. At an assumed 200,000 opt-outs a day and about 40 bytes each, that is 8 MB per worker, and the check is a set lookup. Older opt-outs are already in the cached preferences. Large mailbox providers also expect bulk mail to support a one-click unsubscribe through a mail header, and many countries' laws set a deadline for honouring one; [Privacy, compliance and the data lifecycle](../08-system-design/26-privacy-compliance-and-data-lifecycle.md) covers consent records.

## Deep dive: deduplication end to end

Case 2 removed duplicates at three points for one feature. A platform has more points where a copy can appear, because it has more hops and more fan-out. The question at each hop is the same: if this step runs twice, what happens?

| Hop | How a duplicate appears | Guard | What is left |
|---|---|---|---|
| Caller to ingest | The caller's request times out after the platform accepted it, and the caller sends it again | Idempotency key per team, stored with a body hash for 48 hours | A repeat after 48 hours is treated as new |
| Outbox to queue | The relay publishes and crashes before marking the row done, so it publishes again | The worker moves the send row from `queued` to `sending` with a conditional update; the second copy finds it already moved | None |
| Campaign release | The release job restarts partway through an audience | Send id derived from campaign id and user id, with a unique index | None |
| Worker to provider | The provider accepted the message but the answer was lost | The send id as the provider's idempotency key, where the provider supports one; otherwise a rule per lane | Occasional transactional duplicates |
| Provider failover | Provider A timed out after accepting; provider B sends it too | Fail over only on a definite refusal, never on a timeout, except for transactional messages | Transactional duplicates, on purpose |
| Fan-out to devices | One person has an old and a new token for the same phone | Device tokens keyed by device id, so a new token replaces the old | A device registered under two ids |
| Display | The same news arrives as a push and as an in-app entry | One notification id shared by both; opening one marks the other read; a **collapse key** lets a newer push replace an older one on the device | None the person notices |

Duplicates breed where a step's result is unknown, and the commonest unknown is a timeout. Follow one email:

```text
t = 0.0 s   worker → provider A: send n_8c1f
t = 0.3 s   provider A accepts it and queues it for delivery
t = 0.4 s   the connection resets; the worker never sees the answer
t = 10.0 s  the worker's timeout fires; the outcome is unknown
```

The worker has three options: retry, fail over to provider B, or give up. Retrying with the same idempotency key is safe only if provider A supports one. Failing over is never safe: provider B has no idea what A did. Giving up is safe from duplicates but may lose the message.

The right answer depends on the lane, which is why the lanes carry delivery rules as well as priorities:

| Lane | On an unknown outcome | Why |
|---|---|---|
| Transactional | Retry, and fail over if needed: **at least once** | A second reset email costs nothing; a missing one locks someone out |
| Product | Retry with the provider's idempotency key; if it has none, ask the provider for the message's status before retrying | A duplicate is mildly annoying; a lost reply notification is mildly bad |
| Marketing | Give up, and record `unknown`: **at most once** | A lost offer costs little; a doubled offer to millions raises complaints and harms the sending reputation |

This is the delivery-guarantee table from [Asynchronous work](../08-system-design/05-asynchronous-work.md#delivery-guarantees) applied per lane, not per system. One platform can promise different things to different kinds of message, as long as each caller knows which promise it bought.

Caller keys need care too. The key must be chosen once per intended message, before the first attempt, and reused on every retry. A key built from the time of each attempt changes on every retry and protects nothing. A body hash catches the opposite mistake: a team that reuses one key for two different messages gets a 409, not a silent drop of the second.

## Deep dive: providers and feedback

**Rate limits per provider.** Every provider limits how fast you may call it, usually per account, and sometimes per destination country (SMS) or per receiving mailbox provider (email). The limit applies to the whole fleet, not to one worker, so the token bucket lives in a shared store, as in the rate limiter case. Providers also answer 429 when they are under strain, below the contracted limit. Treat a 429 as a signal: cut that provider's rate in half, then raise it slowly while calls succeed. This is the same additive-increase, multiplicative-decrease rule network protocols use to find a safe sending rate.

**Failover.** Not every channel has a second road:

| Channel | Second provider possible? | What failover takes |
|---|---|---|
| Email | Yes | Keep the second provider warm with 10 to 20% of normal traffic every day; mailbox providers distrust a sender whose volume jumps from nothing to thousands a second |
| SMS | Yes, usually per country | Route each destination country to its best provider, with a second one per country |
| Push | No | Each mobile platform runs one push service; retry within the message's expiry and accept the delay |
| In-app | It is our own store | Replicate it like any other database |

A [circuit breaker](../08-system-design/09-resilience-patterns.md#circuit-breakers) per provider account watches error rate and latency. When provider A's breaker opens, transactional traffic moves to provider B at once. Marketing does not; it pauses. Moving a 7,800-a-second campaign onto a provider that normally carries 1,000 a second would trip that provider's limits and its reputation checks, and take the transactional traffic down with it.

**Feedback.** Delivery does not end when the provider accepts the call. Over the next minutes or days, providers send callbacks, about 23,000 a second at this scale, and each kind changes something:

| Signal | Meaning | Action |
|---|---|---|
| Hard bounce | The address does not exist | Add to the suppression list for every team |
| Soft bounce | A temporary refusal, such as a full mailbox | Retry within the expiry; after several days of soft bounces, treat as hard |
| Complaint | The person marked the email as spam | Suppress marketing to that address for every team; count it against the sending team |
| Invalid token | The app was removed or the token expired | Delete the device token |
| Delivered, opened | It arrived; it was seen | Update the status; feed the escalation rule ("push not opened in 6 hours") |

Feedback needs its own queue and workers, a bulkhead of its own, because a bounce storm after a team imports a stale address list would otherwise slow sending.

Callbacks arrive at least once and out of order: a "delivered" can arrive after a "complaint", and the same bounce can arrive twice. So each send's status is a small state machine whose states only move forward, and a callback that would move it backward is recorded in the history but does not change the status. [State machines and workflows](../02-design/09-state-machines-and-workflows.md) covers the pattern.

```text
accepted ─> queued ─> sending ─> sent ─> delivered ─> opened
   │          │          │         ├──> bounced            (terminal)
   │          │          │         └──> deferred ─> sent | expired
   │          │          └──> unknown                       (marketing: terminal)
   └──> suppressed | opted_out | capped | digested | expired  (terminal, never sent)
complaint: recorded at any time after sent; does not change the status
```

Complaints are a team's problem as well as the platform's. Mailbox providers start filtering a sender once complaints exceed a small fraction of one percent of its mail. The platform reports complaint and bounce rates per team and per campaign, and pauses a campaign automatically when its complaint rate passes a threshold, because the cost of that campaign lands on every team that shares the sending account.

Status for callers comes from the send log: `GET /v1/notifications/<id>` for questions, and webhooks for teams that want to react, such as falling back to SMS when an email bounces. Webhooks to callers are at least once with an event id, so callers need idempotent handlers too.

## Failure modes

| Failure | Detection | Effect | Response |
|---|---|---|---|
| Campaign far larger than planned | Marketing queue age against its send window | Marketing backlog grows | Nothing else waits; the campaign's cursor slows; alert the team if it will miss its window |
| Email provider A down | Breaker opens on errors | Calls fail fast | Transactional moves to B; product follows within B's headroom; marketing pauses |
| Provider slow, not down | p99 call time; workers busy | Workers held for seconds | Per-lane pools and timeouts keep it to the slow lane; the unknown-outcome rule per lane |
| Provider answers 429 | 429 rate | Throttled calls | Halve that provider's rate, then raise it slowly |
| Preference store down | Read errors in the decide stage | Cannot check opt-outs | Transactional continues; product and marketing wait, because sending to someone who opted out is worse than a delay |
| Cap store down | Errors on increment | Cannot count across teams | Transactional continues; product uses a strict per-worker cap; marketing waits |
| Bad template version | Render errors per template | That template fails | Pause the template automatically; roll back to the last version |
| Wrong audience on a campaign | Complaints, or the team notices | Messages to the wrong people | Stop endpoint: the cursor stops and workers drop queued sends from a stopped campaign at the last check |
| Bounce storm after a list import | Bounce rate per team | Reputation damage; feedback load | Separate feedback queue; pause the campaign at a bounce threshold |
| Expired messages in a backlog | `expired` count per lane | Late messages dropped | Correct behaviour; alert, because it means a lane is undersized |

## Evolution over time

Nobody builds this first. A common path:

1. **Each team calls a provider directly.** Fast to start. No shared caps, and the first team with a bad list harms everyone's reputation, often without knowing the account is shared. Hoist is here, with one sender.
2. **A shared library and one provider account.** Templates and logging become consistent, but every message shares one queue and one reputation. The first time a newsletter delays sign-in codes, this stage ends.
3. **A service with lanes**, separate sending domains, a suppression list and a status API. This answers the delayed-reset incident.
4. **Preferences, cross-team caps, digests and channel escalation.** This usually follows complaints from users, or a rise in people turning off notifications entirely, which shows up in metrics before anyone reports it.
5. **A second provider per channel, campaign tooling and send-time choice.** This follows the first long provider outage, or the first contract negotiation where being able to switch providers gives you bargaining power.

Each step answers a measured problem. [Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md) shows how to turn queue age and complaint rates into that decision, and [Multi-tenant SaaS architecture](../08-system-design/23-multi-tenant-saas-architecture.md) applies the same fairness ideas when the tenants are customers rather than internal teams.

## What an interviewer probes

| Question | A weak answer | A strong answer |
|---|---|---|
| A campaign and a reset arrive together | "Use a priority queue." | Separate queues, separate worker pools and reserved provider shares, with the drain time computed; plus a separate sending reputation |
| What stops a team marking marketing as transactional? | "Trust the teams." | The template registry fixes the highest lane per template, and review approves it |
| How do you avoid annoying people? | "Let them turn things off." | A cap across teams with reserved headroom, digests, one primary channel with escalation, quiet hours |
| Someone unsubscribes mid-campaign | "We update their preferences." | Check again at send time against an in-memory set of recent opt-outs; size it |
| Exactly once? | "The queue guarantees it." | Name each hop where a copy appears; at least once for transactional, at most once on unknown outcomes for marketing |
| Provider down | "Fail over to another." | Which channels can; keep the second warm; transactional moves, marketing pauses; never fail over on a timeout for marketing |
| How does a caller know what happened? | "Logs." | A send log with a forward-only status, a status API and webhooks at least once with event ids |

## How Hoist would do it

Hoist sends one kind of message today. `lib/mail/index.ts` defines `MailMessage` (`to`, `subject`, `text`) and the `Mailer` interface, whose one method is `send(message)`. It has two implementations. `ConsoleMailer` prints the message and is the default in development and test, and in production only when `HOIST_MAILER=console`. `NullMailer` is the production default: it drops the message and logs that it did so, without the link. `getMailer()` returns whichever applies, or a mailer installed with `setMailer()`, which the file describes as the hook for tests and future providers. In development, `getMailer()` also records the last message per address in `devOutbox()`, and `app/api/dev/outbox/route.ts` serves it to end-to-end tests at `GET /api/dev/outbox?to=…`, returning 404 in production unless `HOIST_DEV_HARNESS=1`.

The one caller is `app/api/auth/reset-request/route.ts`. It calls `guardMutation(request, "reset-request")`, which takes a token from the bucket for that route and the client's address using `AUTH_RATE_LIMITS["reset-request"]` in `lib/auth/rate-limit.ts`: 5 requests, then one every 5 minutes. It then creates a reset token, valid for an hour (`RESET_TOKEN_MS` in `lib/auth/accounts.ts`), and awaits `getMailer().send(...)` inside the request, logging any error. It answers with the same body whether or not the account exists. `PROGRESS.md` lists a real `Mailer` as open work: until one exists, production drops reset emails.

So Hoist is at stage 1, and it should not jump to stage 5. Every problem this chapter solves comes from many teams, many channels or many millions of messages. Hoist has one team, one channel (Case 2 builds email first) and two message types once Case 2's reminders exist. A cross-team cap with one team is a constant. A suppression list, bounce handling and gradually warmed-up sending servers are what a hosted email provider sells. What Hoist does need, the day reminders ship, is the first lesson of this chapter: the reminder backlog must never delay a reset. That takes an interface and two lanes, not a platform.

*Illustrative sketch, not code from the repository. Hoist has no outbox table or provider today.*

```ts
import type { Mailer, MailMessage } from "@/lib/mail";

interface MailOutbox {
  enqueue(lane: "product", message: MailMessage): void;
}

// Both lanes are still `Mailer`s, so callers do not change.
export function createMailLanes(provider: Mailer, outbox: MailOutbox) {
  return {
    // Resets: sent now, inside the request, as the reset route does today.
    transactional: provider,
    // Reminders: written to the outbox. A relay drains it with at most 2 calls in
    // flight and at most 80% of the provider's rate, so resets always have room.
    product: {
      async send(message: MailMessage) {
        outbox.enqueue("product", message);
      },
    } satisfies Mailer,
  };
}
```

Three choices go with it. Buy delivery: install a hosted email provider's adapter with `setMailer`, and let the provider handle bounces and suppression. Send reminders from a separate sending subdomain or stream if the provider supports one, so a reminder that people mark as spam cannot hurt reset delivery. And give each reminder an expiry at the learner's local midnight, the rule Case 2 already applies when the provider is down.

The number at which this stops being enough is not a message count. A hosted provider will carry Hoist's mail at almost any volume Hoist could reach. The shared service starts to pay when either of two things happens: about three product teams send to the same learners, so nobody can see the total each learner receives; or one message type needs more than one channel, such as a reminder sent as a push and escalated to email, so channel choice and caps need a single owner. Before that, a platform is a second system to run, with its own on-call schedule, for problems Hoist does not have. A Hoist-sized version of the multi-channel question is [Exercise 27: Design notification fan-out](../07-practice/27-design-notification-fan-out.md).

For Hoist: we keep `Mailer`, send resets inline in their own lane and send reminders through an outbox capped at part of the provider's rate, giving up shared caps, digests and provider failover, because one team with one channel needs isolation between two message types, and a hosted provider already does the rest.

For the platform: we chose queues, worker pools, provider shares and sending reputations separated by lane, preferences checked at decide time and again before each send, and delivery rules that differ by lane, giving up full use of provider capacity at quiet times and an occasional lost promotional message, because a delayed reset, a doubled campaign or a message after an unsubscribe costs more trust than any of those.

## Key takeaways

- In a notification platform the provider limit is the narrow point, so compute the queue depth and drain time of a campaign and decide who waits behind it before designing anything else.
- Separate lanes need separate queues, separate worker pools, reserved shares of each provider limit and separate sending reputations; a priority field on one queue isolates none of these.
- People see one company, so caps, digests and channel choice must span teams, with headroom reserved so planned marketing cannot use up the slots meant for activity.
- Duplicates appear wherever an outcome is unknown, mostly after timeouts; guard each hop, and choose at-least-once or at-most-once per lane, not per system.
- Feedback from providers is part of delivery: bounces, complaints and dead tokens must reach a shared suppression list, through a forward-only status, on a queue of their own.

## Try it

Write a simulator, under 100 lines, for one email provider limited to 100 sends a second, scaled down from this chapter. Feed it 1 second ticks for 30 minutes: a steady 22 product emails a second, a campaign of 40,000 marketing emails arriving evenly over the first 5 minutes, and one reset every 10 seconds. Run it three ways: one shared first-in, first-out queue; strict priority on one queue; and the reserved shares from this chapter scaled down (15, 40 and 45 a second) with borrowing. For each, report the worst reset wait, the 99th-percentile product wait and the time the campaign finishes. Then add a failure: at minute 10 the provider limit drops to 50 a second for 5 minutes. Finish with one sentence: "we chose X, giving up Y, because Z".

## Senior signals

- They find the narrow point first, here the provider limit, and show with arithmetic how long a campaign holds it and what waits behind it.
- They treat the person receiving messages as the unit that matters, and design caps, digests and unsubscribes across teams rather than within one.
- They state a delivery guarantee per kind of message, name the hop where each duplicate or loss can happen, and accept a cost on purpose rather than promising exactly once.

---

Next: [Case study: typeahead and search autocomplete](09-typeahead-autocomplete.md)
