# Case study: a recommendation system

> **Reading time:** 26 minutes
> **Prerequisites:** [Event-driven architecture and streaming](../08-system-design/08-event-driven-architecture.md), [Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md), [Data at scale](../08-system-design/03-data-at-scale.md), [Case study: a news feed](06-news-feed.md), [Case study: typeahead and search autocomplete](09-typeahead-autocomplete.md), [Case study: ad click aggregation](19-ad-click-aggregation.md)
> **Summary:** Recommendations for a large catalog as a systems problem: candidate generation and ranking stages, offline and online features without leakage, a latency budget, cold start, and feedback loops you must measure.

A **recommendation system** chooses, for one person at one moment, a short ordered list of items from a catalog far too large to show. The items might be videos, products, songs or articles; this chapter calls them all **items**. The place in the product where a list appears, such as the home page or the panel under a video, is a **surface**.

This case argues one idea. Most of a recommender is not the model. It is data handling and serving code that has to be correct before any model can help: logging what was shown as well as what was clicked, computing each input the same way when you train and when you serve, and fitting the whole request into 200 ms. The model is a box with inputs, outputs and a time limit; this chapter is about everything around it. And for a small product, a few rules you can explain beat a learned model until there is enough data to learn from.

Try the design yourself for 20 minutes before reading on, then compare ([How to use this material](../00-how-to-use-this.md) explains why).

## Requirements and non-goals

Functional requirements:

- A signed-in person opening the home page sees 20 recommended items, and can scroll for more, 20 at a time.
- An item the person has finished, hidden or bought does not come back on the home page.
- What the person does now, such as hiding an item, changes the next page.
- A new person with no history still gets a sensible first page.
- A new item can appear in someone's recommendations on the day it is added.
- The business can apply rules: items unavailable in a region never appear; a sponsored slot sits at a fixed position; nothing marked unsafe is shown.
- Every list shown, and every reaction to it, is recorded.

Non-functional requirements, as numbers:

- The recommendations call returns within 200 ms at the 99th percentile (**p99**: 99 of every 100 requests are at least this fast), measured at the server.
- 30,000 home-page requests a second at peak.
- An action changes the next page within 10 seconds.
- If ranking fails, the person still gets a less personal page. The home page is never empty.

Non-goals:

- **Model internals.** The ranker is a component: it receives one person's features and up to 500 candidates with their features, returns a score for each, and must answer within 50 ms.
- Search ([Search systems](../08-system-design/18-search-systems.md)) and notifications ([Case study: a notification service](08-notification-service.md)).

## Estimates

| Input | Value | Source |
|---|---|---|
| Registered users | 50 million | Given |
| Daily active users | 25 million (50%) | Assumption |
| Items in the catalog | 5 million | Given |
| New items a day | 50,000 | Assumption |
| Peak home-page requests | 30,000 a second | Given |
| Average requests | 10,000 a second (peak is 3 times average) | Assumption |
| Items per request | 20; each scroll that loads 20 more is a request | Assumption |
| Click rate per item shown | 2% | Assumption |
| Cost to score one candidate | 0.2 ms of one CPU core | Assumption; measure it |

### Where the 200 ms goes

The first question is not "how good is the model?" but "how much time does it get?". Split the budget before choosing anything.

| Stage | Slice (p99) | What runs there |
|---|---|---|
| Edge, auth, request parsing | 10 ms | Session check, read the surface and cursor |
| User features | 10 ms | One key read from the online feature store |
| Candidate sources, in parallel | 40 ms | The slowest source sets this; late sources are dropped |
| Merge, remove duplicates, filter | 5 ms | Seen, hidden, unavailable and unsafe items removed |
| Candidate item features | 10 ms | Read from memory on the ranking host |
| Ranking | 50 ms | Score every candidate |
| Re-ranking and rules | 10 ms | Diversity, freshness, sponsored slot |
| Hydration and response | 25 ms | Titles and images from the item cache |
| Headroom | 40 ms | Garbage collection pauses, retries, slow networks |
| **Total** | **200 ms** | |

Adding the p99 of each stage overstates the real p99, because few requests are slow at every stage at once, so the sum is a safe plan. The parallel step needs care. If each of four candidate sources has a p99 of 40 ms, and their slow moments are independent, the chance that at least one of them is slower on a given request is:

```text
1 − 0.99^4 = 1 − 0.961 ≈ 3.9%
```

So waiting for all four would break the 40 ms slice on about 1 request in 25. Give each source a hard 40 ms timeout and build the page from whichever sources answered.

### How many candidates the ranker can score

```text
Ceiling in the slice:    50 ms × 8 cores per request ÷ 0.2 ms per candidate = 2,000 candidates
Keep half for the tail:  1,000 candidates at most

Fleet at peak, 1,000:    30,000 requests/s × 1,000 × 0.2 ms = 6,000 core-seconds per second
                         = 6,000 cores busy; at 60% target use ≈ 10,000 cores
Fleet at peak, 500:      3,000 cores busy ≈ 5,000 cores
With a 30% cache hit:    5,000 × 0.7 ≈ 3,500 cores                       (hit rate: assumption)
```

The latency slice allows 1,000 candidates; the bill decides on 500. Candidate count is the main cost lever in the whole system, and the ranker can only reorder what it is handed.

The same arithmetic says where item features must live. 30,000 requests × 500 candidates is 15 million item lookups a second, far too many for a network round trip each. At about 1 KB per item, all 5 million items take 5 GB, which fits in the memory of every ranking host. User features are one read per request, an easy load for a key-value store.

### Precomputed lists or computed on request

There are two extremes. A nightly job could rank a list for every person and store it, so a request is one key read. Or every request could do all the work.

```text
Precomputed ranked lists
  Storage:   50 million users × 200 items × 12 bytes (id + score) = 120 GB; × 3 copies = 360 GB
  Compute:   50 million × 1,000 candidates × 0.2 ms = 1 × 10^10 ms = 1 × 10^7 core-seconds
             ≈ 2,800 core-hours a day (half of it for people who will not visit)

Computed on request
  Requests:  10,000 a second × 86,400 s = 864 million a day
  Compute:   864 million × 500 candidates × 0.2 ms = 8.6 × 10^10 ms = 8.6 × 10^7 core-seconds
             ≈ 24,000 core-hours a day
```

Precomputing is about eight times cheaper in compute, because each active person loads about 35 pages a day (864 million ÷ 25 million) and the nightly job scores each person once. But a precomputed list cannot react to the item someone watched ten seconds ago, and a new item waits for the next run. Both break requirements.

So split the work by how fast each part changes. Finding items related to other items changes slowly and runs offline. Ordering 500 candidates for this person now changes fast and runs on request. [Case study: typeahead and search autocomplete](09-typeahead-autocomplete.md) makes the same offline-build, online-serve split; here the final ordering must also be personal and fresh.

### Event volume for training

```text
Items shown a day:   864 million requests × 20 = 17.3 billion
Clicks a day:        17.3 billion × 2% ≈ 346 million

One row per item shown:              17.3 billion × 150 bytes ≈ 2.6 TB a day
One row per request, items as list:  864 million × (100 bytes + 20 × 12 bytes) ≈ 294 GB a day

Training set, 30 days, every click and 5% of the items shown and not clicked:
  Clicks:        346 million × 30           ≈ 10.4 billion rows
  Not clicked:   16.9 billion × 0.05 × 30   ≈ 25.4 billion rows
  Total:         ≈ 36 billion rows × about 1 KB with features ≈ 36 TB
```

Two decisions fall out. Log one row per request with the shown items as a list: it is about nine times smaller and keeps the page's order together. And sample the items nobody clicked, recording the sampling rate in every row so counts can be scaled back. Training still reads tens of terabytes, a batch job across many machines ([Data pipelines and analytics](../08-system-design/20-data-pipelines-and-analytics.md)), never a query on the serving database.

## API

*Illustrative sketch of the API.*

```text
GET  /v1/recommendations?surface=home&limit=20&cursor=<opaque>
     → 200 { requestId, items: [{ itemId, position, reason? }], nextCursor }

POST /v1/events/impressions     (batched by the client)
     { requestId, surface, shown: [{ itemId, position, visibleAt }] }   → 202

POST /v1/events/engagements
     { eventId, requestId, itemId, kind: "open" | "watch" | "like" | "hide" | "buy",
       value?, occurredAt }                                              → 202
```

An **impression** is one item actually shown to a person. An **engagement** is anything the person does with an item: opening it, watching it for 30 seconds, liking it, hiding it.

Three details matter more than the shape.

- **`requestId` ties everything together.** The server logs what it served under that id, and the client sends it back with every event. A join on `requestId` tells you which list, model version and experiment group led to each click.
- **The client reports impressions.** Only the client knows what reached the screen. Item 18 of 20 may never have been scrolled into view; counting it as "shown and ignored" teaches the system something false.
- **`eventId` makes resends harmless.** Clients retry on bad networks. The ingestion path drops a repeated `eventId`, as [Case study: ad click aggregation](19-ad-click-aggregation.md) does for clicks it must count once.

The optional `reason` ("Because you watched X") is cheap, because the candidate source already knows it, and it helps both people and engineers understand the list.

## High-level design

```text
clients ── impressions, engagements ──> ingestion ──> EVENT LOG (append only, by hour)
                                                         │                     │
                                     offline (hours)     │                     │  streaming (seconds)
                                     ┌───────────────────┘                     └──────────────┐
                                     ▼                                                        ▼
                     training job ──> model registry                           session feature job
                     related-items job ──> related-item tables                 (last 20 items engaged,
                     embedding job ──> nearest-neighbour index                   hidden this session)
                     popularity job (every 5 min) ──> popular lists                   │
                     feature backfill ──> FEATURE STORE, offline part                 │
                                              │ same definitions                      │
                                              ▼                                       ▼
                                         FEATURE STORE, online part (key-value, in memory)

client ── GET /v1/recommendations ──> recommendation service
                                       ├─ experiment service: which arm is this person in?
                                       ├─ page cache: a ranked page for (user, surface)? hit → respond
                                       ├─ user features (online store)
                                       ├─ candidate sources, in parallel, 40 ms timeout each:
                                       │    related to recent items │ nearest neighbours │
                                       │    popular in context      │ new items
                                       ├─ merge, remove duplicates, filter
                                       ├─ ranker (model from the registry, item features in memory)
                                       ├─ re-ranker (diversity, freshness, exploration, business rules)
                                       ├─ write the served list to the event log under requestId
                                       └─ hydrate and respond
```

Two parts of the request path need a word. The **experiment service** assigns each person to an arm by hashing the user id with the experiment's name, so it needs no stored state per person, only the experiment's configuration ([Experimentation and feature platforms](../08-system-design/21-experimentation-and-feature-platforms.md)). The page cache entry is deleted by any engagement event, so a cached page outlives a fresh action by only the few seconds the event takes to arrive (the cold-start deep dive traces that path) ([Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md)).

The **feature store** holds **features**: the named inputs a model uses, such as "how many items in this category the person opened in the last 7 days" or "how many times this item was shown yesterday". It has two parts. The **offline part** is a large, time-versioned table used to build training data. The **online part** is a fast key-value store holding only the latest value of each feature, used while serving.

## Data model

| Store | Key | Contents | Size (estimate) |
|---|---|---|---|
| Served lists (event log) | `requestId`, partitioned by hour | User, surface, time served, model version, experiment arms, items in order with the source of each | ≈ 294 GB a day |
| Impressions and engagements (event log) | `eventId`, partitioned by hour | `requestId`, user, item, kind, value, `occurredAt` | Hundreds of GB a day |
| Item catalog | Item id | Created at, category, creator, status, regions, safety flags | 5 million rows |
| Feature store, offline | (entity id, feature name, valid from) | Value, valid from, valid until | Tens of TB |
| Feature store, online | Entity id | Latest feature values, version, updated at | Users 50 GB, items 5 GB |
| Related items | Item id | Top 100 related item ids with scores | 5M × 100 × 12 bytes = 6 GB |
| Nearest-neighbour index | Item id | One vector per item | 5M × 128 numbers × 4 bytes ≈ 2.6 GB |
| Popular lists | (region, language, hour band) | Top 500 item ids | Small |
| Page cache | (user, surface) | Ranked list, model version, created at | Short time-to-live |

The offline feature table never overwrites a value. A change adds a row with a new `valid from`. The second deep dive explains why that one rule matters more than any other column.

## Deep dive: the two-stage funnel

The arithmetic said the ranker can score about 500 items per request, out of 5 million. The design therefore narrows the catalog in stages. Early stages handle many items cheaply; later stages handle few items at a higher cost each:

```text
5,000,000 items ─ candidate sources ─> ~800 ─ merge and filter ─> ~500 ─ ranker ─> 500 scored ─ re-ranker ─> 20 shown
        cheap per item, rough                                    costly per item, precise           rules
```

A **candidate** is an item that one of the sources proposes for this request. Each source answers a different question, which is why there are several.

| Source | The question it answers | Built | Served | Weak spot |
|---|---|---|---|---|
| Related to recent items | "People who engaged with what you just engaged with also engaged with what?" | Offline job over 30 days of engagements | Look up the related lists of the person's last 20 items, merge | Cannot propose an item nobody has engaged with yet |
| Nearest neighbours | "Which items are close to your taste?" | Offline job writes one vector per item and per person | Nearest-neighbour search in memory | Needs history to place the person; only as good as the vectors |
| Popular in context | "What do people in this region, language and time of day engage with?" | Job every 5 minutes | One key read | Not personal; feeds the popularity loop in the last deep dive |
| New items | "What arrived today that might suit you?" | Stream of catalog additions | Filter by the person's top categories | No engagement data to judge quality |

**Related to recent items** is the most dependable source. An offline job counts, for each pair of items, how many people engaged with both within a short window, adjusts for each item's own popularity, and keeps the top 100 per item. At request time it is 20 key reads and a merge.

**Nearest neighbours** uses an **embedding**: a list of numbers, say 128 of them, computed for each item and each person so that items people treat as similar end up with similar lists. Finding the items closest to a person's list among 5 million is a **nearest-neighbour search**; approximate indexes give up a little accuracy to answer in a few milliseconds. This chapter treats both as components. [Retrieval-augmented generation](../10-ai-engineering/04-retrieval-augmented-generation.md) explains embeddings and nearest-neighbour search in more depth, and [Semantic search over practice variants](../11-ai-system-design/03-semantic-search-over-practice-variants.md) applies them at Hoist's size. At 2.6 GB, the whole index fits in one machine's memory, so it is copied to every serving host rather than split.

**Merge and filter** comes before ranking. Remove duplicates, noting every source that proposed each item, then remove anything finished, hidden, unavailable in the region or flagged unsafe, so the ranker never spends time on, or logs, an item that must not appear. The [news feed case](06-news-feed.md#deep-dive-ranking-as-a-stage) makes the same rule for blocked authors.

**Ranking** gives each of the 500 a score: how likely this person is to engage well with this item now. It is the only stage that weighs the person's features, the item's features and features of the pair together ("how often this person opened items from this creator"), which is why it is slow per item and sees only a few hundred.

**Re-ranking** turns 500 scores into 20 positions. Sorting by score alone gives a page of near-identical items, so the re-ranker applies rules you can read:

- **Diversity:** at most two items from one category in any five positions, and at most one from any creator in the top ten.
- **Freshness:** at least two items added in the last 7 days in the first 20.
- **Exploration:** up to two positions for items the system knows little about, filled only while such an item still has exposure budget left (the cold-start deep dive explains why).
- **Business rules:** the sponsored slot at position 4; items the person bought this month removed.

Keep re-ranking rules in configuration with names and owners. They change more often than the model, and each one is a decision someone will be asked to explain.

## Deep dive: features and leakage

A ranker learns from past examples: "this person, with these features, was shown this item, with these features, and did or did not engage". Each example's features must be the values that existed **at the moment the item was shown**. This is **point-in-time correctness**.

A worked example. Feature F is "number of cooking items this person opened in the last 7 days".

| Time | What happens | True value of F |
|---|---|---|
| 3 March, 10:00:00 | A cooking item is shown to the person | 2 |
| 3 March, 10:01:00 | The person opens it | 3 |
| 4 March, 02:00 | The training job runs | 3 |

If the training job reads F from today's table, it gets 3 for the 10:00 example. The extra 1 is the click the model is trying to predict. The model learns that F is a strong signal, because in training F contains the answer. This is **leakage**: information from after the event reaching the features for the event. Offline metrics look excellent. In production, where F cannot include a click that has not happened yet, the model does worse than the one it replaced, and nothing in the training report says why.

Two ways to get the values right:

| Approach | How | Cost | Risk |
|---|---|---|---|
| **As-of join** | The offline store keeps every value with `valid from` and `valid until`; for each example, take the value valid at the time it was shown | A large join over the history | Any feature written without history, or backfilled with today's logic, leaks |
| **Log at serving** | When serving, write the exact feature values the ranker saw next to the served list | 20 items × 200 features × 4 bytes = 16 KB a request; × 864 million ≈ 13.8 TB a day | A new feature has no history until it has been logged for weeks |

The choice here is the as-of join for training, plus logging at serving for a 1% sample of requests: 13.8 TB × 1% ≈ 138 GB a day. The sample is not for training. It is a ruler.

It measures the second failure, **training-serving skew**: the same named feature computed differently offline and online, a common reason a recommender gets worse after a release. Typical causes:

- The offline job is written in SQL and the online one in application code, and they disagree on which time zone "the last 7 days" uses. [Time, dates and time zones](../01-foundations/09-time-dates-and-time-zones.md) covers why this goes wrong.
- A missing value is 0 in one path and "unknown" in the other.
- One path counts in seconds and the other in milliseconds.
- The online path reads a value cached 6 hours ago while the training data assumes it was current.

Three defences, from strongest to weakest:

1. **One definition, one computation.** The job that computes each feature writes the same result to both the online store and the offline history, so training reads what serving read.
2. **A skew monitor.** For the 1% sample, recompute each logged feature with an as-of join and compare. Alert when more than, say, 1% of values for any feature differ.
3. **Distribution checks.** Compare each feature's spread of values in training data with what serving sees today. Weaker, but it catches a feature that silently became all zeros.

Only the first removes the cause.

## Deep dive: cold start and freshness

**Cold start** is the problem of recommending with little or no history: a new person, or a new item.

### A new person

The related-items and nearest-neighbour sources both need history. On the first visit there is none. Use what you do know:

- **Context:** region, language, device type, time of day, and the page or campaign that brought the person. "Popular in context" handles this, and it is better than global popularity, because a morning visitor on a phone in one country wants different things from an evening visitor on a television in another.
- **Onboarding questions:** ask the person to pick three topics. It costs one skippable screen and gives an explicit signal on the first request.
- **Fast switching:** after two or three engagements, the related-items source has something to work with, as long as those engagements reach the serving path within the session (see freshness, below).

### A new item

Related-items cannot propose an item nobody has engaged with. The new-items source and an embedding built from the item's attributes (category, creator, description) can, but the ranker has no engagement features for it, so its score is a guess that loses to items with good records. Never shown, it never gains a record: a loop the system cannot leave on its own.

**Exploration slots** break it: reserve up to two of the twenty positions for items with few impressions, used only when a matching item still has budget left, and give each new item a budget, say its first 1,000 impressions, spread over people whose interests match its category. The cost:

```text
New items a day:          50,000
Impressions each:         1,000                        (assumption)
Exploration impressions:  50,000 × 1,000 = 50 million a day
Share of all impressions: 50 million ÷ 17.3 billion ≈ 0.3%
```

For 0.3% of what people see, every new item gets enough exposure to be judged. When an item's budget is spent, it competes on its record like any other.

### How fast an action changes the next page

The requirement is 10 seconds. The path:

```text
person hides an item ──> engagement event (client batches for at most 1 s)
                     ──> event log (about 1 s)
                     ──> session feature job updates "last 20 items" and "hidden this session" (≤ 5 s)
                     ──> deletes the cached page for (user, home)
next request         ──> cache miss ──> candidates and ranking use the new session features
```

The client also removes a hidden item from the screen at once, and the server applies hard filters such as "hidden" and "bought" from the session store on every request, even on a cache hit: showing a hidden item again is a visible mistake, while a ranking a few seconds old is not. The streaming job is an ordinary consumer ([Event-driven architecture and streaming](../08-system-design/08-event-driven-architecture.md)); if it falls behind, recommendations are slightly stale, not wrong.

## Deep dive: evaluation and feedback loops

### Offline metrics and online experiments

An **offline metric** scores a new ranker on logged history without showing anything to anyone; for example, of the items each person went on to engage with, how many would the new ranker have put in the top 20? Offline metrics are fast and safe, and good for rejecting bad models.

They are poor at proving a good one. The log only holds reactions to items the old system chose to show. An item the new ranker likes but the old one never showed has no reaction, so it counts as a miss. Offline metrics favour the system that produced the data.

An **online experiment** shows the new ranker to a random share of people and compares their outcomes with a control group. It is the only test of what matters, but it is slow, and each one spends real people's attention.

| | Offline metric | Online experiment |
|---|---|---|
| Speed | Minutes to hours | Days to weeks |
| Risk to people | None | Some people see a worse page |
| Measures | Agreement with past reactions to past lists | Real behaviour now |
| Bias | Favours the system that made the log | Small, if assignment is random |
| Use it to | Reject bad candidates and choose which to test | Decide what ships |

Clicks are easy to raise with misleading titles, so use a primary metric closer to value, such as return visits after 7 days, plus **guardrail metrics** that must not get worse: hides, reports and the number of distinct items shown. Keep a **long-term holdout**, say 1% of people who always get "popular in context". Experiments compare one ranker with another; only the holdout says what the whole recommender is worth, which is what you need when someone asks whether 3,500 cores are worth paying for.

### Loops the system feeds itself

A recommender shapes the data it learns from. Popular items are shown more, gain more engagement, score higher next time and are shown even more. This **popularity bias** loop narrows the catalog without any single change looking harmful. Measure it every day:

- **Catalog coverage:** the share of items shown at least once in the week. If it falls from 40% to 25% across a quarter, the loop is closing.
- **Concentration:** the share of all impressions that go to the top 1% of items.
- **Exploration outcomes:** how many items that entered through exploration slots later earned positions on their own record.

The defences are already in the design: exploration slots, diversity rules and a new-items source. The metrics tell you whether they are strong enough.

### Learning from what was ignored

This is why the impression log is not optional. An item had 500 clicks yesterday. Shown 2,000 times, that is excellent; shown 2 million times, people mostly ignore it. Without impressions you cannot tell the two apart, or tell "never shown" from "shown and ignored", and a system that logs only clicks learns only from what it already shows.

Record with each served list which source proposed each item and whether it filled an exploration slot. For a small random share of requests, say 0.5%, shuffle the top 50 candidates and record each item's chance of being shown. Those requests give data that does not depend on the current ranker's opinion: the fairest test set you have.

## Failure modes

| Failure | What happens | Response |
|---|---|---|
| Ranker slow or down | The 50 ms slice is missed | Time out at 50 ms; order candidates by a precomputed popularity score; flag the response so it is not counted as the ranker's |
| One candidate source slow | Its candidates are missing | 40 ms timeout per source; build the page from the rest; alert if a source misses on more than 1% of requests |
| Online feature store down | No user features | Rank with default user features; candidates still come from sources that need only item data |
| Nightly job fails | Related lists and vectors get old | Keep serving yesterday's; alert on the age of the newest table, not on job status alone |
| Bad model released | Engagement drops | Release to 1% first; compare with control on guardrails within hours; roll back by switching the registry pointer |
| Training-serving skew | Online results worse than offline | The skew monitor on the 1% sample; one definition per feature |
| Impressions lost (client bug, content blocker) | Items look more popular than they are | Compare served counts with reported impressions per client version; alert on a gap |
| Bots or spam engagement | Popular lists and related lists poisoned | Filter suspected automated traffic before training; cap how much one account can add to any pair count |
| Feedback loop narrows the catalog | Coverage falls slowly | Coverage and concentration on the daily dashboard; exploration budget; holdout comparison |
| Everything fails | No personal ranking | Serve the popular-in-context list from the edge cache; the home page is never empty |

## Evolution over time

Do not build the diagram on day one. Each step waits until a number says it is needed.

1. **Rules and a log.** "Popular in your region this week", "new this week" and "more from categories you opened". No model. But log served lists and impressions with a `requestId` from the first day, because every later step needs that history and it cannot be recovered afterwards.
2. **Related items, offline.** A nightly job over the engagement log. Still ordered by simple rules: related first, then popular.
3. **A learned ranker**, once there is enough data and an online experiment shows it beats the rules. Before this point the arithmetic does not favour a model. Take a product with 10,000 daily users, 10 pages each, 20 items a page and a 2% click rate: 2 million impressions and 40,000 clicks a day over a catalog of 50,000 items, less than one click per item per day. A model has little to learn per item, while "popular in your region this week" is easy to compute, explain and keep working.
4. **Point-in-time features and a skew monitor**, at the same time as the first model, not after the first incident.
5. **Streaming session features** when the 10-second freshness requirement appears.
6. **More candidate sources, exploration slots and a re-ranker** as the catalog grows and coverage starts to fall.
7. **Per-surface models and several regions** when one model no longer suits every surface, or latency from distant markets breaks the budget ([Multi-region and geo-distribution](../08-system-design/15-multi-region-and-geo-distribution.md)).

## What an interviewer probes

| Probe | What a strong answer covers |
|---|---|
| "Why not just score every item?" | 5 million × 0.2 ms is 1,000 core-seconds per request; the funnel and its arithmetic |
| "How many candidates?" | Derived from the ranker's slice and the fleet cost, not picked; candidate count as the cost lever |
| "Precompute or compute on request?" | Both costs shown; split by how fast each part changes; offline candidates, online ranking |
| "Where do features come from?" | Offline and online stores, one definition each, point-in-time values for training |
| "Your model was great offline and worse online. Why?" | Leakage and training-serving skew, and how to detect each |
| "A new user arrives." | Context, onboarding questions, popular lists, and switching within the first session |
| "A new item arrives." | Exploration slots with a budget, and their cost as a share of impressions |
| "How do you know it works?" | Offline metrics to filter, online experiments to decide, guardrails, a long-term holdout |
| "What does the system do to itself over time?" | Popularity bias, coverage and concentration metrics, impression logging, exploration |
| "The ranker is down." | Timeout, popularity fallback, a page that is never empty |

## How Hoist would do it

Hoist already decides what a learner should do next in four places. None is a learned model, and all run on the device.

**Spaced review** (`lib/progress/review.ts`) is a **Leitner system**: each card sits in one of five boxes, and `BOX_INTERVALS` (1, 3, 7, 14 and 30 days) says how long a card in each box waits before it is due again. `scheduleAnswer` moves a card up one box on a correct answer and back to box 1 on a wrong one. `selectDue` sorts the due cards most overdue first, ties by card id, and keeps at most `limit`; `getDueCards` passes `DEFAULT_SESSION_SIZE`, which is 15. In this chapter's terms, due cards are the candidates, "most overdue first" is the ranker, and 15 is the page size.

**The Studio planner** (`buildStudyPlan` in `lib/studio/planner.ts`) filters concepts by track and by focus ("new", "review", "bookmarked" or mixed). When the focus is review, it puts concepts the learner got wrong or marked to revisit first, and it orders the rest by a hash of a seed and the concept id (`fnv1a` from `lib/studio/shuffle.ts`). It returns at most 12 items. It then assigns study modes by taking one mode from each category in turn ("Understand", "Practice", "Apply"), skipping modes the learner has hidden. That interleaving is a diversity rule of the same kind as this chapter's re-ranker.

**Daily picks** hash the date. `dailyChallengeId` in `lib/challenges/daily.ts` sorts the challenge ids and takes the one at `seededHash("hoist-daily:" + day) mod n`, so every learner gets the same challenge on the same day, "with no server and no stored state", as its comment puts it. `dailyPracticeId` in `lib/practice/selection.ts` does the same over all 18,000 practice variants (300 families of 60, `VARIANTS_PER_FAMILY` in `lib/practice/metadata.ts`), and its comment says generation "never reads the clock or uses randomness". `surprisePracticeId` picks only from the families the practice bank is showing.

**Cold start** is the placement quiz. `scorePlacement` in `lib/placement/score.ts` recommends the first track with a missed question, and `recommend` explains the result in plain words. SPEC 5.3 makes the quiz optional and skippable. It is this chapter's onboarding question, answered by a rule a learner can check.

These rules have four properties a large recommender gives up:

- **Deterministic.** The same store on the same day gives the same answer, so a bug report reproduces exactly.
- **Explainable.** "This card is due because you got it wrong yesterday" is the whole explanation.
- **Offline.** They read the device's own store (IndexedDB, through `lib/progress/local.ts`) and work with no network connection.
- **Private.** They need no other learner's data, which keeps the promise in `app/privacy/page.tsx`: "No analytics, advertising or third-party trackers".

For a learned recommender to beat them, Hoist would first have to collect, with each learner's clear consent and a way to turn it off, data it does not keep today:

1. **What was suggested and whether it was taken**, Hoist's version of the impression log. Signed-in learners already sync completions and review cards (`lib/progress/sync.ts`; the `completions` and `review_cards` tables in `lib/db/schema.ts`), but nothing records what was offered and ignored.
2. **An outcome worth learning.** Not a click, but "the learner remembered it later": the next review of the same card. With intervals of up to 30 days, each outcome takes up to a month to arrive.
3. **Data pooled across learners**, such as how hard each practice variant is at a given point in a track: exactly what the current design avoids holding.

The volume would also be small. With the 100,000 daily learners assumed in [Approaching a system design](../08-system-design/01-approaching-a-design.md) and, as a further assumption, 5 suggestions shown to each learner a day:

```text
Suggestions shown a day:  100,000 × 5 = 500,000
Per practice variant:     500,000 ÷ 18,000 ≈ 28 a day, before splitting by learner level
This case, for contrast:  17.3 billion impressions a day
```

That is step 1 of the evolution above: rules, plus a consented log if the product ever wants to reach step 3. What to build for "what to practise next" is the question in [Exercise 16](../07-practice/16-design-search-and-recommendations.md), so this chapter stops here; bring the latency budget, the point-in-time rule and the exploration arithmetic to it. A model-chosen schedule is a separate design in [A model-chosen review scheduler](../11-ai-system-design/08-model-chosen-review-scheduler.md).

### The trade-offs

For the large service: **we chose candidate lists built offline, online ranking of 500 candidates in a 50 ms slice, and a short per-user page cache that any engagement clears, giving up the roughly eightfold compute saving of fully precomputed ranked lists, because the next page has to reflect what the person did seconds ago and a new item has to reach people on the day it is added.**

For Hoist: **we chose deterministic rules on the device, giving up whatever a learned ranker might gain, because the rules are explainable, reproducible, work offline and need no other learner's data, and Hoist does not collect the impressions and delayed outcomes a model would need to learn from.**

## Key takeaways

- Split the 200 ms budget first; the ranker's slice and the fleet cost together set the candidate count, and the candidate count is the main cost lever.
- Use a funnel: several cheap candidate sources, each answering a different question, then an expensive ranker on a few hundred items, then re-ranking rules you can read.
- Every training example needs feature values as of the moment the item was shown; define each feature once and measure skew between offline and online on a logged sample.
- Log what was shown, with a `requestId`, from the first day; without impressions you cannot learn from what was ignored or see the popularity loop closing.
- For a small product, explainable rules beat a model until there is enough data per item to learn from; Hoist's Leitner boxes and date hashes are the right answer at its scale.

## Try it

Change one number and redo the design in under an hour. The product adds a "watch next" surface under every item, with a 100 ms p99 budget instead of 200 ms and 60,000 requests a second at peak. Redo the latency budget table and the candidate arithmetic with the work shown: how many candidates fit in the ranker's new slice, how many cores the fleet needs, and whether the item-to-item related list alone could serve this surface without a ranker. Then write under 300 words on which candidate sources you would keep, what you would now precompute that you computed on request before, and what you would log. End with one sentence of the form "we chose X, giving up Y, because Z". Label every invented number "Assumption", and check your write-up against the [system design doc template](../templates/system-design-doc.md).

## Senior signals

- They treat the ranking model as one component with a time limit, and spend their design time on logging, feature consistency and the serving path the model depends on.
- They ask how each training feature was computed as of the moment of the impression before they trust an offline improvement.
- They name the loops a recommender creates, track coverage and concentration next to engagement, and recommend rules over a model when the data is thin.

---

Next: [How large language models work, for engineers](../10-ai-engineering/01-how-llms-work-for-engineers.md)
