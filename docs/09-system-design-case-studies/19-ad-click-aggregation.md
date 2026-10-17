# Case study: ad click aggregation

> **Reading time:** 25 minutes
> **Prerequisites:** [Event-driven architecture and streaming](../08-system-design/08-event-driven-architecture.md), [Asynchronous work: queues, workers and the outbox](../08-system-design/05-asynchronous-work.md), [Consistency and coordination](../08-system-design/06-consistency-and-coordination.md), [Case study: a metrics and monitoring system](18-metrics-and-monitoring.md)
> **Summary:** Count billions of clicks per ad per minute accurately enough to bill: event time and watermarks, late events, deduplication, effectively-once counting, skewed keys, and reconciliation against a batch recount.

An **ad click aggregator** counts how many times each ad was clicked in each minute. Advertisers watch those counts on a dashboard, a budget system uses them to stop showing an ad once its daily budget is spent, and the finance team uses them to send invoices.

[Case study: a URL shortener](01-url-shortener.md#deep-dive-click-analytics-off-the-hot-path) already counts clicks from a log, and a small error is fine there. [Case study: a metrics and monitoring system](18-metrics-and-monitoring.md) is looser still: an operational counter off by a fraction of a percent still shows whether the error rate went up.

Aggregation is easy until money depends on it. Once each click is a charge on an invoice, every click must be counted once, in the right minute, even when it arrives late, twice or out of order. A click counted twice is an overcharge; a click dropped is lost revenue; a click in the wrong minute can land on the wrong day's budget and the wrong day's invoice. And because no fast pipeline is right every time, you need a second, slower path that recounts everything from the raw data and proves the fast one right, or shows where it was wrong.

For the platform: we chose a fast stream path for dashboards and budget pacing plus a nightly batch recount that alone drives invoices, giving up a single number that never changes, because the stream cannot cheaply see day-long duplicates or fraud verdicts that arrive hours later, and money needs a number you can rebuild from the raw archive.

For Hoist's content-quality counts: we would keep per-device state on the device and fold it nightly, giving up minute-fresh numbers, because nobody acts on Hoist's counts within a minute and state makes every resend harmless.

Try the design for 20 minutes before reading on, then compare ([How to use this material](../00-how-to-use-this.md) explains why).

## Requirements and non-goals

Some terms first. An **impression** is one showing of an ad to one person. A **click** is that person following the ad to the advertiser's site. An **advertiser** pays for clicks, usually at a price per click set when the ad won its place on the page. A **campaign** groups ads under a shared budget and schedule.

Functional requirements:

- Record every click and send the person on to the advertiser's page without a noticeable delay.
- Report clicks and spend per ad per minute, and roll them up by campaign, advertiser, hour and day.
- Feed the budget system the spend per campaign so far today, so it can stop serving a campaign that has reached its budget.
- Produce, once a day, the billable clicks and spend per ad for the previous day, with invalid clicks removed and a reason recorded for each removal.
- Explain any difference between what a dashboard showed and what an invoice charged.

Non-functional requirements, in priority order:

- **Exact for billing.** The daily billable count must equal a recount from the raw clicks, with each click counted at most once and in the minute it happened.
- **Fresh for dashboards.** A minute's count appears within one minute of that minute ending, at the 99th percentile. Dashboard numbers may change later; they are marked provisional until the daily recount.
- **No lost clicks.** A click that reached the click endpoint ends up in the raw archive, even if every later stage fails for a day.
- **The redirect never waits for counting.** Logging a click must not slow or block the person's redirect.

Non-goals:

- **The ad auction and serving.** Which ad is shown, and at what price, is decided elsewhere. The price arrives with the click.
- **Fraud detection itself.** A separate team builds the models that decide a click is invalid. This design provides the hook: a place in each path where those verdicts are applied, including verdicts that arrive late.
- **Impressions and conversions.** They need the same machinery at far higher volume for impressions. The design should not prevent adding them.
- **Payments.** Invoices go to a billing system with its own ledger ([Case study: a payments ledger](13-payments-ledger.md)).

## Estimates

| Input | Value | Source |
|---|---|---|
| Clicks a day | 10 billion | Assumption |
| Peak | 3 × average | Assumption |
| Active ads | 2 million | Assumption |
| Raw click event | About 500 bytes (ids, two times, price, country, user-agent class, placement, risk signals) | Assumption |
| Compression of raw events in columnar files | 5 to 1 | Assumption; measure it |
| Share of ad-minutes with at least one click | 25% | Assumption |
| Hottest ad at peak | 2% of all clicks | Assumption |
| What one log partition and its consumer handle, including deduplication | 5,000 events a second | Assumption; measure it |

```text
Clicks a second:    10,000,000,000 ÷ 86,400          ≈ 116,000 average
                    × 3 at peak                      ≈ 350,000
Raw bytes a day:    10,000,000,000 × 500 B           = 5 TB
                    ÷ 5 compressed in the archive    = 1 TB a day, about 365 TB a year
Log on disk:        5 TB × 3 replicas × 7 days       = 105 TB (less if the log compresses batches)
Aggregate rows:     2,000,000 ads × 1,440 minutes    = 2.88 billion ad-minutes a day at most
                    × 25% with any clicks            ≈ 720 million rows a day
                    × about 50 B a row               ≈ 36 GB a day
Partitions:         350,000 ÷ 5,000                  = 70 at least; use 256 for headroom
Average partition:  350,000 ÷ 256                    ≈ 1,370 clicks a second at peak
Hottest ad:         350,000 × 2%                     = 7,000 clicks a second, on one key
```

Then the state the stream job holds in memory and on local disk:

```text
Open windows:       720 million rows a day ÷ 1,440 minutes ≈ 500,000 ad-minutes with clicks per minute
                    × 61 minutes kept open (1 now + 60 for late events) ≈ 30 million counters
                    × about 32 B                                        ≈ 1 GB
Dedup ids, 1 hour:  10,000,000,000 ÷ 24 ≈ 420 million click ids in an average hour
                    × about 48 B each (16-byte id, time, store overhead) ≈ 20 GB
                    × 3 in the peak hour                                ≈ 60 GB
                    ÷ 256 partitions                                    ≈ 235 MB a partition
Dedup ids, 1 day:   10,000,000,000 × 48 B                               ≈ 480 GB
```

Three conclusions follow. First, throughput is real but ordinary: about 1,400 small events a second per partition. Second, the deduplication state, not the counters, is the largest thing the stream job holds, and it grows with how long you remember. An hour fits; a day is 480 GB that must be saved and restored after every crash. That is why the stream remembers an hour and the batch path handles the rest of the day. Third, the hottest ad alone sends 7,000 clicks a second to one key, more than one partition's 5,000, and adding partitions does not help, because one key always lands on one partition.

## API

*Illustrative sketch of the API.*

```text
GET /c/<click_token>
    click_token: signed by the ad server; carries impression_id, ad_id, campaign_id,
                 price_micros, placement_id, issued_at
    → 302 Location: <advertiser URL>
      Before answering: verify the signature, assign click_id (random, 128 bits),
      stamp event_time from the server clock, append to the local log buffer.

GET /v1/ads/<ad_id>/clicks?from=2026-10-16T09:00Z&to=2026-10-16T10:00Z&step=minute
    → 200 { series: [ { minute, clicks, spend_micros, status: "provisional" | "final" } ] }

GET /v1/campaigns/<campaign_id>/spend-today
    → 200 { spend_micros, as_of }        used by the budget system
```

The click endpoint is the redirect path from the URL shortener with one change: the token is signed, so nobody can invent a click for an ad they were never shown. Money is held in integer **micros**, millionths of the currency unit, never in floating point, for the reasons [Case study: a payments ledger](13-payments-ledger.md) gives.

## High-level design

```text
browser ── GET /c/<token> ──> click endpoint (many servers, many regions)
                               verify, assign click_id, stamp event_time,
                               choose the partition key, append to local disk buffer
                               │                                         └── 302 to advertiser
                               ▼
                    durable log, topic "clicks", 256 partitions, keyed by ad_id
                    (hot ads keyed by ad_id + salt), 7 days retention
                     │                                         │
                     ▼                                         ▼
     stream aggregator                                  archiver
     ├─ dedup by click_id (state, 1-hour expiry)        writes raw events to object
     ├─ validity hook (fast rules, reason codes)        storage as columnar files,
     ├─ tumbling 1-minute windows by event_time         partitioned by ingest hour
     ├─ watermark; late events update closed windows    │
     └─ checkpoint: offsets + state, together           ▼
                     │                           raw archive (kept 13 months)
                     ▼                                         │
     aggregate store: (ad_id, minute, salt)                    ▼
     upsert absolute counts, status = provisional      nightly batch recount
                     │                                  dedup over the whole day,
                     │                                  apply late fraud verdicts,
                     ▼                                  count by event minute
     dashboards, budget system                                 │
                     ▲                                         ▼
                     └──────── reconciliation ◄──── final daily counts ──> invoices
                               compare per ad per day; write correction records
```

The two paths share one rule: both count a click in the minute of its `event_time`, the time the click endpoint stamped. If the stream used one time and the batch another, every click near a minute boundary would disagree, and reconciliation would report noise forever.

## Data model

| Table | Key | Columns | Notes |
|---|---|---|---|
| Raw click (log and archive) | `click_id` | `impression_id`, `ad_id`, `campaign_id`, `advertiser_id`, `event_time`, `ingest_time`, `price_micros`, `placement_id`, `country`, `ua_class`, `ip_prefix_hash`, `partition_key` | Append only. The address is reduced to a hashed prefix before it is written |
| Minute aggregate | (`ad_id`, `minute`, `salt`) | `clicks`, `invalid_clicks`, `spend_micros`, `last_offset`, `status` | Written by the stream. `salt` is empty for ads that were never split |
| Daily final | (`ad_id`, `day`) | `billable_clicks`, `invalid_clicks`, `spend_micros`, `batch_run_id` | Written by the nightly batch; replaced whole on a rerun |
| Correction record | (`ad_id`, `day`, `batch_run_id`) | `stream_clicks`, `final_clicks`, `delta`, `reasons` (counts per reason code) | Append only. Explains the change from provisional to final |

The minute aggregate stores absolute counts for its key, not increments. Writing "this window now holds 41 clicks" twice leaves 41. Writing "add 3" twice leaves an error. That one choice makes most of the effectively-once design below work.

## Deep dive: windows and time

[Data pipelines and analytics](../08-system-design/20-data-pipelines-and-analytics.md#event-time-processing-time-and-late-data) defines event time, processing time, watermarks and allowed lateness for a nightly job. Here they run continuously, minute by minute, and the reasons behind each choice change because money is involved.

**Which time.** The click happened when the person clicked. The nearest trustworthy clock to that moment is the click endpoint's, so `event_time` is stamped there, by a server whose clock the time service keeps within milliseconds of the others. The browser's clock is never used for billing: it can be wrong by hours, and anyone can set it. If clicks are ever reported by an app that buffers them while offline, use the rule Hoist's server uses for device times, described in [How Hoist would do it](#how-hoist-would-do-it): accept the past, and clamp the future to server time plus a small allowance.

**Processing time** is when the aggregator sees the event. It lags event time because of buffering, a slow link between regions, a restarted consumer or a partition that is behind. Counting by it would be simpler and wrong: a click at 23:59:58 that reaches the aggregator at 00:00:03 would be charged to the next day's budget.

**Tumbling windows.** A **tumbling window** is a fixed-size, non-overlapping slice of event time: 09:00:00 up to but not including 09:01:00, then the next minute, and so on. Each click falls in exactly one, and every larger unit (hour, day) is a sum of whole minutes.

**Watermarks.** Each partition's consumer tracks the largest event time it has seen and subtracts a margin, say 30 seconds, chosen from the measured delay of 99.9% of events (assumption). The job's watermark is the minimum over all its input partitions. When the watermark passes 09:01:00, the job emits window 09:00 for every ad, marked provisional. With a 30-second margin that happens about 30 seconds after the minute ends, inside the one-minute requirement.

The minimum over partitions has a sharp consequence. One partition that falls behind holds back every ad's results, not only the ads on that partition. A partition with no traffic does the same, because its largest event time stops moving. Stream frameworks let a consumer mark itself idle after a quiet period so it stops holding the watermark. You still need an alert on the gap between the job's watermark and the wall clock, because that gap is the delay every dashboard feels.

A worked example for one ad, with the margin at 30 seconds:

| Click | Event time | Arrives at aggregator | Watermark when it arrives | What happens |
|---|---|---|---|---|
| A | 09:00:12 | 09:00:13 | 08:59:43 | Counted in window 09:00 |
| B | 09:00:58 | 09:01:20 | 09:00:50 | Counted in window 09:00, still open |
| (none) | | about 09:01:31 | passes 09:01:00 | Window 09:00 emitted: 2 clicks |
| C | 09:00:41 | 09:04:05 | 09:03:35 | Late: window 09:00 updated to 3 and emitted again |
| D | 09:00:30 | 10:17:00 | 10:16:30 | Too late for the stream; counted only by the batch |

**Events later than the watermark.** There are three choices, and this design uses two of them.

| Choice | Good | Bad |
|---|---|---|
| Drop them | No extra state | Lost money; unacceptable for billing |
| Update the closed window and emit it again | Dashboards converge within the lateness window | Window state lives longer; readers must accept a changed value |
| Send them to a side output for the batch path | No unbounded state | The stream's number stays short until the daily recount |

The stream keeps each window for 60 minutes after the watermark passes it; a late event in that period changes the count, and the job upserts the new absolute value. After that, a late event goes to a "too late" side output that is only counted as a metric. It is not lost: the archiver wrote it like every other click, and the batch counts it. Those 60 minutes cost about 1 GB of counters. If the "too late" rate rises above, say, 0.01% of clicks (assumption), the margins no longer fit the traffic, and that alert tells you before reconciliation does.

## Deep dive: deduplication and effectively-once counting

Duplicates come from two different places, and they need two different keys.

| Kind | Example | Key | Where it is removed |
|---|---|---|---|
| Delivery duplicate | The click server's append times out after the log stored it, and the server retries; a consumer restarts and rereads | `click_id`, assigned once at the endpoint | Stream dedup state (1 hour) and batch (whole day) |
| Behaviour duplicate | A person double-clicks, or reloads the redirect | `impression_id`, plus a business rule such as "one billable click per impression" | Validity hook, as an invalid click with a reason code |

Mixing these up is a common mistake. If the endpoint built `click_id` from the impression, a delivery retry and a real second click would look the same, and the second click would vanish as a technical duplicate instead of being kept as invalid with a reason. If it assigned a new random id on every append attempt, a retry would look like a new click. The rule is: the id is created once, when the event is created, and every retry of that event carries it.

**Keyed deduplication state.** The aggregator keeps the set of `click_id`s it has seen in the job's local state store, split so each partition's consumer holds only its own partition's ids. Each id is kept until the stream stops accepting its click's window, 60 minutes after the watermark passes the end of that minute (see the lateness rule above), so every copy the stream can still count is checked against the set. An event whose id is already in the set is counted as a duplicate metric and dropped. Because the log is keyed by ad, every copy of one click lands on the same partition, so the check needs no lookup across machines. Do not replace this set with a Bloom filter to save memory. A false positive drops a real click, and at a 1% false-positive rate that is 100 million unbilled clicks a day.

**Effectively-once.** [Event-driven architecture and streaming](../08-system-design/08-event-driven-architecture.md#ordering-partitions-and-the-exactly-once-myth) explains why exactly-once delivery stops at the edge of the streaming platform. This design does not need it. It needs every click's effect on the aggregate store to happen once, however many times the click is processed. That property is called **effectively-once**, and here it is built from three parts.

1. **A checkpoint that holds offsets and state together.** Every 30 seconds the job saves, as one unit, the log offset it has reached on each partition, the dedup set and the open windows. After a crash it restores the last checkpoint and rereads the log from those offsets. The dedup set and the counters are exactly as they were when the offsets were saved, so each reread event is counted once in the restored state.
2. **Idempotent writes to the aggregate store.** Rereading after a crash means some window results are written a second time. Each write is an upsert of the absolute count for (`ad_id`, `minute`, `salt`). Writing the same value twice changes nothing.
3. **A guard against an older writer.** During a restart, a paused old copy of a consumer can wake up and write a stale count after the new copy wrote a newer one. Each row is fed by exactly one partition, so its offsets can be compared. Each upsert carries `last_offset`, the highest offset of that partition that the count includes, and the store keeps the row with the higher offset. Within one key, counts only grow as offsets advance, so "higher offset wins" and "larger count wins" agree, and writes can arrive in any order. This is a fencing rule like the one in [Consistency and coordination](../08-system-design/06-consistency-and-coordination.md), carried in the data itself.

*Illustrative sketch, not code from any real system:* the conditional upsert.

```sql
INSERT INTO minute_aggregate (ad_id, minute, salt, clicks, spend_micros, last_offset, status)
VALUES (:ad_id, :minute, :salt, :clicks, :spend_micros, :last_offset, 'provisional')
ON CONFLICT (ad_id, minute, salt) DO UPDATE
SET clicks = excluded.clicks,
    spend_micros = excluded.spend_micros,
    last_offset = excluded.last_offset
WHERE excluded.last_offset > minute_aggregate.last_offset;
```

What this does not cover is anything that needs a memory longer than an hour. A copy that arrives after its window has closed is too late for the stream and is counted only by the batch, which deduplicates over the whole day plus a margin. Rules that span hours, such as a second click on the same impression three hours later, or a fraud verdict that arrives overnight, are also left to the batch. Keeping a whole day open in the stream would need a whole day of ids, and the estimate already made this decision for you: that is 480 GB of stream state, and a batch job can sort 10 billion ids with far less risk than a stream job can save 480 GB every 30 seconds.

## Deep dive: skew

**Skew** means some keys carry far more traffic than others. Ad clicks are heavily skewed: a few ads in a large campaign, or one that is widely shared, draw a large share of all clicks. The estimate put the hottest ad at 7,000 clicks a second against a partition's 5,000.

Without a fix, the hot ad's partition receives about 1,370 ordinary clicks a second plus 7,000 for the hot ad: 8,370 against a capacity of 5,000. Its consumer falls behind by about 3,400 events a second, two million after ten minutes. It reads only 5,000 of every 8,370 events that arrive, so its position in event time slips by about 24 seconds every minute (40% of each minute): after ten minutes it is about four minutes behind, and the gap keeps growing. Because the job's watermark is the minimum over partitions, every ad's dashboard is that stale, and the budget system is spending against old numbers for every campaign.

**Salting.** The fix is to split the hot key. The click endpoint keeps a list of hot ads, published every minute by the aggregator from its own counts. For an ad on the list, the partition key becomes `ad_id` plus a **salt**, a small number from 0 to 15. The hot ad's 7,000 clicks a second now spread over 16 keys, about 440 a second each, on up to 16 partitions. Each partition counts its share of the window and writes a partial row (`ad_id`, `minute`, `salt`). A query, or a small second stage, sums the partial rows for (`ad_id`, `minute`). This is **re-aggregation**: counting in parts, then adding the parts.

Two details decide whether salting stays correct.

- **The salt must come from the click id, not from chance.** Use `hash(click_id) mod 16`. A random salt would send the original and its retry to different partitions, each with its own dedup set, and both would be counted.
- **The key is chosen once, when the event is created, and stored in the event** as `partition_key`. If an ad joins the hot list between a click's first append and its retry, a fresh choice would send the retry somewhere else. Storing the key in the event means every retry goes where the original went.

An ad that joins the hot list mid-minute has some of that minute's clicks under its plain key, with an empty salt, and the rest under salts 0 to 15. The query sums every row for (`ad_id`, `minute`), whatever the salt, so the total is still right. Each click was counted on exactly one partition, and the two rules above keep all copies of that click on that partition.

| Option | Good | Bad |
|---|---|---|
| Salt only hot ads, sum on read | Normal ads cost nothing extra; hot ads spread out | A hot list to publish; a query sums up to 17 rows per minute |
| Always two stages: key the log by click id, pre-aggregate, then re-key by ad | No hot list; even load everywhere | Every click crosses the network twice; more state and more components to run |
| Bigger partitions, faster consumers | Nothing new to build | One key still lands on one consumer; the next larger ad breaks it again |

This design salts only hot ads. Skew affects a few hundred ads out of 2 million, and paying for a second network hop for all of them to help a few is poor value. [Case study: a leaderboard](05-leaderboard.md) and [Case study: a distributed cache](04-distributed-cache.md) meet the same hot-key problem in other forms.

## Deep dive: correctness for billing

The stream is fast and usually right. Billing needs a number that is right, that anyone can rebuild, and that comes with an explanation of how it differs from what the advertiser saw during the day. That is the job of the raw archive, the nightly batch recount and reconciliation.

**The raw archive.** The archiver reads the same log and writes every raw event to object storage as compressed columnar files, partitioned by ingest hour, so a late event lands in a new file and no file ever changes. It does no deduplication and no filtering: it is the record of what the click endpoints received, and the only input the batch trusts. Keep it as long as an advertiser may dispute an invoice, assumed here to be 13 months, about 400 TB at 1 TB a day. The log keeps 7 days, so a failed archiver has a week to catch up.

**The nightly batch recount.** At 06:00 UTC the job counts the previous UTC day. It reads the archive files for that day's ingest hours plus the next 6 hours, so events that arrived a little late are included, and it:

1. Deduplicates on `click_id` across the whole set, keeping the copy with the earliest `ingest_time`.
2. Applies the validity rules, including fraud verdicts that arrived after the stream counted the click. The fraud team publishes lists of invalid `click_id`s and invalid sources, each with a reason code.
3. Applies the behaviour rules, such as one billable click per `impression_id`.
4. Counts billable clicks and sums `price_micros` per ad per event minute, then per day.
5. Writes the result as the daily final partition for that day, replacing any earlier run's output.

Because it replaces a whole partition instead of adding to one, running it twice gives the same answer, so a failed run is safe to retry. Clicks that arrive after the 6-hour margin are counted by a smaller restatement run the next night, and any change it makes produces a new correction record.

**The validity hook.** The stream has its own place for invalid clicks: a step after dedup that applies fast rules, such as a known bot user agent or an address prefix on a block list, and counts those clicks as `invalid_clicks` with a reason code instead of dropping them. The same rules run again in the batch, with slower and better information. This design does not decide what is fraud. It guarantees that every verdict, early or late, is applied at one point in each path, that invalid clicks are kept and counted rather than deleted, and that each has a reason an advertiser can be shown.

**Reconciliation.** When the batch finishes, a reconciliation job compares, per ad per day, the stream's total (the sum of its minute rows) with the batch's final count.

| Difference | Usual cause | Action |
|---|---|---|
| Batch lower by a small share | Late fraud verdicts; repeat clicks on one impression hours apart | Expected. Write a correction record with counts per reason |
| Batch higher by a small share | Clicks later than the stream's 60-minute lateness window | Expected if the "too late" metric predicted it; alert if not |
| Large difference on one ad | A salting bug, a stuck partition, a bad deploy | Alert; hold that advertiser's invoice until a person looks |
| Small difference on every ad, in the same direction | A rule that differs between the paths, a gap in the archive, a schema change one path missed | Page the owning team; hold all invoices for the day |

Set the thresholds from history, for example a difference of 0.5% per ad (assumption), and chart the overall difference every day. A slow rise in that number is the earliest warning that the stream has a bug.

**Correction records, not overwrites.** The advertiser saw provisional numbers all day; the invoice uses the final ones. Changing the dashboard silently would make the advertiser doubt every number. So each change is written as an append-only correction record: what the stream counted, what the batch counted, and how many clicks were removed for each reason. The dashboard shows the final number, labels the day final, and links to the explanation. This is the discipline from [Case study: a payments ledger](13-payments-ledger.md): you never edit a number someone relied on; you add a record that explains the change.

**Budget pacing.** The budget system uses the stream's spend, so it will sometimes overspend by the stream's delay. Invoices come from the batch, so write a business rule, such as "spend may exceed the daily budget by up to 2% (assumption), and the excess is not charged", and measure it.

## Failure modes

| Failure | What happens | Response |
|---|---|---|
| Click endpoint cannot reach the log | Clicks pile up in the server's buffer | Keep redirecting; buffer on local disk for up to 24 hours; alert on buffer age. Never block the redirect on the log |
| A click server's clock drifts | Its clicks land in the wrong minute in both paths | Alert on drift from the time service; remove the server from rotation beyond 1 second of drift |
| Stream job crashes | Dashboards stop for a few minutes | Restore the last checkpoint and reread from its offsets; upserts make the repeated writes harmless |
| One partition falls behind (a hot ad, a slow disk) | The job's watermark stalls for every ad | Alert on watermark lag; salt the hot ad; move the partition's consumer |
| Dedup state lost or corrupted | Some duplicates counted by the stream | Restore an earlier checkpoint; the batch removes the rest; reconciliation shows how many |
| Aggregate store down | The job cannot write | The job slows its reads; the log holds 7 days; dashboards show "delayed" with the watermark time |
| Archiver down | The raw archive has a gap | The log holds 7 days; alert after an hour; the batch refuses to run on a day with a known gap |
| Batch job fails | No final counts for yesterday | Rerun; it replaces its partition, so reruns are safe; invoices wait; dashboards stay provisional |
| A deploy changes how one path reads an event | Stream and batch disagree on every ad | One shared event schema and parsing library for both paths; reconciliation catches what slips through |
| A bot surge | A spike of clicks on some ads | The validity hook marks known patterns; the batch applies later verdicts; overspend stays within the stated rule |

## Evolution over time

1. **Start with batch only.** Click servers write logs to files, an hourly job ships them to object storage, and a nightly job counts them. This is exact and is all billing needs. Dashboards show yesterday.
2. **Add the stream** when advertisers or the budget system need numbers within minutes. Count by event time from the start; switching later changes every number people have seen.
3. **Add stream deduplication** when reconciliation shows a duplicate rate advertisers would notice each morning, for example above 0.1% (assumption).
4. **Add salting** when the watermark lag alert first fires because of one ad, not before.
5. **Automate reconciliation and correction records** before provisional numbers are shown to advertisers, so the answer to "why did yesterday's number fall?" already exists.
6. **Go multi-region** when click latency from far regions matters. Aggregation then reads every region's log, so the watermark must allow for a whole region being slow ([Multi-region and geo-distribution](../08-system-design/15-multi-region-and-geo-distribution.md)).

## What an interviewer probes

| Probe | What a strong answer covers |
|---|---|
| "Do the numbers." | Clicks a second at peak, raw bytes a day, aggregate rows a day, the stream's state, and that dedup state, not counters, is the largest part |
| "Which time do you count by?" | Event time stamped at the click endpoint, the same field in both paths; why processing time charges the wrong day |
| "What about late events?" | The watermark as the minimum over partitions; a lateness window that updates closed windows; a side output after that; the batch counts everything |
| "How do you avoid double counting?" | Delivery versus behaviour duplicates and their keys; offsets and state saved together; idempotent upserts of absolute counts; a guard against stale writers |
| "Isn't exactly-once enough?" | It ends where the stream writes outside the platform; effectively-once is built from idempotent writes |
| "One ad gets 2% of traffic." | One key on one partition; the stalled watermark for every ad; a salt from the click id; re-aggregation |
| "How do you know the numbers are right?" | Raw archive, nightly recount, reconciliation with thresholds, correction records instead of overwrites |
| "Where does fraud fit?" | A hook in both paths, invalid clicks kept with reason codes, late verdicts applied by the batch |

## How Hoist would do it

Hoist has no ads, but it does count: active minutes, XP and completed items per learner per day, shown on the dashboard and used for streaks and daily goals. It met the double-counting problem and solved it with state instead of deltas, which is exactly what a click stream cannot do.

The row is `activity_days` in `lib/db/schema.ts`, keyed by `(user_id, day)`. Its `sources` column holds per-device counters, `{ [deviceId]: { minutes, xp, items } }`. On the device, `recordActivity` in `lib/progress/local.ts` adds to that device's own counter and then emits an event carrying the device's absolute counts for the day, not the amount just added. `mergeActivity` in `lib/progress/merge.ts` merges two copies by taking the larger counter for each device, and `activityFromSources` sums across devices, with minutes capped at 1,440 (`MAX_MINUTES_PER_DAY`). `DECISIONS.md`, under "Merge rules", records why: totals that are summed per day and capped, and also idempotent, need per-device counters. Under "Sync protocol", it says events are state-based, so applying one twice or out of order changes nothing, and the server keeps no table of processed ids.

Why does that work for Hoist and not for ad clicks? Each Hoist device is both the producer of the events and the holder of the running total. It can resend its count for today as often as it likes, because the larger of two copies of the same counter is that counter. A click has no such owner. It comes from a browser that will never send anything again, and passes through servers, retries and logs before anything counts it. Only its id makes it distinct, so the aggregator has to remember ids. The aggregator's upserted count per (`ad_id`, `minute`, `salt`) does copy Hoist's idea, with each salt playing the part of a device, but it can only build those counters after deduplicating a stream of single clicks.

Hoist also has a simple rule for event time. In `lib/progress/server.ts`, `eventsToProgress` clamps an activity event's time to `now + FUTURE_SLACK_MS`, which is 10 minutes, and then `isPlausibleLocalDay` (`lib/progress/days.ts`) checks that the learner's local day is within one day of the UTC day of that time. A device clock running fast cannot claim the future, and old events are accepted, because rejecting them would erase offline study. A minute of activity is defined by `ACTIVE_MINUTE_MS` in `lib/progress/activity.ts`: every 60 seconds, if the page is visible and there was keyboard or pointer input in the last minute, the device records one minute. That is a tumbling one-minute window, decided on the device by processing time, which is fine because nobody is billed for it.

The aggregation Hoist might one day need is content quality: which exercises learners fail most. [Observability for frontend engineers](../04-systems/06-observability.md#privacy-is-a-design-constraint) names the signal, first-attempt pass rate and attempts until pass per task, and sets the limits: never send learner code, aggregate on the device, make product analytics opt-in, keep data on Hoist's own server, and keep the privacy page true. Today `app/privacy/page.tsx` says "No analytics, advertising or third-party trackers", and Hoist stores completions and solution reveals but not failed attempts. So the first change is to that page, plus a settings toggle that defaults to off.

The Hoist-shaped version is the activity pattern again. For each local day and each task, the device keeps `{ attempts, passedOnAttempt, revealed }` and sends those absolute values after the day ends, under a random per-install id. The collection endpoint applies the same time rules as sync. A nightly job keeps the larger value per (install, task, day), so a resend changes nothing and no set of seen ids is needed. It then counts per task and leaves out any task with fewer than 20 learners that week, so a report cannot point at one person. [Data pipelines and analytics](../08-system-design/20-data-pipelines-and-analytics.md#what-i-would-choose-for-hoist) keeps such data out of `data/hoist.db`, and the practice exercise [Design a learner metrics pipeline](../07-practice/26-design-a-learner-metrics-pipeline.md) designs it in full.

```text
Daily learners:          100,000                                   (chapter 1 assumption)
Opted in:                × 20%                    = 20,000         (assumption)
Tasks attempted a day:   × 10 each                = 200,000 rows a day (assumption)
Rate if spread evenly:   200,000 ÷ 86,400 s       ≈ 2.3 a second, about 7 at peak
Per year:                200,000 × 365 × 100 B    ≈ 7.3 GB
```

That is two rows a second, not 350,000 clicks. No stream, no watermark, no salting. For Hoist we chose device-side state counters folded by a nightly job, giving up minute-fresh numbers, because a content author reads a failure report once a week, and state makes every resend harmless without a deduplication store.

## Key takeaways

- Counting is easy until money depends on it; then every click must be counted once, in the minute it happened, however late, duplicated or out of order it arrives.
- Count by the event time stamped at the click endpoint, use that same field in every path, and remember that the job's watermark is the minimum over partitions, so one slow or hot partition delays everyone.
- Effectively-once comes from saving offsets and state together, deduplicating by a click id assigned once, and upserting absolute counts with a guard against older writers.
- Split a hot key with a salt derived from the click id, chosen once and stored in the event, then sum the parts; a random salt or a later choice breaks deduplication.
- Keep a raw archive and a nightly batch recount as the source of truth for invoices, reconcile it with the stream every day, and explain each change with an append-only correction record.

## Try it

Change one assumption: a product launch makes a single ad receive 20% of all clicks for 15 minutes at peak. In under an hour, redo the arithmetic with every step shown: that ad's clicks a second, how many salts keep each sub-key under 5,000 a second with room to spare, how far behind an unsalted partition would fall in 15 minutes, and how long the hot list takes to react if it is published every minute. Then write under 300 words on what happens to the watermark, the dedup state and reconciliation during those 15 minutes, and end with one sentence of the form "we chose X, giving up Y, because Z". Label every invented number "Assumption", and check your write-up against the [system design doc template](../templates/system-design-doc.md).

## Senior signals

- They separate the fast number from the billing number at the start, say which one money depends on, and design the slow path that proves the fast one right.
- They ask where every duplicate and every late event comes from, give each kind its own key and its own place of removal, and show what each choice costs in bytes of state.
- They plan the explanation as well as the count: correction records, reason codes and reconciliation thresholds exist before the first advertiser asks why a number changed.

---

Next: [Case study: a recommendation system](20-recommendation-system.md)
