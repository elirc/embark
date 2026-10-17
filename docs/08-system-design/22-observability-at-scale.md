# Observability at scale

> **Reading time:** 18 minutes
> **Prerequisites:** [Observability for frontend engineers](../04-systems/06-observability.md), [Capacity, cost and SLOs](10-capacity-cost-and-slos.md), [Operating what you ship](../05-delivery/08-operating-what-you-ship.md), [Service boundaries and contracts](07-service-boundaries-and-contracts.md)
> **Summary:** What changes when telemetry comes from many services and instances: telemetry as a data system, cardinality budgets, head and tail sampling, trace context across services and queues, and SLO alerting that works at low traffic.

On one server, observability is a habit: write structured logs, add a request id, watch a few numbers. At scale it becomes a system you have to design. The telemetry from a busy product is a large data set with its own write rate, storage bill and failure modes. Three choices decide whether it can answer a question during an incident: which values you use as metric labels, which traces you keep, and whether trace context crosses every boundary. Get them wrong and you pay a lot to store data that cannot explain the outage in front of you.

The basics (signal types, structured logs, request ids, privacy rules, SLOs) are in [Observability for frontend engineers](../04-systems/06-observability.md). Error budgets and burn-rate alerts are in [Capacity, cost and SLOs](10-capacity-cost-and-slos.md); runbooks and alert hygiene are in [Operating what you ship](../05-delivery/08-operating-what-you-ship.md). The metrics store that receives this telemetry is designed in [Case study: a metrics and monitoring system](../09-system-design-case-studies/18-metrics-and-monitoring.md).

The scale is the one from [Data at scale](03-data-at-scale.md): 50 million registered learners, 420 million sync requests a day, and a peak of about 14,600 sync requests a second.

## Telemetry is a data system

Every request your product serves also writes to a second system: log lines, metric updates and trace spans. That system has a write rate, a size and a cost, and the product's arithmetic estimates all three:

```text
log bytes a day = requests a day × log bytes per request
```

Start with Hoist at the size used in [Approaching a system design](01-approaching-a-design.md): 8.4 million sync requests a day. Assume 1 KB of logs per request (an *assumption*: one request line of about 500 bytes, plus about 500 bytes of other event lines on average). That is 8.4 million × 1 KB = 8.4 GB a day, or about 252 GB a month, which one disk holds easily. At 420 million requests a day the same formula gives 420 GB a day, 12.6 TB a month, from logs alone. The product grew 50 times, and so did its telemetry.

### How telemetry moves

At scale, telemetry passes through a pipeline with three kinds of parts.

- An **agent** is a small process on each machine, or a library inside each process, that collects signals and sends them on, buffering and batching so the application does not wait on the network.
- A **collector** is a shared service that receives telemetry from many agents and filters, redacts, samples and routes it before storage. Because it sees every signal once, it is where you enforce policy.
- A **backend** stores and queries each signal: a time-series database for metrics, a log store with a search index, and a trace store.

Each part can fail or fall behind. If a collector is down, agents buffer until their memory runs out, then drop data. Design the pipeline to drop telemetry before it slows the product: a request should never wait for its own log line.

### Storage tiers and retention

Not all telemetry needs to be searchable at once. **Retention** is how long data is kept. A **storage tier** is a class of storage with its own price and query speed. Most teams use three.

| Tier | What it holds | Typical retention | Query speed | Round price *assumption* |
|---|---|---|---|---|
| Hot, indexed | Recent logs and traces, with search indexes | 7 to 15 days | Seconds | $0.50 per GB ingested, including the hot period |
| Warm or archive | Compressed raw logs in object storage, no index | 30 to 90 days | Minutes; you scan files | $0.02 per GB-month |
| Downsampled metrics | Metric series averaged to coarser steps | 13 months | Seconds | Small; it scales with series, not traffic |

Thirteen months lets you compare this autumn term with last, for the seasonal peaks in [Capacity, cost and SLOs](10-capacity-cost-and-slos.md). **Downsampling** stores fewer points per series: one every 5 minutes instead of every 15 seconds is 20 times less data.

The prices are round numbers to show the method; replace them with real quotes. The lesson is in the ratio: indexing a gigabyte costs about 25 times more than archiving it for a month, so what you index is the main cost decision.

## Cardinality

A **time series** is the sequence of values of one metric for one exact combination of label values. A **label** (also called a tag or dimension) is a key and value attached to a metric, such as `route="/api/progress/sync"` or `status="500"`. **Cardinality** is the number of distinct series a metric produces. At worst it is the product of the number of values each label can take.

A request counter with four labels (Hoist has 16 route files today; a product split into services has more):

```text
30 route templates × 8 status codes × 20 instances × 3 app versions
= 240 × 20 × 3
= 14,400 series
```

That is fine. A time-series database appends one small sample per series at every scrape, so its cost depends on series, not requests. At one sample every 15 seconds, 14,400 series make 960 samples a second. At about 2 bytes per compressed sample (an *assumption*), that is 960 × 86,400 × 2 ≈ 166 MB a day, whether the product serves 100 requests a second or 14,600.

Now add a `user_id` label "to see who is affected". At the scale in chapter 3, about 3.5 million signed-in learners use Hoist each day. If each touches about 3 route-and-status combinations on one instance and one version, the metric gains about 3.5 million × 3 = 10.5 million new series a day, roughly 730 times the original 14,400. Series also cost memory: most time-series databases keep an index entry per active series. At about 4 KB per series (an *assumption*), 14,400 series need about 58 MB; 10.5 million need about 42 GB. Queries slow down and ingestion falls behind, usually on the busy evening when you need the metrics most.

Two quieter multipliers are easy to miss:

- **Histograms.** A latency histogram stores one series per bucket, plus a sum and a count. With 10 buckets, every label combination becomes 12 series, so the same four labels give 14,400 × 12 = 172,800 series. A common fix is to keep the instance label on the cheap counter and drop it from the histogram, and to use status classes (2xx, 4xx, 5xx) instead of exact codes: 30 × 3 × 3 × 12 = 3,240 series.
- **Churn.** Every deploy that replaces 20 instances creates 20 new instance values, and the old series stay in the index until they age out. A team that deploys ten times a day carries several times the cardinality it thinks it has.

### Templated routes

The most common accident is labelling requests with the raw path. Hoist has two routes with ids in the path:

- `app/api/code/[scope]/[id]/route.ts` serves saved code. The scope is one of four values (`project`, `exercise`, `challenge`, `snippet`, from `SavedCodeScopeSchema` in `lib/progress/sync-schema.ts`). The id is not bounded: `newSnippetId()` in `lib/playground/snippets.ts` makes a fresh random id for every snippet, so every snippet anyone saves adds a new path.
- `app/api/certificates/[id]/route.ts` serves a public certificate. The schema comment in `lib/db/schema.ts` calls its id "public, unguessable"; one is issued per learner per track.

Label and log both as templates, `/api/code/[scope]/[id]` and `/api/certificates/[id]`, never as the path the learner requested. The certificate case is also a privacy point: a log full of raw certificate paths is a list of working links, each leading to a learner's display name. Next.js helps here: its OpenTelemetry guide (`node_modules/next/dist/docs/01-app/02-guides/open-telemetry.md`) names the root span of each request `[http.method] [next.route]`, where `next.route` is the route pattern, not the concrete path.

### Labels, logs or traces

A value belongs in a metric label only if it has a small, known set of values that will not grow with users or content. Everything else goes into logs or trace attributes, where the cost is per event, not per combination.

| Value | Distinct values | Metric label? | Where it belongs |
|---|---|---|---|
| Route template | 16 route files in Hoist today | Yes | Label |
| Status class | 3 | Yes | Label; exact code in logs |
| App version | A few at a time | Yes | Label |
| Instance | Tens, changing with deploys | Counters only | Label on counters; logs and traces for the rest |
| Region | A few | Yes | Label |
| Account id | Millions | No | Logs and wide events |
| Request id, trace id | One per request | No | Logs, traces, exemplars |
| Snippet id, certificate id | Grows with learners | No | Logs, as a template only |
| Batch size, history size | Continuous numbers | No | Wide events; a histogram if you need the distribution |

## Sampling

**Sampling** means keeping a fraction of traces and dropping the rest. Metrics are not sampled; they are computed from every request before any sampling happens. That order matters: if your error rate comes from sampled traces, it is wrong.

There are two places to decide.

**Head sampling** decides at the start of a trace, usually by a random draw at the first service ("keep 1%"). The decision travels with the trace context, so every service keeps or drops the same trace, and dropped spans are never recorded. But it decides before anything has happened, so it keeps only 1% of errors and slow requests, the traces you most want.

**Tail sampling** decides after the trace is complete. A collector holds every span of a trace until no more arrive (or a timeout, often 10 to 30 seconds), then applies rules: keep if any span failed, keep if it was slow, otherwise keep a fraction. It keeps what matters, but it has costs:

- Every span still leaves the application and crosses the network. Tail sampling saves storage, not ingest.
- The collector must buffer all spans in flight. At 14,600 traces a second, 2 KB each, held for 30 seconds: 14,600 × 2 KB × 30 ≈ 876 MB of memory at peak, across the collector fleet.
- All spans of one trace must reach the same collector instance, so the first layer of collectors routes by trace id.

| | Head sampling | Tail sampling |
|---|---|---|
| When it decides | Before the request runs | After the trace completes |
| Keeps every error and slow trace | No | Yes |
| Network and agent cost | Kept traces only | Every span |
| Collector memory | Little | Every trace in flight for the decision window |
| Works across services without extra routing | Yes; the flag travels in the context | No; spans must meet at one collector |
| Good for | Very high volume where errors also show in logs | Debugging failures and slow requests |

### Per-route rates

One global rate leaves quiet routes with almost no traces. At 1%, sync keeps about 146 traces a second at peak. Account deletion (`DELETE` in `app/api/account/route.ts`) might see 20 calls an hour, so 1% keeps one trace every five hours. Set rates per route template: 1% for sync, 100% for rare, sensitive routes such as account deletion and password reset. A good default is a floor, then a rate: "at least 10 traces per route per minute, then 1%".

Store the rate on each kept trace. A success kept at 1% stands for 100 requests, so counts from kept traces can be scaled back up honestly.

### What sampling loses

Tail sampling keeps errors and slow requests, but some rare events are neither:

- A request that succeeded with a wrong answer, such as a sync that acknowledged events it did not store.
- A pattern spread over several requests from one learner, such as three syncs in a row that each returned a stale snapshot. At 1% each, the chance of keeping all three is one in a million.
- A new code path that runs a few times a day and is never slow.

Cover these with logs and wide events (below), and with a rule you can switch on during an investigation: "keep 100% of traces for this account or version for the next hour".

## Tracing across services

A **trace** is the tree of spans for one operation ([Observability for frontend engineers](../04-systems/06-observability.md)). In one process the runtime knows which span is current. Across services, each must tell the next which trace it belongs to: **context propagation**.

### W3C Trace Context

The common standard is **W3C Trace Context**. It defines an HTTP header named `traceparent` with four fields separated by dashes:

```text
traceparent: 00-5f1c0e8a9b2d4c37a1e6f0b2c9d84a1e-7a3b9c0d2e4f6a81-01
             │  │                                │                └ flags: 01 = sampled
             │  │                                └ parent span id: 16 hex characters
             │  └ trace id: 32 hex characters, the same for every span in the trace
             └ version
```

A second header, `tracestate`, carries vendor-specific data. Each service reads `traceparent`, starts its own span as a child of the parent span id, and sends a new `traceparent` carrying its own span id to the services it calls. The sampled flag is how a head-sampling decision reaches every service.

Inside a Node.js process, the current span has to survive `await`. **OpenTelemetry**, an open standard and set of libraries for producing telemetry, keeps it in an asynchronous context store (Node's `AsyncLocalStorage`). That explains a common bug: work started outside a request, such as a timer or a module-level cache fill, has no trace, and its spans appear on their own.

### Across queues and the outbox

HTTP headers do not cross a queue. When a request writes a message that a worker handles later, put the trace context in the message. [Asynchronous work](05-asynchronous-work.md) sketches an `outbox` table for certificate emails; it would need one more field.

*Illustrative sketch, not code from the repository. Hoist has no `outbox` table and sends no certificate emails today.*

```json
{
  "type": "certificate.email",
  "certificateId": "<the new certificate's id>",
  "enqueuedAt": "2026-10-16T19:04:11.020Z",
  "traceparent": "00-5f1c0e8a9b2d4c37a1e6f0b2c9d84a1e-7a3b9c0d2e4f6a81-01"
}
```

When the relay sends the email, it starts a new span. If the message is handled within seconds, make that span a child of the stored context. If it may wait minutes or hours, or a worker handles many messages in one batch, use a **span link**: a reference from one span to another trace that does not make them parent and child. A trace open for an hour breaks tail sampling, because the collector cannot wait that long; a link keeps both traces short and still connects them.

### From the browser to the server

The first span of most Hoist operations is in the browser. `flush()` in `lib/progress/sync.ts` sends batches of up to `SYNC_BATCH_SIZE` (200) events through `postSync`, which calls `api()` in `lib/auth/client.ts`. Today `api()` sends only a `content-type` header. To link a sync attempt to the server's spans, the client would add a `traceparent`.

*Illustrative sketch, not code from the repository.*

```ts
// One new trace per sync attempt. Flags 00: the server makes its own sampling decision.
function newTraceparent(): string {
  const hex = (bytes: number) =>
    Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
  return `00-${hex(16)}-${hex(8)}-00`;
}

// Inside api(): headers: { "content-type": "application/json", traceparent: newTraceparent() }
```

Three design choices are hidden in that sketch.

**One trace per attempt, not per batch.** A queued batch can wait hours offline and retry with backoff (1 second doubling to 60, per the header comment in `lib/progress/sync.ts`). Make each attempt its own short trace, with the attempt number and the age of the oldest queued event as span attributes.

**Do not trust the browser's sampled flag.** Anyone can set it on every request and force you to store all their traces. Keep the browser's trace id so client and server line up, but decide sampling on the server.

**The ids carry no personal data.** A trace id is random and links one attempt to its server spans, nothing more.

### Where Next.js fits

Next.js has a file convention for this: `instrumentation.ts` at the project root, documented in `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/instrumentation.md`. Its `register` function runs once when a server instance starts, and must finish before the server handles requests, which is where an OpenTelemetry set-up goes. Its optional `onRequestError` export receives server errors with the request's path, method and headers, and a context that includes `routePath`, the route's file path with its brackets, such as `/app/blog/[dynamic]`. Hoist has no `instrumentation.ts` today. On one process it does not need one; see the last section.

## SLO alerting beyond burn rate

Burn-rate alerts from [Capacity, cost and SLOs](10-capacity-cost-and-slos.md) work when traffic is steady. At scale you slice SLOs by route, region or customer, and many slices are quiet at night.

### Low traffic

Take sign-in in one region at 3 a.m.: 20 log-ins in an hour. One server error is 1 ÷ 20 = 5% of the hour. The sign-in SLO in chapter 10 is 99.9%, a 0.1% budget, so the one-hour page fires at a burn rate of 13.4, which is 13.4 × 0.1% = 1.34% failing. One failure is nearly four times that, so it pages.

Now look at the budget. Suppose this slice averages 200 log-ins an hour across the day (an *assumption*). Over 28 days that is 200 × 672 = 134,400 log-ins, and the 0.1% budget allows about 134 failures. One failure spends 1 ÷ 134 ≈ 0.7% of the budget; the page exists to catch an hour that spends 2%.

The fix is a **minimum-count guard**: the alert also requires an absolute number of failures, derived from the budget. Two percent of 134 is about 2.7, so require at least 3 failed log-ins in the hour as well as the 1.34% rate. A real fault in a busy hour of 2,000 log-ins fails dozens and meets both conditions; one failure at 3 a.m. meets only the rate, so nothing pages. [Operating what you ship](../05-delivery/08-operating-what-you-ship.md) adds a related guard, counting distinct accounts instead of requests, so one device retrying as designed cannot trigger a page.

### Things requests cannot see

A ratio needs requests. If nobody can reach a route, its error rate is undefined, not high. And some failures produce no failed request at all. Chapter 10's example is a broken `public/sandbox/runtime.js`: the file is served with status 200, every health check passes, and no learner can run a line of code.

A **synthetic probe** is a scripted user that exercises a flow on a schedule and reports success or failure. For Hoist, two probes would cover most of this gap:

- Open a lesson in a headless browser, run `console.log(2 + 2)`, and expect `4` in the console within 5 seconds. This catches the broken runtime.
- Sign in as a probe account, send one sync event to `POST /api/progress/sync`, and read it back from `GET /api/progress`.

Run each from three locations once a minute: 3 × 1,440 = 4,320 runs a day per probe, tiny next to learner traffic. Page when two of the three locations fail three runs in a row, so one location's network trouble does not wake anyone. Tag probe traffic `synthetic="true"` (a bounded label) and leave it out of learner SLIs.

### Composed availability

When a request needs several components in series, their availabilities multiply. If sync needs a load balancer, an app tier and a database, each available 99.9% of the time and failing independently:

```text
0.999 × 0.999 × 0.999 = 0.999³ ≈ 0.997
```

Over 28 days (40,320 minutes), 99.9% allows about 40 minutes of failure; 99.7% allows about 121. A 99.9% SLO on sync cannot be met on top of three 99.9% parts; each would need about 99.97% (0.9997³ ≈ 0.9991). Do this arithmetic before you promise an SLO. Retries and graceful degradation ([Resilience patterns](09-resilience-patterns.md)) are what let a product do better than the product of its parts.

### Routing alerts to owners

With many services, an alert must reach the team that can act on it. Keep a map from route template or service to owning team in the repository, attach an `owner` label to each SLO, and route pages by it. When a dependency fails, page its owner; the calling team sees "dependency degraded" on a dashboard, not a second page for the same cause.

## Debugging with wide events

Metrics are **pre-aggregated**: you choose the labels before the incident, and the data cannot be split any other way afterwards. If you did not label sync latency by history size, no query can tell you that large accounts are slow.

A **wide event** is one structured record per unit of work, usually one per request per service, with many fields. The service builds the record up as the request runs and writes it once at the end.

*Illustrative sketch, not code from the repository. The field names are proposals.*

```json
{
  "ts": "2026-10-16T19:04:11.020Z",
  "event": "http.request",
  "route": "/api/progress/sync",
  "method": "POST",
  "status": 200,
  "durationMs": 912,
  "requestId": "r_9c41",
  "traceId": "5f1c0e8a9b2d4c37a1e6f0b2c9d84a1e",
  "sampleRate": 1,
  "accountId": "<internal account id>",
  "plan": "free",
  "full": true,
  "eventsInBatch": 0,
  "historyRows": 23140,
  "loadProgressMs": 801,
  "certificateIssued": false,
  "appVersion": "2026.10.16-2",
  "instance": "app-14",
  "region": "eu-west",
  "clientAttempt": 1,
  "queueAgeMs": 1200
}
```

Because each field is stored per event, you can group and filter by any of them after the fact. High-cardinality fields such as account id and history size are just more columns. Stores built for wide events keep data in columns, compress it well, and answer "group by any field" in seconds.

A hypothetical incident shows the difference. At 19:00 the 99th percentile of sync latency rises from 120 ms to 900 ms. The metrics say: the sync route, every instance, every app version, so not one machine and not the last deploy. Group the slow wide events by `historyRows`: nearly all have over 20,000 rows. Filter on `full`: most are sign-in merges, which return the whole merged state. That points at the cost noted in [Capacity, cost and SLOs](10-capacity-cost-and-slos.md): `applySync` in `lib/progress/server.ts` begins with `loadProgress`, which reads the learner's whole history. Five minutes of queries, and no new code shipped to ask the question.

| | Pre-aggregated metrics | Wide events |
|---|---|---|
| Cost grows with | Number of series | Number of events × bytes each |
| Fields per record | A few labels | Dozens |
| High-cardinality fields | Dangerous | Fine |
| Questions you can ask later | Only along the chosen labels | Any combination of fields |
| Best for | Alerts, SLOs, long-term trends | Explaining an alert you already have |
| Sampling | Never | Possible, with the rate stored on each event |

### Exemplars

An **exemplar** is a sample trace id stored alongside a metric value. When the latency histogram records a 912 ms request, it can also record that request's trace id against the slow bucket. On a dashboard you click the spike and open a real slow trace instead of searching for one.

Exemplars only help if the trace was kept. Tail sampling that keeps the slowest 1% and every error makes them reliable for the buckets you care about. With head sampling at 1%, about 99 of every 100 exemplars point to a trace that was never stored, unless they are chosen only from sampled requests.

## Cost and privacy controls

Telemetry costs money and can leak what learners trust you with. The controls for both are mostly the same: record less, and record it on purpose.

**Retention by tier.** Use the tier table above, and remember that every extra day of indexed data is paid for every month. [Cost engineering](24-cost-engineering.md) treats telemetry as one of the hidden lines on a bill.

**Drop debug logs at the source.** Run production at `info` level, so `debug` lines are never formatted or sent. Let an investigation raise the level for one account or instance for an hour, then fall back on its own.

**Never record learner code, tokens or emails.** [Observability for frontend engineers](../04-systems/06-observability.md) states the rule. At scale, the leaks come from places where nobody wrote a log call:

- **Request bodies.** The bodies of `POST /api/progress/sync` and `PUT /api/code/[scope]/[id]` carry saved code; `POST /api/auth/login` carries an email and a password; `POST /api/auth/reset-confirm` carries a reset token. Never record bodies.
- **URLs with query strings.** `app/api/auth/reset-request/route.ts` builds reset links as `/login/reset?token=…`. Next.js's root request span records `http.target`, the requested path with its query string, and the `request.path` passed to `onRequestError` includes the query string too (`/blog?name=foo` in its documentation). A tracing set-up that keeps either as written would store a token that can reset a password for the next hour (`RESET_TOKEN_MS` in `lib/auth/accounts.ts`). Record the route template, not the URL.
- **Headers.** The `hoist_session` cookie (`SESSION_COOKIE` in `lib/auth/api.ts`) arrives on every signed-in request. The `onRequestError` hook in Next.js receives request headers, and the example in its documentation posts the whole `request` object to an error service. Copied as written, that would send session cookies to whoever runs that service.

Enforce these rules twice: at the source, emit only fields on a written allowlist; at the collector, drop any attribute not on the list and any event with a value that looks like a token or email. An allowlist fails safe when someone adds a field; a denylist fails open.

**Aggregate client telemetry on the device.** Browsers are the largest and least controlled source. Send counts and buckets ("task X passed on attempt 3"), not raw events, as the frontend chapter describes; one summary a session is also far smaller than hundreds of events. [Privacy, compliance and the data lifecycle by design](26-privacy-compliance-and-data-lifecycle.md) covers deletion requests that must reach telemetry stores too.

## Estimate: telemetry for Hoist at 14,600 syncs a second

Put the pieces together at the scale in [Data at scale](03-data-at-scale.md). The inputs from that chapter are 420 million sync requests a day and a peak of 14,600 a second. Everything else is an *assumption*: 1 KB of logs per request; 8 spans per sync trace (the six steps chapter 10 lists for `app/api/progress/sync/route.ts`, plus a database read and a write) at about 250 bytes each, so 2 KB per trace; a month of 30 days; prices from the tier table.

| Line | Arithmetic | Without sampling | With tail sampling |
|---|---|---|---|
| Share of traces kept | 0.5% errors (chapter 10's whole sync budget) + 1% slowest + 1% of the other 98.5% | 100% | about 2.5% |
| Logs a day | 420 million × 1 KB × share | 420 GB | 10.5 GB |
| Traces a day | 420 million × 2 KB × share | 840 GB | 21 GB |
| Total a month | daily total × 30 | 37.8 TB | about 945 GB |
| Indexed cost a month | GB × $0.50 | about $18,900 | about $470 |
| Peak ingest from the app tier | 14,600 × 3 KB | 43.8 MB/s | 43.8 MB/s (sampling saves storage, not ingest) |
| Collector buffer at peak | 14,600 × 2 KB × 30 s | none | about 876 MB |

In the sampled column, success logs follow the trace decision and every warning and error line is kept, which is safe only because metrics were computed from every request first. You can also afford a full copy: 12.6 TB of raw logs a month, compressed about 10 times (an *assumption*), is about 1.26 TB in the archive tier at $0.02 per GB-month, about $25 a month for 30 days of retention.

Metrics barely move with traffic: the 14,400-series counter from the cardinality section stays at about 166 MB a day and 58 MB of index memory, unless someone adds a user id label (10.5 million series, 42 GB).

The trade-off: without sampling, telemetry for sync alone would cost about $18,900 a month to index, which can exceed the cost of the app servers it watches. Tail sampling cuts that by about 40 times. It costs a collector fleet that routes by trace id and holds about 876 MB in flight at peak, and it loses the rare request that succeeded with a wrong answer, which wide events and targeted 100% sampling must cover.

## What I would choose for Hoist

**Today, on one process:** structured JSON logs to stdout, one line per request with a request id, the route template, status and duration, as sketched in [Observability for frontend engineers](../04-systems/06-observability.md). Add a handful of metrics per route template: requests by status class, a duration histogram with about 10 buckets, and in-flight requests. On one process, with one instance and one version, the 16 route files under `app/api/` give under a thousand series. No tracing system: on one process, request ids already answer "where did the time go", and a collector fleet would cost more than the problem it solves.

**When services split** ([Service boundaries and contracts](07-service-boundaries-and-contracts.md)), one learner action crosses processes and queues, and a request id is no longer enough. Then I would add an `instrumentation.ts` with an OpenTelemetry set-up, propagate `traceparent` on every HTTP call and in every queue and outbox message, and send all spans to collectors that tail-sample: keep 100% of errors, 100% of the slowest 1%, and about 1% of other successes, with per-route floors for rare routes. I would alert on chapter 10's four learner-felt SLIs (sync freshness, editor ready, run outcome and sign-in) with minimum-count guards, plus the two synthetic probes above for what requests cannot show.

**Why this order:** full-fidelity telemetry at scale can cost more than the servers it watches, while on one box it is almost free. Spend on telemetry design when the system's shape requires it, but get the labels right from the first day, because changing them later breaks every dashboard and alert built on them.

## Key takeaways

- Telemetry is a data system: estimate its volume (requests × bytes per request) and cost like any other, and choose carefully what to index, because indexing costs far more than archiving.
- A metric's cost is its series count, the product of its label values; keep labels to small, fixed sets, use route templates such as `/api/code/[scope]/[id]`, and put ids and numbers in logs, traces and wide events.
- Head sampling is cheap but keeps errors as rarely as everything else; tail sampling keeps every error and slow trace but needs collector memory and trace-id routing. Never compute error rates from sampled data.
- Trace context must cross every boundary: `traceparent` on HTTP calls, a stored context or span link in queue and outbox messages, and one short trace per browser sync attempt, sampled by the server.
- At low traffic, ratio alerts misfire; add minimum-count guards derived from the budget, use synthetic probes for failures requests cannot show, and multiply dependency availabilities before promising an SLO.

## Try it

List the metrics Hoist's API routes would emit if each route file under `app/api/` were instrumented today. For every metric, write its labels and the number of values each can take: route template, method, status (exact code or class), instance, app version, and any other you think you need. Use templates for `app/api/code/[scope]/[id]/route.ts` and `app/api/certificates/[id]/route.ts`. Compute the total series count, counting each histogram bucket, sum and count as a series, with 20 instances and 3 versions running at once. Then cut the total below a budget of 5,000 series. For each cut, write one sentence on where the information went: dropped, merged into a class, kept only on a counter, or moved to logs or traces. Finish with one question metrics can no longer answer, and the log or trace query that answers it. Allow 45 minutes.

## Senior signals

- Before adding a label, they state how many values it can take, multiply it through the existing labels, and check the result against a written series budget for the service.
- They make sure errors and slow requests survive sampling, store the sample rate on every kept trace, and never compute an SLI from sampled data.
- They review telemetry for leaks the way they review an API: request bodies, query strings and headers are off by default, fields are allowlisted, and the collector enforces the list again.

---

Next: [Multi-tenant SaaS architecture](23-multi-tenant-saas-architecture.md)
