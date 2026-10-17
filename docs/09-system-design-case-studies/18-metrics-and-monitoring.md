# Case study: a metrics and monitoring system

> **Reading time:** 26 minutes
> **Prerequisites:** [Observability for frontend engineers](../04-systems/06-observability.md), [Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md), [Operating what you ship](../05-delivery/08-operating-what-you-ship.md), [Case study: a distributed key-value store](03-key-value-store.md)
> **Summary:** A time-series metrics platform: series and the cardinality that sinks them, a write path with compression, downsampling and retention, percentiles done right, and alerting that keeps working when everything else is down.

A **metrics system** collects numbers from machines and programs at a fixed interval, stores them as time series, answers questions such as "what was the checkout error rate over the last six hours?", and wakes a person when a number crosses a line. It is the system you lean on hardest during an outage, so it must not go down with the rest.

The argument of this chapter: a metrics system is a specialised database whose cost is set by the number of distinct series, not by traffic, so the most important design decision is which labels are allowed. A service that doubles its requests adds almost nothing to the bill. One label with a million values can double it overnight.

[Observability at scale](../08-system-design/22-observability-at-scale.md) treats telemetry from the side of the team that emits it: cardinality budgets, sampling and trace context. This chapter takes the other side and designs the store that receives it. Every number that does not cite a source is an **assumption**. Try the design yourself for 20 minutes before reading on, then compare ([How to use this material](../00-how-to-use-this.md) explains why).

## Requirements and non-goals

The platform serves every engineering team in one company.

- **Collect** from about 10,000 hosts and services, each exposing about 2,000 series, at a 15-second interval.
- **Query** any series at full resolution for the last 15 days, and at reduced resolution for 13 months, so this year's seasonal peak can be compared with last year's.
- **Dashboards** load in under 2 seconds at the 95th percentile for queries that cover up to 7 days and up to 100,000 series.
- **Alerts** are evaluated every 30 seconds, and an alert reaches a person within 2 minutes of its rule starting to fire (after any hold duration the rule sets).
- **Keep alerting when production is down**, including when the network, the cluster scheduler or the identity provider that production depends on has failed.
- **Protect itself.** One team's mistake must not slow ingestion or queries for every other team.

Non-goals remove whole systems from the design:

- **Logs are a non-goal.** Logs are records of individual events, stored and searched by text and fields, which needs an index per event rather than per series; they belong in a separate log store.
- **Traces are a non-goal.** A trace follows one request across services as a tree of timed steps, which needs storage keyed by trace id and sampling decisions that a metrics store does not make.
- **No exact counts for billing.** Metrics may lose a few points during failures; billing-grade counting is [Case study: ad click aggregation](19-ad-click-aggregation.md).

## Estimates

The inputs are the ones in the requirements: 10,000 targets, 2,000 series each, one sample every 15 seconds, 13 months of retention. A **target** is one thing the platform collects from, such as a host or one instance of a service. A **sample** is one value of one series at one moment.

```text
Series
  Active series:        10,000 targets × 2,000                     = 20,000,000 series

Write rate
  Samples a second:     20,000,000 ÷ 15 s                          ≈ 1,330,000 samples a second
  Samples a day:        1,330,000 × 86,400 s                       ≈ 1.15 × 10^11 samples a day

Bytes a day
  Raw:                  8-byte timestamp + 8-byte float = 16 bytes
                        1.15 × 10^11 × 16 bytes                    ≈ 1.84 TB a day
  Compressed:           1 to 2 bytes a sample (typical range; assumption, measure your data)
                        1.15 × 10^11 × 1 to 2 bytes                ≈ 115 to 230 GB a day

Thirteen months (about 395 days), before replication
  Raw, no compression:  395 × 1.84 TB                              ≈ 727 TB
  Compressed, no downsampling:  395 × 115 to 230 GB                ≈ 45 to 91 TB

With downsampling (use the 2-byte upper end; a rollup point keeps 4 values: sum, count, min, max)
  Raw for 15 days:      15 × 230 GB                                ≈ 3.45 TB
  5-minute rollups, 90 days:
                        288 points × 4 values × 2 bytes = 2,304 bytes per series a day
                        × 20,000,000 = 46 GB a day × 90            ≈ 4.15 TB
  1-hour rollups, 395 days:
                        24 × 4 × 2 = 192 bytes per series a day
                        × 20,000,000 = 3.84 GB a day × 395          ≈ 1.52 TB
  Total:                3.45 + 4.15 + 1.52                         ≈ 9.1 TB, against 91 TB without

Memory for the newest data
  Index per active series: about 4 KB (assumption)
                        20,000,000 × 4 KB                           = 80 GB
  Two copies for safety:                                            = 160 GB
  Ingest nodes:         40,000,000 series ÷ 2,000,000 per node (assumption; measure) = 20 nodes
  Per node:             2,000,000 ÷ 15 s ≈ 133,000 samples a second, 8 GB of index
```

Now add one label. Take a request counter on the 2,000 web-server instances in the fleet, labelled by 20 route templates and 3 status classes: 2,000 × 20 × 3 = 120,000 series, well inside the budget. A team adds `user_id` "to see who is affected". Assume 2,000,000 users a day, each touching 4 route-and-status pairs, with their requests spread over 3 instances.

```text
New series in one day:  2,000,000 users × 4 pairs × 3 instances    = 24,000,000 series
Compared with before:   24,000,000 ÷ 120,000                       = 200 times the metric
Compared with the platform: 24,000,000 ÷ 20,000,000                = 1.2 times every series anyone has
Extra index memory:     24,000,000 × 4 KB                          ≈ 96 GB, before the second copy
Samples per new series: most see one or two requests, then sit at the same value for the rest of the day
```

Four results matter. First, the write rate is set by series and interval alone; ten times the traffic changes the values in the samples, not their number. Second, compression is the difference between hundreds of terabytes and tens. Third, downsampling buys another factor of 10, at the price of old data answering fewer questions. Fourth, one label on one metric can more than double the platform's memory in a day. So the design spends more effort on what it refuses than on what it stores.

## API

*Illustrative sketch of the API.* The query language is shown in a style similar to PromQL, the query language of the open-source Prometheus project; the details are not that project's.

```text
POST /v1/samples                       batch from a collector, compressed
     { series: [ { labels: { __name__: "http_requests_total", service: "checkout",
                             route: "/api/orders", status_class: "5xx", instance: "web-17" },
                   samples: [ [1792145400000, 1043], [1792145415000, 1051] ] } ] }
     → 204 | 400 { rejected: [...], reason } | 429 { reason: "series_limit", tenant, limit }

GET  /v1/query_range?expr=…&start=…&end=…&step=60s
     expr: sum by (route) (rate(http_requests_total{service="checkout", status_class="5xx"}[5m]))
     → 200 { series: [ { labels, points: [[t, v], ...] } ], stats: { seriesTouched, samplesRead } }

PUT  /v1/alert-rules/checkout-errors
     { expr:   "sum(rate(http_requests_total{service=\"checkout\",status_class=\"5xx\"}[5m]))
                / sum(rate(http_requests_total{service=\"checkout\"}[5m])) > 0.05",
       for: "5m", labels: { severity: "page", team: "checkout" },
       annotations: { summary: "Checkout error rate above 5%", runbook: "https://…" } }
     → 200
```

The write response names the tenant and limit when it refuses new series, so the team that caused it can see why. The query response reports what it touched, so expensive dashboards are visible. An alert's `for` duration means the condition must stay true that long before it fires, which filters out single bad scrapes.

## High-level design

```text
 targets (hosts, service instances, each exposing /metrics)
     │  scraped every 15 s
     ▼
 collectors, two per cluster (A and B scrape the same targets)
     │  relabel, drop banned labels, batch, compress, push
     ▼
 ingest tier ── distributor: checks limits, dedups the A/B pair,
     │          hashes each series id to 2 ingesters
     ▼
 ingesters ── write-ahead log on local disk
     │        in-memory head block (last ~2 hours of every series)
     │        every 2 hours: cut an immutable block, upload
     ▼
 block storage (object store) ◄── compactor: merges 2-hour blocks into day blocks
     │                         ◄── downsampler: writes 5-minute and 1-hour rollup blocks
     ▼
 query tier ── query frontend: splits by day, caches, enforces limits
     │         queriers: fan out to ingesters (recent) and block storage (older)
     ▼
 dashboards, ad hoc queries

 alert evaluator (a pair, beside the ingesters) ── reads recent data every 30 s
     ▼
 notifier (a pair) ── dedups, groups, routes ──► pager, chat, email
```

The distributor is the gate where label rules and limits live. Block storage is an object store, cheap and replicated by its provider. Alerting runs as its own pair of processes next to the newest data, so it depends on neither the query tier nor long-term storage.

## Data model

A series is a metric name plus a set of labels. A **label** is a key and value, such as `route="/api/orders"`. Two series are the same series only if every label matches exactly; change one value and you have a new series. Most stores treat the metric name as one more label, conventionally called `__name__`, so the identity is a single sorted set of pairs.

*Illustrative sketch, not code from the repository.*

```ts
type Labels = Record<string, string>;         // includes __name__
type Sample = { t: number; v: number };       // t: milliseconds since the epoch; v: a 64-bit float

/** The labels in a fixed order; the series id is a hash of this string, so every node computes the same id. */
function seriesKey(labels: Labels): string {
  return Object.keys(labels)
    .sort()
    .map((k) => `${k}=${JSON.stringify(labels[k])}`)
    .join(",");
}
```

Three kinds of metric cover nearly everything:

| Kind | What it records | Example | How you read it |
|---|---|---|---|
| Counter | A total that only rises, and resets to zero when the process restarts | `http_requests_total` | Take its rate over a window; a drop means a restart, not negative traffic |
| Gauge | A value that goes up and down | `memory_used_bytes`, `queue_depth` | Read it directly, or take the minimum, maximum or average over a window |
| Histogram | Counts of observations in fixed buckets, plus their sum and count | `http_request_duration_seconds` with buckets at 0.01, 0.05, 0.1, 0.5, 1, 5 s | Add buckets across series, then estimate a percentile from the merged counts |

A histogram is stored as one counter series per bucket, plus a sum and a count, so 10 buckets make 12 series for each label combination. [Observability at scale](../08-system-design/22-observability-at-scale.md) works through that multiplier for Hoist's own routes.

Each ingester keeps an **inverted index**: for every label pair, such as `service="checkout"`, a sorted list of the ids of the series that carry it. A query with several conditions intersects those lists. The index is why each active series costs memory whether it receives one sample a day or one every 15 seconds.

## Deep dive: the data model and cardinality

**Cardinality** is the number of distinct series. For one metric, the worst case is the product of the number of values each label can take. The estimate showed why it rules the design: memory, index size, write rate, block size, and the cost of every query that touches a metric all grow with the series count.

### Series identity

Because identity is the full label set, some changes that look harmless split one line on a graph into many.

- **A label that changes per process**, such as a process id or a container name that includes a random suffix, starts a new series on every restart. The old one stays in the index until its head block is cut, and in blocks for the whole retention period. This is **churn**: series created and abandoned. A fleet that redeploys often carries several times more series over a day than are active at any moment.
- **Renaming a label** breaks continuity. A dashboard that compares this month with last month now compares two different series. Treat label names as a public API: add the new one, run both for as long as dashboards compare across time, then remove the old one.
- **Label values that are templates, not instances.** A route label must be `/api/orders/[id]`, never `/api/orders/81723`. One untemplated route adds a series for every id anyone requests.

### Why unbounded labels are forbidden

A label is **bounded** when its set of values is small and does not grow with users, content or time: route template, status class, region, service, version. It is **unbounded** when it can take any value: user id, email, request id, session id, order id, a full URL, an error message with an identifier in it.

In the worked example, each of the 24 million new series costs an index entry, a slot in every block and work in every query, yet most hold one or two increments. "Which users are affected?" is a good question with the wrong tool. Answer it with a log line or a trace attribute, where the cost is per event, and keep the metric for "how many requests failed".

### Enforcing limits at ingest

A hundred teams will not all follow rules on a wiki page, so the platform enforces them in code, in three places.

1. **At the collector,** relabelling rules drop labels on a blocklist, such as anything named `user_id`, `email` or `request_id`, and rewrite known patterns, such as numeric path segments, before anything leaves the cluster.
2. **At the distributor,** limits per tenant (one team or service) and per metric: maximum active series, maximum labels per series (say 30), maximum length of a label value (say 200 characters), and maximum new series a minute. A sample for an existing series is always accepted, so a team over its limit keeps its current graphs. A sample that would create a new series over the limit is refused with the `429` shown in the API.
3. **In reports,** a daily list of the metrics with the most series per tenant and the labels that contribute most, sent to the owning team, plus a counter of refused series that pages the platform team when it spikes.

Refusing new series rather than all samples keeps the damage with the metric that grew. Dropping data silently would be worse: the team would see a flat line and believe it.

## Deep dive: the write path and compression

### Pull versus push

In a **pull** model, the collector asks each target for its current values on a schedule; this request is called a **scrape**. In a **push** model, each target sends its values to the collector.

| | Pull (scrape) | Push |
|---|---|---|
| Knowing a target is down | Free: a failed scrape records `up = 0` | Hard: silence looks the same as a quiet target |
| Finding targets | Needs **service discovery**, a live list of targets from the scheduler or cloud | Targets announce themselves |
| Short-lived jobs | A job that lasts 5 seconds may never be scraped | Works: the job pushes before it exits |
| Across firewalls and NAT | The collector must reach every target | Targets only need to reach the collector |
| Protection from overload | The collector sets the pace | A misbehaving client can flood the receiver |
| Timestamps | The collector's clock, consistent across targets | Each target's clock, which may be skewed |

This design uses both. Collectors pull inside each cluster, where discovery is easy and `up` is valuable, then push batches to the central ingest tier across the network, where the pace is set by batch size and a client-side queue. Short-lived jobs push to a small local gateway that a collector scrapes.

### The write-ahead log and the head block

An ingester receives about 133,000 samples a second. Compression works best on long runs of one series, so samples go to two places.

1. **The write-ahead log (WAL)**, an append-only file on local disk. Each batch is appended and flushed before the ingester acknowledges it. After a crash, the ingester replays the log to rebuild memory. [Storage internals](../08-system-design/13-storage-internals.md) explains what a flush does and does not guarantee.
2. **The head block**, an in-memory structure that holds the last two hours or so of every active series, organised by series. Samples for one series are appended to a small in-memory chunk for that series, compressed as they arrive.

Every two hours, the ingester cuts the oldest part of the head into an **immutable block**: compressed chunks for every series in that window, an index from label pairs to series, and the time range. It uploads the block, then trims the WAL. Because blocks are sorted by time and never change, the compactor can merge twelve 2-hour blocks into one day block, and retention means deleting whole old blocks, not rows (time-window compaction, in [Storage internals](../08-system-design/13-storage-internals.md)).

A sample older than the newest sample of its series is **out of order**; most stores reject it or accept it only within a small window. Each series lives on two ingesters, and the distributor acknowledges a batch once both have it in their logs, so losing one loses no acknowledged sample; the compactor removes the duplicate blocks. The cost is that writes for a crashed ingester's range wait until it returns or is replaced, which is why many production stores keep three copies and wait for any two.

### Compression in general terms

Sixteen bytes a sample becomes one or two because metric data is very regular. The ideas below are the core of the scheme described in "Gorilla: A Fast, Scalable, In-Memory Time Series Database" by Tuomas Pelkonen and colleagues, which many stores have adopted in some form.

**Timestamps: store the change in the change.** Samples arrive every 15 seconds, so the timestamps in one chunk look like 1000, 1015, 1030, 1045, 1061. The differences (**deltas**) are 15, 15, 15, 16. The differences of those (**delta of deltas**) are 0, 0, 1. Most are zero, and a zero can be written in a single bit. A slightly late scrape costs a few more bits. The first timestamp of the chunk is stored in full.

**Values: store what changed between neighbours.** Consecutive values of one series are often identical (a gauge that has not moved) or close (a counter that rose a little). The scheme compares each 64-bit float with the previous one bit by bit, using exclusive or (XOR), which gives zeros wherever the bits match. If the value is identical, the result is all zeros, written as one bit. If it is close, the result has a run of zeros at the start and at the end, so only the short middle part needs storing, along with its position.

**The result depends on the data.** A gauge that rarely changes needs a fraction of a byte a sample; a noisy measurement with many significant digits may need 3 or 4 bytes. That is why the estimate gives 1 to 2 bytes as a typical range and asks you to measure. Rounding needless precision at the source can halve a team's storage.

## Deep dive: retention, downsampling and queries

### Raw data for days, rollups for months

**Downsampling** replaces many raw points with one point per longer step, called a **rollup**. A chart 1,000 pixels wide showing 13 months has one pixel for about 9.5 hours, so nobody needs 15-second points there. The rollup must keep enough to answer the questions people ask of old data:

| Kind | What each rollup point keeps | Why |
|---|---|---|
| Counter | The increase over the step, and the last value; resets handled before rolling up | A rate over months is the total increase divided by time; averaging raw counter values is meaningless |
| Gauge | Sum, count, minimum and maximum | Average is sum ÷ count, and it merges correctly across steps; minimum and maximum keep the spikes an average would hide |
| Histogram | The increase of each bucket over the step | Buckets add, so a percentile over any later window can still be estimated |

Keeping the maximum is not optional. A memory gauge that hit its limit for 30 seconds every night shows up in a 1-hour average as a small bump, and the out-of-memory kills it caused become invisible.

### Why averages of percentiles are wrong

A **percentile** is a value below which a given share of observations fall: the 99th percentile (p99) latency is the time within which 99% of requests finished. Percentiles do not combine the way sums do.

Take two instances over the same minute. Instance A served 9,900 requests, all in 10 ms, so its p99 is 10 ms. Instance B served 100 requests, all in 2,000 ms, so its p99 is 2,000 ms. A dashboard that averages the two p99 series shows (10 + 2,000) ÷ 2 = 1,005 ms. No request took anything near 1,005 ms. The true p99 of the 10,000 requests is the 9,900th fastest, which is 10 ms. The average was wrong by a factor of 100, and with other traffic it can be just as wrong the other way, hiding a slow tail. Rollups that average p99 values across time make the same error.

There are two correct tools, and both work because their summaries can be added:

- **Histograms with fixed buckets.** Each bucket counter adds across instances and across time. To get a p99, add the buckets, find the bucket where the cumulative count passes 99%, and estimate within it. The answer is only as precise as the bucket width, so choose bucket boundaries around your objectives: if the target is 300 ms, put a boundary at 300 ms.
- **Mergeable sketches.** A **sketch** is a compact data structure that summarises a distribution with a bounded error and can be combined with another sketch of the same kind. Two published examples are the t-digest, by Ted Dunning, and DDSketch, by Charles Masson and colleagues, which bounds the relative error of every percentile. Sketches cost more per series than a few buckets but adapt to any range of values.

### Query fan-out across shards

Series are spread across ingesters by hash, and older data sits in many blocks, so almost any query touches many places. Consider a panel: errors by route for one service over 7 days, where the service has 2,000 instances and 60 request-counter series each.

```text
Series touched:         2,000 × 60                                  = 120,000
Raw points over 7 days: 7 × 5,760 a day = 40,320 per series × 120,000 ≈ 4.8 × 10^9 samples
From 5-minute rollups:  7 × 288 = 2,016 per series × 120,000      ≈ 2.4 × 10^8 points
Decode speed:           about 50,000,000 samples a second per core (assumption; measure)
Raw on one core:        4.8 × 10^9 ÷ 5 × 10^7                      ≈ 96 s
Rollups on one core:    2.4 × 10^8 ÷ 5 × 10^7                      ≈ 4.8 s
Rollups across 20 cores in parallel:                                ≈ 0.24 s, inside the 2-second target
```

Three techniques make that last line real:

1. **Choose resolution by range.** The query frontend reads rollups when the step is coarse, and raw data only for short ranges. The user never chooses.
2. **Split and cache.** The frontend splits a 7-day query into 7 one-day queries and runs them in parallel. Completed days never change, so their results are cached; only today is recomputed when the dashboard refreshes.
3. **Push aggregation down.** Each querier sums its own shard's series by route and sends back one series per route, not 120,000. This works for sums, counts, minimums, maximums and histogram buckets. It does not work for averages unless you send sum and count separately, and it never works for percentiles, which is the previous section again.

Limits protect everyone from one bad query: a cap on series touched (here 100,000 per query, so this panel needs its limit raised or its query narrowed), a cap on samples read, and a timeout. The `stats` in the query response let the dashboard show its own cost.

## Deep dive: alerting that survives

### Evaluate alerts close to the data

The rule in the API reads 5 minutes of data, so it needs only the head block. If the evaluator went through the query frontend and object storage, alerting would fail whenever long-term storage was slow, and would wait behind dashboard traffic during an incident, when dashboards are busiest. So the evaluator reads from the ingesters directly, in the same zone. A rule that needs a week of data is evaluated less often and may read rollups. The burn-rate alerts themselves are explained in [Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md); choosing which alerts should page at all is in [Operating what you ship](../05-delivery/08-operating-what-you-ship.md).

### Keep the monitor independent of what it monitors

A monitoring system that shares a failure with production goes silent at the moment it is needed. Walk through every dependency and ask whether a production outage could take it down too.

| Shared dependency | How it fails you | Independent choice |
|---|---|---|
| The same cluster or scheduler | A scheduler outage stops production and the monitor together | Run monitoring on its own cluster, or its own hosts |
| The same network path | A bad routing change cuts both | Separate network path for the alert pipeline |
| The same identity provider | Nobody can log in to see the graphs during the outage | A local break-glass login for the monitoring UI |
| The same email or messaging provider | The pager message never leaves | A dedicated paging provider, with a second channel such as SMS |
| The same region | A regional failure takes both | At least the alert evaluator and notifier in a second region |
| The same deploy pipeline | A bad pipeline change breaks both | The monitoring stack deploys separately, and less often |

### Monitor the monitor

The hardest failure to notice is silence. If the evaluator stops, no alert fires, and a quiet pager looks the same as a healthy system. Three checks cover it:

1. **A watchdog alert.** One rule that is always true, such as `vector(1)`, sent every minute to an external service outside the company's infrastructure, which pages the platform team if it stops arriving. This is called a **dead man's switch**: something that acts when an expected signal stops, not when a bad one arrives.
2. **Absence alerts.** For each critical service, a rule that fires when its series stop arriving (`up` missing or zero for all targets), because a service that stopped reporting has no error rate to alert on.
3. **Self-metrics with their own small stack.** Ingestion lag, refused series, WAL size, evaluator run time and notification failures go to a second, small metrics setup that watches only the first.

### A pair of collectors, with deduplication

One collector per cluster is a single point of failure. Run two, A and B, scraping the same targets independently. Their samples differ slightly in time, so the distributor cannot just drop exact duplicates. Instead it elects a **leader replica** per cluster: it accepts samples only from A while A's batches keep arriving, and switches to B if A has been silent for, say, 30 seconds. The election is stored with a short lease in a small coordination store ([Consistency and coordination](../08-system-design/06-consistency-and-coordination.md)). During the switch a few points may be missing, which is acceptable for metrics and is why they are not used for billing.

The evaluator and the notifier are paired the same way. Both evaluators evaluate every rule and both send firing alerts. The notifiers share a log of what they have sent, keyed by a **fingerprint** (a hash of the alert's labels), and skip anything the other has already delivered. A duplicate page is a small cost; a missing one is the failure this whole section exists to prevent.

## Failure modes

| Failure | What happens | Response |
|---|---|---|
| Cardinality explosion from one team | New series pour in; ingester memory climbs | Per-tenant and per-metric limits refuse new series; existing series continue; a refused-series alert names the tenant |
| One ingester crashes | Its series still have a second copy, but new writes for its range cannot be acknowledged | Queries read the other copy; collectors buffer and retry; on restart, WAL replay rebuilds the head, or a replacement takes its hash range |
| WAL disk fills | The ingester cannot make samples durable | Refuse writes on that ingester so collectors buffer and retry; alert at 70% disk; size disks for a day of WAL |
| Object storage slow or down | Blocks cannot be uploaded; old data cannot be read | Ingesters keep blocks on local disk and retry; recent queries and alerts still work from the head |
| Collector pair loses one member | The distributor's lease expires | Switch to the other replica within 30 seconds; a short gap on graphs |
| Both collectors in a cluster down | No data from that cluster | Absence alerts fire for its services; this is the case they exist for |
| An expensive query | Queriers run out of memory; dashboards slow for everyone | Series and sample caps, timeouts, per-tenant query concurrency, results cached by day |
| Out-of-order or late samples | Rejected by the head | Timestamp at scrape; allow a small out-of-order window; count rejections per tenant |
| Compactor or downsampler behind | Many small blocks; long-range queries slow; rollups missing | Alert on the age of the oldest uncompacted block; queries fall back to raw while it is retained |
| Counter reset after restart | A naive difference shows a large negative rate | Rate functions treat a drop as a reset; rollups handle resets before summing |
| Evaluator or notifier stops | No alerts, and no sign of it | Watchdog heartbeat to an external service; a paired evaluator and notifier |
| The production network or identity provider fails | Monitoring unreachable when needed | Separate cluster, network path, login and paging provider, as in the independence table |

## Evolution over time

1. **One node.** A single time-series database with local disk holds a few million series. Many companies should stay here, or use a hosted service instead.
2. **A pair and remote storage.** Two identical nodes scrape the same targets, and blocks are copied to object storage for longer retention.
3. **The design in this chapter.** Needed when one node can no longer hold the active series in memory.
4. **Multi-tenancy as a product.** Per-team limits, cost reports and a review step for new metrics; the platform team's work moves from machines to policy ([Multi-tenant SaaS architecture](../08-system-design/23-multi-tenant-saas-architecture.md)).
5. **Links to other signals.** **Exemplars**, a few trace ids attached to histogram buckets, let a person jump from a slow bucket to a real slow request ([Observability at scale](../08-system-design/22-observability-at-scale.md)).

At every stage, compare building with buying: price per active series against the engineers it takes to run the system ([Cost engineering](../08-system-design/24-cost-engineering.md)).

## What an interviewer probes

| Probe | Weak answer | Strong answer |
|---|---|---|
| "What drives the cost?" | "The amount of traffic" | Active series times sample rate; traffic changes values, not sample counts; the arithmetic for 20 million series |
| "A team wants a user id label. What do you say?" | "Fine" or "No" with no reason | Shows the 24 million series, explains cost per series against value, and offers logs or traces for per-user questions |
| "How do you store samples so cheaply?" | "Compression" | WAL plus in-memory head, 2-hour immutable blocks, delta-of-delta timestamps and XOR-compressed values, and why the ratio depends on the data |
| "Show p99 latency for the whole fleet." | Average each instance's p99 | Merge histogram buckets or sketches, then compute; the 1,005 ms worked example |
| "How do you keep a year of data?" | "Bigger disks" | Raw for 15 days, rollups with sum, count, min and max per metric kind, the 91 TB against 9 TB arithmetic |
| "The production cluster is down. Does your alert fire?" | "Yes, the alert manager runs there" | Separate failure domain, watchdog to an external service, absence alerts, paired evaluators and notifiers |
| "Would you build this?" | "Yes" | Only past what one node or a hosted service handles; otherwise buy, and spend the effort on label policy |

## How Hoist would do it

Hoist measures performance in the lab, not in production. `npm run perf` runs `scripts/perf.ts`: a build, size budgets (`scripts/perf-budgets.ts`), a production server on port 3100 with its own database, the Playwright perf suite in `tests/perf/`, and Lighthouse through `scripts/lighthouse.ts` on the landing page and a lesson page, asserting performance of at least 90 and accessibility of at least 95 (`LIGHTHOUSE_BUDGET`). Of these, CI (`.github/workflows/ci.yml`) runs only the size budgets, `npm run perf:budgets`. There is no production metrics pipeline and no `instrumentation.ts`, the file Next.js calls once at server start to set up monitoring (`node_modules/next/dist/docs/01-app/02-guides/instrumentation.md`). [Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md) explains what lab measurement for one user cannot show.

The smallest useful production set answers three questions for each API route: how many requests, how many failed, and how long they took. The 16 `route.ts` files under `app/api/` export 19 handlers between them. The most important is `POST /api/progress/sync` in `app/api/progress/sync/route.ts`, because every signed-in learner's progress passes through it, and its failures are visible in the status codes the shared helpers in `lib/auth/api.ts` return: `401` without a session, `403` from `guardMutation` for a foreign origin, `400` for an unreadable body and `413` past the 8 MiB `MAX_SYNC_BYTES` cap.

*Illustrative sketch: the metric names and labels are a proposal, not code in the repository.*

```text
hoist_http_requests_total{route="POST /api/progress/sync", status_class="2xx"}       counter
hoist_http_request_duration_seconds_bucket{route="POST /api/progress/sync", le="0.1"} histogram, 10 buckets
process_resident_memory_bytes, nodejs_eventloop_lag_seconds, sqlite_wal_bytes          a few gauges
```

```text
Counter:     19 handlers × 3 status classes (2xx, 4xx, 5xx)         = 57 series
Histogram:   19 handlers × (10 buckets + sum + count)                = 228 series (no status label)
Gauges:      about 10                                                = 10 series
Total:                                                               ≈ 295 series
Samples:     295 ÷ 15 s ≈ 20 a second; × 86,400 ≈ 1.7 million a day
Storage:     1.7 million × 2 bytes                                   ≈ 3.4 MB a day
```

The labels are the route template and the status class, and nothing else. No learner id, no certificate id, no snippet id and no raw path: [Observability at scale](../08-system-design/22-observability-at-scale.md) shows how `app/api/certificates/[id]/route.ts` would otherwise leak working certificate links into the metric store. That keeps the series count fixed as Hoist grows, and keeps to the privacy rules in [Observability for frontend engineers](../04-systems/06-observability.md): no learner code, no emails, nothing that identifies a learner. The two alerts worth having are a burn-rate alert on the sync 5xx share, designed as in [Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md), and an absence alert for when the series stop arriving at all.

Hoist should buy a hosted metrics service rather than run any of this case's system. At about 300 series, this chapter's platform would be over 60,000 times too large, and even a single-node database is a second stateful service to operate and back up. The independence rule decides the rest: Hoist is one Next.js server with one SQLite file, so a metrics store on the same machine would go down with the only thing it watches and could not send the page that says so. A hosted service sits in a different failure domain by construction.

That choice has to fit Hoist's privacy promises. The privacy page, `app/privacy/page.tsx`, promises no analytics and no third-party trackers, and no requests from the browser to other sites. A server-side export of route-level counts carries no learner data and makes no browser request, so those promises still hold, but it is still a new outside party, and an exception to that chapter's rule of keeping telemetry on Hoist's own server, a rule written for browser data. Record the decision and the allowlisted metric names in `DECISIONS.md`, name the provider on the privacy page, and check every new label against the list in review.

For the platform in this case study, we chose a pull-then-push write path with per-tenant series limits enforced at ingest, rollups after 15 days and alerting that runs beside the newest data in its own failure domain, giving up per-user metrics and full-resolution history, because the series count sets the cost and the alert path must work when everything else has failed. For Hoist, we chose about 300 series labelled only by route template and status class, sent to a hosted service, giving up per-learner detail and control over the store, because at Hoist's size the hard part is not storage but independence and privacy, and a hosted service outside Hoist's one server gives the first while a strict label allowlist protects the second.

## Key takeaways

- A metrics system's cost is set by active series and the sample interval, not by traffic; 20 million series at 15 seconds is 1.33 million samples a second whatever the request rate.
- Allowed labels are the main design decision: bounded labels only, enforced at the collector and the distributor, with new series refused per tenant rather than all data dropped.
- The write path is a WAL plus an in-memory head cut into immutable, time-ordered blocks; delta-of-delta timestamps and XOR-compared values take 16 bytes a sample to a typical 1 to 2.
- Keep raw data for days and rollups for months, with the right aggregates per metric kind; never average percentiles, and use histograms or mergeable sketches instead.
- Alerting must survive the outage it reports: evaluate beside the newest data, keep every dependency separate from production, run pairs with deduplication, and watch the watcher with an external heartbeat.

## Try it

Size the store, not the emitter ([Observability at scale](../08-system-design/22-observability-at-scale.md) already asks you to cut Hoist's route budget). In under an hour, redo this chapter's estimate for different inputs: either a company you know, or 500 targets with 1,500 series each at a 30-second interval and 13 months of retention. Show the arithmetic for series, samples a second, compressed bytes a day at both ends of the 1 to 2 byte range, storage with and without rollups, and the number of ingest nodes. Then add one forbidden label of your choice, compute the extra series and memory, and write the per-tenant limit you would set and what a team sees when it is hit. End with one sentence of the form "we chose X, giving up Y, because Z". Label every invented number "Assumption", and check the result against the [system design doc template](../templates/system-design-doc.md).

## Senior signals

- They estimate a metrics change in series before they ship it, and they move per-user and per-request questions to logs or traces instead of adding a label.
- They catch averaged percentiles on a dashboard and replace them with merged histograms, and they choose histogram buckets around the objectives the team actually holds.
- They ask, for every alert path, what happens if production's network, login or messaging provider is down, and they can point to the heartbeat that would reveal a silent monitor.

---

Next: [Case study: ad click aggregation](19-ad-click-aggregation.md)
