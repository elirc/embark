# Case study: typeahead and search autocomplete

> **Reading time:** 28 minutes
> **Prerequisites:** [Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md), [Data at scale](../08-system-design/03-data-at-scale.md), [Performance engineering](../04-systems/01-performance.md), [Case study: a distributed cache](04-distributed-cache.md)
> **Summary:** Suggestions on every keystroke within 100 ms: a top-k prefix structure, building it from query logs offline, serving it from memory and the edge, and blending in what is trending now.

**Typeahead**, also called **search autocomplete**, is the list of suggested searches that appears under a search box while you type. You type "how to bo" and the box offers "how to boil an egg", "how to boil potatoes" and eight more.

Many first answers run a search engine prefix query on every keystroke. That works at small scale and then fails on time. A suggestion that arrives after the next keystroke is useless, and people type a character every 100 to 300 ms.

The argument of this case is that **typeahead is a latency problem disguised as a search problem**. The answer for a given prefix barely changes within an hour. So you compute almost every answer offline and make serving a memory lookup. The design work is then the structure that holds the answers, the pipeline that builds them safely from logs, and the path that gets them to the screen in time.

[Search systems](../08-system-design/18-search-systems.md) explained full-text search and relevance and introduced the trie. This case treats ranking as one score per query and spends its time on the system around it.

Try the design yourself for 20 minutes before reading on, then compare ([How to use this material](../00-how-to-use-this.md) explains why).

## Requirements and non-goals

The product is a general web search box used in many countries. Suggestions are **query completions**: whole queries that other people have searched for, which start with what you have typed.

**Functional:**

- Show up to 10 suggested queries that start with the current text, best first.
- Suggestions depend on the **locale**: the language and region setting, such as `en-GB` or `pt-BR`.
- Recent searches made on this device appear first when they match.
- Queries that spike right now, such as a news event, appear within about 15 minutes.
- Offensive, dangerous or personal suggestions never appear, and a reported one can be removed within minutes.

**Non-functional, as numbers:**

- 100 ms at the 95th percentile (p95), from the moment the client sends a request to the moment the suggestions are painted. The short wait before sending, covered under serving, is on top.
- Available 99.9% of the time. When suggestions fail, the search box still works.
- A new daily index reaches every server within 2 hours of the end of the day's logs.

**Non-goals:**

- **Not the results page.** What happens after Enter belongs to [Search systems](../08-system-design/18-search-systems.md).
- **No spelling correction** beyond what the log already contains.
- **No per-person ranking on the server.** The personalisation deep dive explains why the device does that job.
- **No document suggestions.** Jumping straight to a page, as Hoist's palette does, is a different product.

## Estimates

Every input is an **assumption** unless it cites a requirement.

| Input | Value | Source |
|---|---|---|
| Searches a day | 50 million | Assumption |
| Suggestion requests per search, after the client waits for pauses | 6 | Assumption |
| Distinct queries in the last 28 days of logs | 20 million | Assumption |
| Average query length | 20 characters | Assumption |
| Suggestions per prefix | 10 | Requirement |
| Peak rate compared with the daily average | 3 times | Assumption |
| Locales | 20; the largest has 40% of queries | Assumption |
| CDN locations serving the product | 50 | Assumption |

### Request rate

```text
Suggestion requests a day:  50,000,000 × 6               = 300,000,000
Average rate:               300,000,000 ÷ 86,400 s       ≈ 3,500 a second
Peak rate:                  3,500 × 3                    ≈ 10,400 a second
Response size:              10 × 30 bytes + about 200 bytes of headers ≈ 500 bytes
Peak response traffic:      10,400 × 500 bytes           ≈ 5.2 MB a second
```

Ten thousand requests a second is modest for servers that only read memory, and the bandwidth is small. Neither will decide the design. The 100 ms will.

### Where the 100 ms goes

| Step | Budget | Note |
|---|---|---|
| Client: request built and sent | 5 ms | The connection is already open |
| Network to the nearest region and back | 50 ms | Assumption: most people within about 2,000 km of a region |
| Load balancer and routing | 3 ms | |
| Lookup and merge | 1 ms | A memory read; the deep dives show why |
| Writing the response | 1 ms | |
| Client: parse and paint | 15 ms | On a mid-range phone |
| Margin | 25 ms | Queueing, garbage collection pauses, retries |

The network takes half the budget and the lookup about 1%. That is the whole case in one table. A design that does real work per request, such as scoring thousands of matches, competes for a budget the network already mostly owns. A design that moves the answer closer, to a CDN location or to the device, saves far more than any faster lookup.

### Why precomputing is safe: how fast answers change

Score each query by how many distinct people searched for it each day, with older days counting less. Use a **half-life** of 7 days: a search from a week ago counts half as much as one from today. Over a 28-day window:

```text
Weight of a day that is a days old:   0.5^(a ÷ 7)
Daily factor:                         0.5^(1 ÷ 7) ≈ 0.906
Sum of all 28 weights:                (1 − 0.5^4) ÷ (1 − 0.906) ≈ 0.94 ÷ 0.094 ≈ 10
Share of the score from today:        1 ÷ 10 = 10%
Share from the last hour:             10% ÷ 24 ≈ 0.4%
```

An hour of new searches moves a score by under half a percent. A top-10 list changes in that hour only if two queries are within half a percent of each other, which matters to nobody, or if one query suddenly spikes. Spikes get their own path in the last deep dive. Everything else can be computed once a day.

### Memory: a trie with top-k lists against a sorted array

A **trie**, or prefix tree, is a tree in which each edge carries one character, so the path from the root to a node spells a prefix. A **top-k list** is the k best items, here the 10 best queries under a prefix. If every node stores its own list, answering a prefix means walking a few edges and returning the list. There is no searching at request time.

```text
Characters in the log:       20,000,000 queries × 20 characters = 400,000,000
Trie nodes (assumption: shared prefixes save half)              ≈ 200,000,000
Per node: character and child links ≈ 32 bytes
          top-10 list of 4-byte query ids = 40 bytes            → 72 bytes
Nodes:                       200,000,000 × 72 bytes            ≈ 14.4 GB
Query text and scores:       20,000,000 × (20 + 4) bytes       ≈ 0.5 GB
Total, one copy:                                                ≈ 15 GB
```

A **radix tree** is a trie in which each chain of single-child nodes is merged into one node with a longer edge label. With n stored queries it has at most about 2n nodes, because every node either ends a query or is a point where paths split.

```text
Radix tree nodes:   at most 2 × 20,000,000 = 40,000,000
Nodes:              40,000,000 × 72 bytes  ≈ 2.9 GB
With query text:    2.9 + 0.5              ≈ 3.4 GB
```

A **sorted array** is simpler still: every query in alphabetical order, with its score. All queries starting with a prefix sit in one contiguous range, which two **binary searches** find (each halves the range at every step, so about 25 steps for 20 million entries). The catch is finding the 10 best in that range: for the prefix "s" it might hold a million queries. So precompute only where the range is large. Store top-10 lists for every prefix whose range holds more than 1,000 queries, and scan the range for every other prefix.

```text
Array:              20,000,000 × (20 bytes of text + 4 offset + 4 score) ≈ 560 MB
Large prefixes:     at most 20,000,000 ÷ 1,000 = 20,000 per prefix length
                    × about 20 lengths = 400,000 prefixes × 50 bytes ≈ 20 MB
Total:                                                                ≈ 580 MB
Worst scan:         1,000 entries at about 10 ns each                 ≈ 10 µs
```

### The privacy filter is also a memory filter

The build drops every query that fewer than 20 distinct people searched for in the window; the building deep dive explains why. Most distinct queries in a log are rare, so assume 80% fail this test.

```text
Queries kept:       20,000,000 × 0.2 = 4,000,000
Radix tree:         8,000,000 nodes × 72 bytes + 4,000,000 × 24 bytes ≈ 0.7 GB
Sorted array:       4,000,000 × 28 bytes + the large-prefix table     ≈ 0.12 GB
```

Every locale together fits in under 1 GB. A rule written for safety turned a sharding problem into a single-machine one.

### How much the edge can absorb

Prefixes of one or two characters are the same for everyone in a locale and there are few of them, so a CDN (content delivery network) can answer them from its own copies.

```text
Share of requests with 1 or 2 characters:
  the first character, sent at once:              1 of 6 requests
  the second character, in half of searches:      0.5 of 6 requests
  (1 + 0.5) ÷ 6                                    = 25%
Short-prefix requests at peak:   10,400 × 0.25    = 2,600 a second
Possible cache keys:             (40 one-character + 1,600 two-character) × 20 locales ≈ 33,000
Keys warm at a typical location (assumption):     5,000
Requests reaching the servers:   5,000 keys × 50 locations ÷ 900 s (15-minute lifetime) ≈ 280 a second
CDN absorbs:                     (2,600 − 280) ÷ 2,600 ≈ 89% of short prefixes ≈ 22% of all requests
```

The CDN removes about a fifth of the load. Three-quarters of requests have three or more characters, spread over millions of prefixes, and still reach the servers. It is also the easiest fifth to remove: every person in a locale asks the same short prefixes, so one copy at the edge serves them all.

## API

*Illustrative sketch of the API.*

```text
GET /v1/suggestions?prefix=how%20to%20bo&locale=en-GB

200 OK
Cache-Control: public, max-age=900          (prefixes of 1 or 2 characters)
Cache-Control: private, max-age=900         (longer prefixes: the browser may keep them, the CDN does not)
{
  "prefix": "how to bo",
  "version": "en-GB/2026-10-16.1",
  "complete": false,
  "suggestions": [
    { "text": "how to boil an egg" },
    { "text": "how to boil potatoes" }
  ]
}
```

**The client normalises the prefix before sending it:** lower case, Unicode normalisation, runs of spaces collapsed, leading spaces removed. "How  To" and "how to" then share one cache entry. [Text, Unicode and encodings](../01-foundations/08-text-unicode-and-encodings.md) explains why strings that look the same can differ in bytes. The server normalises again and never trusts the client to have done it.

**`complete` says the list is the whole answer.** When fewer than 10 queries start with a prefix, the server returns all of them with `complete: true`, and the client answers every longer prefix by filtering that list.

**`version` names the index that answered,** so every report of a bad suggestion points at the files that produced it.

There is no user id and no cookie in the request. A request that carries identity cannot be shared through a CDN, and the server has no use for it.

## High-level design

```text
 search box ── submitted queries ──> query log (append-only, 28 days)
     │                                     │                    │
     │                              daily batch            stream of events
     │                                     v                    v
     │                             offline builder      trending counter
     │                         aggregate, decay, filter   5-minute windows
     │                                     │                    │
     │                                     v                    v
     │                    versioned index files      trending overlay files
     │                    en-GB/2026-10-16.1/...     en-GB/trend/1700...
     │                                     │                    │
     │                                     └──── manifest ──────┘
     │                                               │
     │                                               v
     │              suggestion servers: replicated, whole index in memory,
     │              swap versions atomically, merge overlay at request time
     │                                               ^
     │                                               │ misses only
     └── keystrokes ──> client (wait for a pause, local cache) ──> CDN (1 and 2 characters)
```

Two paths never touch at request time. The **build path** reads logs, writes files and publishes a pointer to them. The **serve path** reads only memory. The link between them is a **manifest**: a small file naming the current index version and trending overlay, with a checksum for each file.

## Data model

| Record | Fields | Lives in | Kept for |
|---|---|---|---|
| Query log event | event time, locale, raw query, normalised query, a pseudonymous id for counting distinct people, whether a suggestion was picked | Append-only log store | 28 days, then deleted |
| Daily aggregate | locale, normalised query, day, distinct people, searches | Warehouse table | 28 days |
| Index file | header (locale, version, build time, prefix range, checksum), string table, array section, top-k section | Object storage, then server memory | The last 7 versions, for rollback |
| Trending overlay | locale, normalised query, trend score, window end | Object storage, then server memory | 1 hour |
| Denylist | normalised query or pattern, reason, added by, added at | Small database, pushed to servers | Until removed |
| Recent searches | the last few submitted queries | The device's own storage | Until the person clears them |

The **pseudonymous id** lets the builder count distinct people without knowing who they are: for example, a keyed hash of the account or device id, with a key that rotates each window. It never reaches an index file.

*Illustrative sketch of one index file's layout, not a real format:*

```text
header       magic, format version 3, locale "en-GB", built 2026-10-16T02:10Z,
             prefix range ["", "￿"), entry count, checksum of the rest
strings      every kept query, UTF-8, sorted, each with a 4-byte offset
scores       one 4-byte score per query, in the same order
large        prefixes whose range holds more than 1,000 queries,
             each with ten 4-byte query numbers, sorted for binary search
```

Every section is a flat array of fixed-size entries or offsets, so the server can map the file into memory and use it as it is, with no parsing and no object per query.

## Deep dive: the structure

The three structures answer the same question and differ in memory, build effort and work per request.

| Structure | Memory, 4 million queries | Work per request | Build | Weak spot |
|---|---|---|---|---|
| Trie with top-10 at every node | About 3 GB | Walk the prefix, return a stored list | Bottom-up pass that merges children's lists | Most memory; many objects if built naively |
| Radix tree with top-10 at every node | About 0.7 GB | Walk the prefix, possibly ending inside an edge label | As the trie, plus merging single-child chains | More complex to build and to test |
| Sorted array with top-10 for large prefixes | About 0.12 GB | Two binary searches, then a table lookup or a scan of at most 1,000 entries | Sort, then one pass to find large ranges | Scan cost depends on the threshold; needs the table |

### How the top-k lists get built

For the trees, build bottom up. A node's list is the best 10 among its own query, if it ends one, and its children's lists. Merging a few sorted lists of 10 is cheap, so the build is one pass. Correctness is easy to test, because a node's list can only contain queries that start with its prefix: for any prefix, compute the top 10 by brute force from the raw scores and compare. Deep nodes are wasteful, since a node with one query below it stores a list of one. Real implementations store lists only at nodes with more than 10 queries below them and walk down for the rest, which is the sorted array's threshold idea again.

### Why the sorted array is the default here

At 4 million queries the sorted array uses about a sixth of the radix tree's memory, builds with a sort every data tool already has, and loads as flat arrays. Its worst request scans 1,000 entries, about 10 µs or 0.01% of the budget, and prefixes with larger ranges never scan, because the table answers them.

The trie wins when the index holds hundreds of millions of queries and per-node lists are the only way to bound the work. Interviewers often expect a trie; a strong answer draws it, computes its memory, then says what it would ship.

### What the score is not

The score here is a decayed count of distinct people. Real products add signals, such as whether people picked a suggestion when shown it. Each is a column in the daily aggregate and a weight in the builder, and none changes the serving path, so ranking can change daily without touching the system that must answer in 1 ms. [Case study: a recommendation system](20-recommendation-system.md) covers ranking pipelines and their feedback loops.

## Deep dive: building from logs

The builder runs once a day per locale over the last 28 days of aggregates, and it is where almost all the safety of the system lives. [Data pipelines and analytics](../08-system-design/20-data-pipelines-and-analytics.md) covers batch jobs and late data in general.

1. **Aggregate.** For each locale and normalised query, count distinct people and searches per day. Only submitted searches count. A prefix typed on the way to the real query is not a query.
2. **Decay.** Compute each score with the 7-day half-life from the estimates.
3. **Apply the minimum.** Drop any query that fewer than 20 distinct people searched for in the window.
4. **Filter.** Remove queries that match the denylist, the safety classifiers or the personal-data patterns.
5. **Write.** Sort, build the large-prefix table, and write the index files and checksums under a new version.
6. **Check.** Run the release checks below. Only if all pass, write a new manifest pointing at the new version.

### Why a minimum count of distinct people

A rare query can identify a person. If one person searches for their own name followed by their street, and the system then suggests that query to everyone who types the name, it has published their address. The rule is simple: a query is suggested only if many different people searched for it.

Count distinct people, not searches. One person who searches 50 times would pass a count of searches, and could plant a suggestion on purpose. Twenty is an assumption; a privacy review sets the real number and writes down its reason. [Privacy, compliance and the data lifecycle by design](../08-system-design/26-privacy-compliance-and-data-lifecycle.md) covers thresholds like this and the 28-day deletion of the raw log.

Some queries are personal even when common, such as a phone number on a poster, so add crude pattern filters for email addresses, long runs of digits, postal addresses and card numbers. Losing some harmless queries is an acceptable cost.

### Filtering offensive and unsafe suggestions

A suggestion is the product speaking. If someone types a person's name and the box suggests a crime next to it, the product has made a claim. Three layers keep this out:

| Layer | Catches | Speed of change |
|---|---|---|
| Term and pattern lists, per locale | Slurs, explicit terms, known harmful phrasings | Edited by a policy team; applied at the next build and at serving |
| A classifier over each candidate query | New phrasings of the same categories | Retrained occasionally; applied at the build |
| A serving-time denylist | Anything reported, or a name in a legal request | Pushed to servers within minutes |

The serving-time denylist exists because a harmful suggestion reported at 09:00 must not wait for tomorrow's build. Servers remove listed queries from every response, returning fewer than 10 if needed. CDN copies of short prefixes keep the old answer for up to 15 minutes, so a severe case also purges those few keys. Purging a handful of keys is fine; [Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md) explains why relying on purges for everything is not.

### Shipping an immutable versioned file

The builder never edits an index in place. Each build writes new files under a new version, such as `en-GB/2026-10-16.1/`, and those files never change. A server reads a version only after the manifest names it, and the manifest is written last, so it can never read a half-written index. Rollback is a manifest that names yesterday's version, whose files are still there. And the `version` in each response names the exact files behind it.

A bad index reaches every person in a locale at once, so the release checks are cheap and strict:

| Check | Fails when |
|---|---|
| Size | Query count differs from yesterday's by more than 20% |
| Known prefixes | Any of a few hundred prefixes with obvious answers loses its expected top suggestion |
| Denylist | Any denylisted query is present |
| Overlap | Fewer than 70% of the top-10 lists for the 10,000 busiest prefixes match yesterday's |
| Format | Checksums or section offsets do not verify |

A failed check keeps yesterday's index in service and pages the owning team. Suggestions a day old are fine. A broken or harmful index is not.

## Deep dive: serving

### Servers: replicate first, shard when you must

Each suggestion server holds every locale's index in memory, under 1 GB by the estimates. All servers are identical, so a load balancer can send any request to any of them, and losing one loses only capacity.

Assume each request costs about 50 µs of processor time including HTTP handling, so one core serves about 20,000 a second. After the CDN takes its fifth, peak is about 8,100 a second: under half of one core. Distance and failure set the server count, not load. Three regions keep people near one, and three servers per region let one fail during a deploy of another. Nine mostly idle machines is the right answer, and saying so beats inventing a reason for more.

**Sharding**, splitting the data so that each machine holds only part, becomes necessary when the index outgrows memory. Shard by locale first, because locales never mix in a request. If one locale is still too large, shard it by **prefix range**, with boundaries chosen from the sorted array so that each shard holds about the same number of queries and traffic. Do not shard by first letter: far more queries begin with "s" than with "x". A router finds a prefix's shard by binary search over the boundaries. A short prefix such as "s" can span several shards, so the builder also writes top-10 lists for every prefix that crosses a boundary, and the router answers those itself.

### Edge caching for short prefixes

Responses for one- and two-character prefixes are `public` with a 15-minute lifetime, so the CDN keeps them and absorbs about 89% of those requests. Longer prefixes are `private`: a CDN location would rarely see the same long prefix twice before it expired. The 15 minutes is a dial. Shorter lets trending queries reach short prefixes sooner and sends more requests to the servers; longer does the reverse.

Locales with thousands of possible first characters, such as Japanese, need a cutoff chosen by measurement. Their text is often typed through an **input method editor** (IME), software that builds each character from several keystrokes; send nothing while it is composing.

### The client: waiting for pauses, a local cache, and order

The client does more to meet the budget than any server.

- **Wait for a pause.** Send the first character at once, then send only after typing pauses for about 150 ms, longer than the usual gap between keystrokes. This is called **debouncing**, and it is why the estimate is 6 requests per search and not 20.
- **Cache by prefix** for the session, so backspace and retyping cost nothing, and use a cached shorter prefix's list when it was `complete`.
- **Keep the connection open.** A new TLS connection costs at least one extra round trip, more than the whole server budget. Open it when the search box gets focus.
- **Ignore stale answers.** Responses can arrive out of order. Show one only if its prefix is still exactly the current normalised text; otherwise a late answer for an older, shorter prefix would replace a newer one.

*Illustrative sketch, not from any repository:* the client's local answer and its staleness check.

```ts
type Suggestions = { prefix: string; complete: boolean; suggestions: { text: string }[] };

const cache = new Map<string, Suggestions>();

function fromCache(prefix: string): string[] | null {
  const hit = cache.get(prefix);
  if (hit) return hit.suggestions.map((s) => s.text);
  // A shorter prefix whose list was complete answers every longer one.
  for (let n = prefix.length - 1; n >= 1; n--) {
    const shorter = cache.get(prefix.slice(0, n));
    if (shorter?.complete) {
      return shorter.suggestions.map((s) => s.text).filter((t) => t.startsWith(prefix));
    }
  }
  return null;
}

function shouldShow(response: Suggestions, normalisedInput: string): boolean {
  // Drop answers for text the person has already changed, including late ones.
  return response.prefix === normalisedInput;
}
```

### Swapping index versions atomically

Servers check the manifest every minute. When it names a new version, a server:

1. Downloads the files and verifies every checksum.
2. Maps them into memory beside the old version, so plan memory at twice the index size.
3. Runs a few hundred known prefixes against the new copy and compares with the build's expected answers.
4. Replaces one reference, the "current index" pointer, in a single step. Requests already running finish on the old version.
5. Releases the old version after a short drain, keeping its files on disk for rollback.

Spread the swap over 10 minutes with a random delay per server, so a bad version reaches a few servers first and their error rate can stop the rollout. Meanwhile one person's keystrokes may hit different versions and the list may shift slightly. Accept that; sticky routing would fix it but make load uneven.

## Deep dive: freshness and personalisation

### A streaming path for what is trending

The daily build cannot see a query that started an hour ago. A **streaming path** can: a job that reads the same query log as events arrive and keeps counts in short windows, here distinct people per locale and query in 5-minute windows over the last hour.

A query is **trending** when at least 50 distinct people searched for it in the last hour and its rate is at least 5 times its average hourly rate over the past week. A brand-new query has an average of zero, so only the first test applies, and its threshold is above the daily build's 20 because an hour is less evidence. Both numbers are assumptions to tune.

Every 5 minutes the job writes a **trending overlay** per locale, at most 10,000 queries with a trend score, and updates the manifest. At request time the server takes the daily top-10 and any overlay queries that start with the prefix (two binary searches over a small sorted list), merges them by score, and applies the denylist.

*Illustrative sketch:* the merge at request time.

```ts
interface Candidate { text: string; score: number }

function merge(daily: Candidate[], trending: Candidate[], denied: Set<string>, k = 10): Candidate[] {
  const best = new Map<string, Candidate>();
  for (const c of [...daily, ...trending]) {
    const seen = best.get(c.text);
    if (!seen || c.score > seen.score) best.set(c.text, c);
  }
  return [...best.values()]
    .filter((c) => !denied.has(c.text))
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}
```

Trending is the riskiest source: an hour of evidence, no release checks, and spikes driven by news about deaths and disasters or by groups pushing a phrase. So it gets stricter rules: the higher threshold, the same classifiers, a cap of 2 trending entries in any list of 10, and a review queue where people check the top new entries per locale every few minutes. When in doubt, a query waits for the daily build.

### Personalisation on the device

The most useful personal suggestion is something you searched for before, and that needs no server. The client keeps the last few submitted queries in the device's storage and shows matching ones above the server's list, marked as recent. The server stays identity-free, so the CDN can still share answers; nothing personal leaves the device; and it costs no network time.

Server-side personalisation, such as ranking by long-term interests, would put identity on every request, end CDN sharing, and add a profile store to the 1 ms path. For query completion the gain is usually small next to recent searches. Leave it out until an experiment says otherwise; [Experimentation and feature platforms](../08-system-design/21-experimentation-and-feature-platforms.md) explains how to run one.

## Failure modes

| Failure | What happens | Response |
|---|---|---|
| Suggestion servers in one region down | Requests time out; boxes in that region show nothing | Client timeout of about 150 ms, then cached and recent suggestions only; the load balancer sends the region's traffic to the next nearest |
| All suggestion servers down | No suggestions anywhere | Search itself still works; the CDN keeps serving short-prefix copies until they expire |
| Daily build fails or a check fails | No new index | Yesterday's stays in service; page the owning team |
| A harmful suggestion is reported | It is shown until removed | Serving-time denylist within minutes; purge the affected short-prefix CDN keys; add the pattern to the build lists |
| A coordinated group pushes a phrase | A planted query reaches the trending overlay | Distinct-people counting, rate limits per pseudonymous id, the per-list trending cap and the review queue |
| A new version is bad in a way checks missed | Wrong or empty suggestions for a locale | Staged swap stops on error rate; rollback by pointing the manifest at yesterday's version |
| A server runs out of memory during a swap | The process restarts while loading | Memory planned at twice the index size; a server that fails to load stays on the old version and alerts |
| Responses arrive out of order | The list shows suggestions for an older prefix | The client discards any response whose prefix is no longer the current input |
| The query log stream lags | Trending stops updating | The overlay has a 1-hour lifetime; when stale, servers serve the daily index alone |
| A rare personal query passes the filters | A private detail could be suggested to strangers | Minimum distinct people, personal-data patterns, the fast removal path, and 28-day log deletion so the source disappears too |

## Evolution over time

| Stage | Shape | Trigger for the next stage |
|---|---|---|
| 1. No suggestions | Search box only | Product wants suggestions and has enough searches to rank them |
| 2. Database prefix query | `WHERE query LIKE 'prefix%' ORDER BY score LIMIT 10` on a table of counts, on every keystroke | p95 above budget at peak, or the database spends visible time on suggestions |
| 3. Daily index in server memory | Offline builder, sorted array, minimum count, filters, immutable versions | Short prefixes dominate server load, or people far from the servers see slow suggestions |
| 4. Edge and client | CDN for short prefixes, debounce, local cache, `complete` flag, several regions | News events show in search but not in suggestions for a day |
| 5. Trending overlay | Streaming counts, overlay every 5 minutes, review queue | The index no longer fits comfortably on one machine |
| 6. Sharded index | Shards by locale, then by prefix range, with a router | None in this design |

Do not skip stage 2 to look thorough. With a few thousand distinct queries and an index on the query column, a database prefix query takes a few milliseconds. The trigger is a measurement, not the size of the company.

## What an interviewer probes

| Question | A weak answer | A strong answer |
|---|---|---|
| How many requests? | "50 million a day" | Multiplies by requests per search, shows about 10,000 a second at peak, and explains how debouncing set the multiplier |
| Where does the latency go? | "The lookup must be fast" | Breaks 100 ms into network, server and client, shows the lookup is about 1%, and concludes that moving answers closer matters more |
| Trie or something else? | Draws a trie and stops | Computes the trie's memory with top-k lists, compares a radix tree and a sorted array, and picks one with reasons |
| How do suggestions get built? | "Count queries" | Decay with a stated half-life, minimum distinct people, filters, immutable versions and release checks |
| Can a suggestion leak someone's data? | Not considered | Explains how a rare query identifies a person, why distinct people and not searches, and the removal path |
| How do you deploy a new index? | "Restart the servers" | Atomic pointer swap with memory for two copies, staged rollout, rollback by manifest |
| How fresh are suggestions? | "Rebuild more often" | Shows why a day is enough for most prefixes, adds a trending overlay, and names its abuse risks |
| How would you personalise? | "Per-user tries on the server" | Recent searches on the device; explains how identity on the request would end CDN sharing |

## How Hoist would do it

Hoist takes the opposite extreme. Instead of precomputing answers on servers and moving them close to the person, it ships the whole index to the browser and answers every keystroke there.

`scripts/build-search-index.ts` runs before every build and dev server. It collects documents with `buildSearchDocs` in `lib/search/build.ts` and `buildStudioSearchDocs` in `lib/search/studio.ts`, and writes one serialised MiniSearch index to `public/search-index.json` (`SEARCH_INDEX_PATH` in `lib/search/options.ts`). MiniSearch is a full-text search library written in JavaScript. The options in that file turn on prefix matching (`prefix: true`), forgive typos only on words longer than four characters (`fuzzy: (term) => (term.length > 4 ? 0.2 : false)`), and require every query word to match (`combineWith: "AND"`).

`DECISIONS.md` records the index's growth. Under "Search index size" it held 609 documents at about 340 KiB in milestone 12. A later entry records 1,680 documents at 874.5 KiB and raises the budget to 950 KiB, which is `searchIndexBytes` in `scripts/perf-budgets.ts`. The file in the current build is 895,553 bytes, about 213 KiB after gzip.

`loadSearchIndex` in `lib/search/client.ts` fetches the index and imports MiniSearch the first time the palette opens and keeps the result for the page; `groupResults` sorts hits into groups. `components/search/SearchPalette.tsx` calls `searchGrouped` in a `useMemo` that depends on the query, so every keystroke runs a full search on the device with no waiting and no network. `lib/search/recent.ts` keeps the last `MAX_RECENT` (5) searches per device in `localStorage`, newest first, shown when the box is empty. That is this case's device personalisation, already built.

### Why the opposite extreme is right for Hoist

**The corpus is small.** About 1,700 documents fit in under a megabyte. This case's 4 million queries, even as a lean sorted array, would be about 120 MB.

**It is the same for every learner.** Everyone searches the same lessons, projects and glossary terms, which change only at deploy. One file serves everyone, cached like any other asset.

**It must work offline.** The service worker serves `/search-index.json` stale-while-revalidate (`strategyFor` in `lib/offline/caching.ts`), so a device that has opened search once can search on a train. A server design cannot: `strategyFor` returns `bypass` for every path under `/api/`, so a suggestion request would fail offline.

On latency, Hoist beats anything in this case: after the first load, the network share of the budget is zero.

### What this case's design would cost Hoist

| | Hoist today | This case's design for Hoist |
|---|---|---|
| What is suggested | Documents, by title and text | Queries other learners typed |
| Latency per keystroke | A local search, no network | A round trip, about half of 100 ms |
| Offline | Works after the first open | Fails |
| Data collected | None; queries never leave the device | A log of every submitted query |
| New systems | One build script | Query log, builder, trending job, servers, CDN rules, review queue |
| Bytes | One download of about 213 KiB gzipped | About 500 bytes per request, 6 requests per search |

On bytes alone the server wins only for people who rarely search: 213 KiB ÷ (6 × 0.5 KB) ≈ 71 searches before it has sent more than the single download.

The heavier costs are not bytes. A query log would break a promise. The privacy page, `app/privacy/page.tsx`, in its section on learning without an account, lists recent searches among the things kept in the browser's local storage and says "None of it is sent to Hoist"; it also lists "No analytics, advertising or third-party trackers". And the minimum-count rule that makes query completion safe would leave Hoist almost nothing to suggest. Using the learner numbers assumed in [Approaching a system design](../08-system-design/01-approaching-a-design.md):

```text
Daily learners (assumption):                                    100,000
Share who search on a given day (assumption):                  10%
Searches in 28 days:              100,000 × 0.10 × 28          = 280,000
Distinct queries (assumption: 1 in 3 searches is new):         ≈ 93,000
Queries searched by 20 or more distinct people (assumption: a long tail, as in most search logs): a few hundred
```

A few hundred popular queries add little over 1,680 titles that are already searchable by prefix. For Hoist, completing to documents is the better product.

What Hoist should do when its corpus grows, for example to every practice variant, is the question [Exercise 16](../07-practice/16-design-search-and-recommendations.md) asks. Bring this case's latency budget table and memory arithmetic to it.

### The trade-offs

For Hoist: **we chose to keep shipping the whole document index to the browser, giving up popular and trending query suggestions, because the corpus is small and identical for every learner, search must work offline, and a query log would break the privacy page's promise.**

For the general design: **we chose a daily, immutable top-k index served from memory as a sorted array, with the CDN for one- and two-character prefixes, a small trending overlay and recent searches on the device, giving up minute-level freshness for most queries and server-side personal ranking, because the answer for a prefix barely changes within an hour and a memory lookup leaves the network nearly all of the 100 ms.**

## Key takeaways

- Typeahead is a latency problem disguised as a search problem. Break the budget down first: the network takes about half of 100 ms and the lookup about 1%, so moving answers closer beats making the lookup faster.
- Precompute because answers are stable. With a 7-day half-life, an hour of new searches moves a score by under half a percent, so a daily build plus a small trending overlay covers almost everything.
- Compute the memory of a structure before choosing it. A trie with top-10 lists at every node can cost 15 GB where a sorted array with a table for large prefixes costs well under 1 GB.
- The minimum count of distinct people is a privacy rule first and a memory saving second; with filters, a serving-time denylist and immutable, checked versions, it is where the safety of the system lives.
- Keep identity off the request. Recent searches on the device give the most useful personal suggestions at no network cost, and leave short-prefix answers shareable at the edge.

## Try it

Redo the estimates for a store's product search box in under an hour. Assume 4 million searches a day, 5 requests per search after debouncing, a peak of 4 times the average, 300,000 distinct queries averaging 24 characters, 60% of them below a minimum of 10 distinct people, and one locale. Show the arithmetic for peak requests a second, memory for a radix tree with top-10 lists and for a sorted array with a 1,000-entry threshold (use this chapter's per-entry sizes), and the share of requests a CDN could absorb by serving one- and two-character prefixes. Then decide whether this product needs stage 3 of the evolution table, or whether stage 2 meets a 100 ms budget, and write under 300 words ending with "we chose X, giving up Y, because Z". Label every number as given or assumed, and compare your answer with the [system design doc template](../templates/system-design-doc.md).

## Senior signals

- They break a latency target into its parts before designing anything, and spend their effort on the largest part, even when that part is the network and not their code.
- They ask how fast the answer changes, and use that to decide what can be computed offline, how often, and what needs a separate fresh path.
- They treat what a system can show to everyone as a privacy and safety decision, with thresholds, filters and a removal path that works in minutes, not as a ranking detail.

---

Next: [Case study: a file sync service](10-file-sync-service.md)
