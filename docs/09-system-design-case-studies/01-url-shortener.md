# Case study: a URL shortener

> **Reading time:** 25 minutes
> **Prerequisites:** [Approaching a system design](../08-system-design/01-approaching-a-design.md), [Data at scale](../08-system-design/03-data-at-scale.md), [Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md), [Four worked case studies](../08-system-design/12-case-studies.md)
> **Summary:** A public link shortener at billions of redirects a day: id generation across many writers, the redirect path and its caches, click analytics off the hot path, and abuse.

A **URL shortener** turns a long web address into a short one, such as `https://sho.rt/k3F9q2xZ`, and sends anyone who opens the short one on to the long one. It is the most common warm-up question in system design interviews, and most answers spend their time on the wrong part. Storage is not the hard part. Done honestly, a shortener is a read-heavy lookup of one key. Its hard parts are making unique ids when many servers create links at once, choosing what the redirect response tells browsers and caches, counting clicks without slowing the redirect, and keeping the service from becoming a delivery system for phishing.

[Case 1 in Four worked case studies](../08-system-design/12-case-studies.md#case-1-warm-up-short-links-for-shared-programs) designed short links for Hoist's playground at about 2,000 links a day and concluded that Hoist should probably build nothing. This case takes the same feature to a general public service, about 1,700 times larger by links created a day. It adds three things the small case did not need: id generation with many writers, a redirect path that must survive one link going viral, and an abuse programme that runs for as long as the links live. Case 1 already compared counter, hash and random ids and did the guessing arithmetic for a 50-bit id. This case builds on that table instead of repeating it.

Try the design yourself for 20 minutes before reading on, then compare ([How to use this material](../00-how-to-use-this.md) explains why).

## Requirements and non-goals

Functional requirements:

- Anyone with an account can shorten a URL and gets back a short link. The same long URL shortened by two people gives two different short links, each owned by its creator.
- Opening a short link redirects the browser to the long URL.
- A creator can choose a **custom alias**, a short code they pick themselves, such as `spring-sale`, if nobody has it.
- A creator can list their links, see click counts per day, and delete a link. An operator can disable any link.
- Links do not expire unless the creator sets an expiry. They are kept for years.

Non-functional requirements, written as numbers:

- A redirect answers within 50 ms at the 95th percentile from the nearest region, and within 150 ms from anywhere.
- The redirect path is available 99.99% of the time, which allows about 4.3 minutes of failure a month. Link creation can be 99.9%.
- A disabled link stops redirecting everywhere within 5 minutes.
- Click counts may lag by up to 10 minutes and may be off by a fraction of a percent. They are not used for billing.

Non-goals, stated so nobody designs for them by accident:

- Changing where a link points after creation. A link that can be changed can be switched to a phishing page after it has been checked and shared (see the abuse deep dive).
- Exact, billable click counts. That is a different problem with different guarantees, covered in [Case study: ad click aggregation](19-ad-click-aggregation.md).
- Private links. A short code is not a password, and the service says so plainly.

## Estimates

| Input | Value | Source |
|---|---|---|
| New links a month | 100 million | Assumption |
| Reads (redirects) per write | 100 to 1 | Assumption |
| Peak to average ratio | 3 to 1 | Assumption |
| Retention to plan storage for | 5 years | Assumption |
| Stored size of one link, with index and engine overhead | 500 bytes | Assumption; long URLs average about 200 bytes |
| Copies of each row | 3 | Assumption |
| Share of daily reads worth caching | The hottest 20% | Assumption |
| Headroom the redirect tier is designed for | 10 times today's reads | Assumption |

```text
Seconds in a month:   30 × 86,400 = 2,592,000

Writes:               100,000,000 ÷ 2,592,000            ≈ 39 a second average
Writes at peak:       39 × 3                             ≈ 120 a second

Reads:                39 × 100                           ≈ 3,900 a second average
Reads at peak:        3,900 × 3                          ≈ 12,000 a second
Reads a day:          100,000,000 × 100 ÷ 30             ≈ 330 million a day
Design target:        10 × 330 million                   ≈ 3.3 billion a day, about 120,000 a second at peak

Links after 5 years:  100,000,000 × 12 × 5               = 6 billion
Storage:              6,000,000,000 × 500 bytes          = 3 TB, × 3 copies = 9 TB
Growth:               1.2 billion links a year × 500 B   ≈ 600 GB a year before copies

Cache (hot 20%):      330,000,000 × 0.2 × 500 bytes      ≈ 33 GB
Redirect bandwidth:   12,000 a second × 500 bytes        ≈ 6 MB a second at peak
```

Read these numbers before you design anything. 120 writes a second fits on one ordinary database. 9 TB over five years is large for one machine but small for a partitioned store. 33 GB of cache fits in the memory of one large server, and it is a ceiling: the 20% figure counts every repeated read of a popular link, while the cache holds that link once. The bandwidth is trivial. Two numbers shape the design. The read rate at the design target, 120,000 a second, says redirects must mostly be answered before they reach a database. The 6 billion links set the id length.

## API

*Illustrative sketch of the API; no Hoist code implements it.*

```text
POST   /api/v1/links             { url, alias?, expiresAt? }   Idempotency-Key header
                                 → 201 { code, shortUrl } | 400 bad URL | 409 alias taken
                                   | 422 destination blocked | 429 too many links
GET    /api/v1/links?cursor=…    (creator)  → 200 { links: [...], nextCursor }
GET    /api/v1/links/{code}      (creator)  → 200 { url, createdAt, status }
GET    /api/v1/links/{code}/clicks?from=…&to=…   (creator)  → 200 { days: [{ day, clicks }] }
DELETE /api/v1/links/{code}      (creator)  → 204

GET    /{code}                   (anyone)   → 302 Location: <url>
                                              | 200 warning page | 404 unknown | 410 disabled
```

Two details matter. The **idempotency key** is an id the client chooses and sends with a create, so that a retry after a timeout returns the first link instead of making a second one. And the redirect lives at the root path, so every word the service might ever want for its own pages (`api`, `login`, `help`) must be reserved before any user can claim it as an alias.

## High-level design

```text
 creator                                                   clicker
    │ POST /api/v1/links                                     │ GET /k3F9q2xZ
    ▼                                                        ▼
 API servers ── quick check ──> blocklist            CDN or edge key-value store
    │  (random code, conditional insert)                     │ hit: answer 302 here
    ▼                                                        │ miss
 link store, partitioned by hash(code) <──── lookup ──── redirect servers
    │                                                        │
    ├──> creator index (written after the link row)          └──> click log ──> stream ──> aggregator
    └──> scan queue ──> full scanner ──> verdict on link row                                   │
                                                                                     counts by link and day
```

The create path:

1. The API server checks the session, the per-account rate limit, and the URL's syntax and length.
2. It checks the destination's domain against a local copy of a blocklist. This takes under a millisecond and catches known bad domains at once.
3. It makes a random 8-character code and inserts the row only if no row with that code exists. On a clash it makes a new code and tries again.
4. It queues the creator index entry and a full scan job through an **outbox**: a table of pending messages written in the same transaction as the row, then delivered by a separate worker. [Asynchronous work](../08-system-design/05-asynchronous-work.md) teaches it.
5. It returns the short link. The scanner later records a verdict on the row.

The redirect path:

1. The browser asks the nearest CDN edge for `/k3F9q2xZ`. A **CDN** (content delivery network) is a set of caching servers spread around the world, and an **edge** is one of those servers.
2. On a hit, the edge answers with the cached 302 and logs the request. Most redirects end here.
3. On a miss, a redirect server in the nearest region looks the code up: first in its own memory, then in the regional cache tier, then in the link store.
4. It answers 302 with the destination, a warning page if the scanner marked the link suspicious, 410 if the link is disabled, or 404 if the code is unknown. The response carries cache headers that say how long the edge may keep it.
5. It writes one line to the click log and returns. No counting happens before the response.

## Data model

| Table | Key | Fields | Read by |
|---|---|---|---|
| `links` | `code`, partitioned by a hash of `code` | `long_url`, `creator_id`, `created_at`, `expires_at`, `status` (active, disabled, deleted), `kind` (generated or custom), `verdict`, `scanned_at` | Every redirect, by exact code |
| `links_by_creator` | Partition `creator_id`, sorted by `created_at` descending | `code`, a short preview of `long_url`, `status` | "My links", account deletion |
| `click_counts` | `code` and `day` | `clicks`, `people_clicks` | The creator's dashboard |
| `reserved_codes` | `code` | `reason` (route, brand, abuse) | Alias creation |

Every redirect reads one row by its exact key, and no query ever asks for a range of codes. That is why `links` is partitioned by a **hash** of the code rather than by ranges of the code itself ([Data at scale](../08-system-design/03-data-at-scale.md#partitioning) compares the two). Under range partitioning, counter ids or time-ordered ids would send every new link to the last partition. New links are also the most clicked, so that one partition would take the hottest writes and the hottest reads together. A hash spreads both evenly.

The creator index is a separate table because it answers a different question with a different key. It is written after the link row, so a new link can take a second or two to appear in "My links". That is acceptable; a redirect that fails is not. One trap: a creator who makes 10 million links through the API puts all of them in one partition of `links_by_creator`. Split that key by month (`creator_id` plus the year and month) once any creator passes a measured threshold, such as a million rows.

## Deep dive: ids when many servers write

Case 1's table compared counters, hashes and random ids for one writer. Here twenty API servers in three regions create 120 links a second at peak, and the question is which schemes still work without a shared lock on every insert. The id is written in **base62**, the alphabet of 10 digits, 26 lower-case and 26 upper-case letters, so each character carries about 5.95 bits.

```text
62^6 ≈ 5.7 × 10^10      62^7 ≈ 3.5 × 10^12      62^8 ≈ 2.2 × 10^14
62^10 ≈ 8.4 × 10^17     62^11 ≈ 5.2 × 10^19     2^63 ≈ 9.2 × 10^18
Links after 5 years: 6 × 10^9
```

**A counter with pre-allocated ranges.** A small, strongly consistent service, the **coordinator**, owns one number: the next unused id. Each API server asks it for a block, say 10,000 numbers, and then hands them out from memory with no further network calls. When a block is half used, the server fetches the next one in the background.

```text
Per server at peak:     120 a second ÷ 20 servers = 6 a second
One block lasts:        10,000 ÷ 6 ≈ 1,670 s ≈ 28 minutes
Coordinator load:       120 ÷ 10,000 ≈ one request every 83 seconds
Lost on a crash:        at most one block; 20 crashes a day × 10,000 = 200,000 a day ≈ 73 million a year
Length:                 6 × 10^9 < 62^6, so 6 characters cover five years; 7 cover about 2,900 years
```

The lost numbers do not matter against a space of trillions. The coordinator is off the hot path, so it can be slow. A coordinator outage stops creation only when every server's spare block runs out, so size blocks to last at least an hour at peak: about 22,000 numbers per server here, not 10,000. The weakness is that the ids are a sequence. Anyone can walk them, and two links made a day apart reveal how many links were created in between. You can hide the order by passing the counter through a keyed **permutation**: a reversible scramble with a secret key that maps each number to exactly one other number in the same range. Ids stay unique and stop looking sequential. That hides the order but not the density. 6 billion links in 7 characters is one valid link in every 590 codes, and a scanner does not care about order.

**Time-ordered ids.** Each server builds ids from its clock and a worker number, with no coordinator at all. A common layout is 41 bits of milliseconds, 10 bits of worker id and 12 bits of sequence within the millisecond: 63 bits. 2^63 is larger than 62^10, so the id needs 11 characters. These ids sort by creation time, which helps storage engines that prefer appending. But they leak. Anyone can read the creation time to the millisecond, the worker field reveals roughly how many servers you run, and the sequence field shows how busy one server was. They also depend on clocks. A server whose clock steps backwards must refuse to issue ids until it catches up, or it can repeat one.

**Random ids with a uniqueness check.** Each server draws a random code and inserts it with a **conditional insert**: an insert the store performs only if no row with that key exists, and which is atomic inside the one partition that owns the key. No server coordinates with any other, because the partition that will store the row is also the one that rejects a duplicate. You pay one round trip, which the insert needed anyway.

```text
8 characters at 5 years:  6 × 10^9 ÷ 2.2 × 10^14 ≈ 2.7 × 10^-5
  chance a new code clashes ≈ 1 in 36,000; at 120 writes a second, one retry every 5 minutes
  guesses per valid link found ≈ 36,000
10 characters at 5 years: 1 valid link per 1.4 × 10^8 guesses
```

**Hash truncation.** Hash the long URL, keep the first 7 or 8 characters' worth of bits, and use that as the code. It looks free of coordination, but at this volume it is not free of collisions. Among n links in a space of N codes, the expected number of pairs that share a code is about n² ÷ 2N.

```text
7 characters:  (6 × 10^9)^2 ÷ (2 × 3.5 × 10^12) ≈ 5 million collisions over 5 years
8 characters:  (6 × 10^9)^2 ÷ (2 × 2.2 × 10^14) ≈ 82,000 collisions over 5 years
```

So you still need the conditional insert and a retry with a salt. That makes hash truncation the random scheme plus extra work, along with the shared-row and "was this URL shortened?" problems Case 1 found.

| Scheme | Characters for 6 billion links | Coordination | What it leaks | Uniqueness check |
|---|---|---|---|---|
| Counter with ranges | 6 to 7 | A coordinator, off the hot path | Order and volume, unless permuted; density either way | None for generated codes |
| Time-ordered | 11 | Worker ids assigned at start-up | Creation time, volume, fleet size | None, if clocks never step back |
| Random | 8 (10 if guessing matters more) | None | Nothing | Conditional insert; the same 82,000 clashes over 5 years, each a cheap retry |
| Hash truncation | 8 | None | Whether a known URL was shortened | Still needed: about 82,000 clashes |

### Custom aliases

Custom aliases share the namespace with generated codes, and that creates a problem the table hides. Under the counter scheme, someone can claim `aB3dE9q` as an alias today, and the counter will produce that exact code next year. So either the counter scheme also needs a uniqueness check, or the two kinds must never overlap. The cleanest rule makes overlap impossible by shape. Generated codes are exactly 8 characters of base62. Aliases use only lower-case letters, digits and hyphens, must be at least 4 characters, and must either contain a hyphen or have a length other than 8. Aliases are also compared in lower case, because people retype them from posters and read them aloud, while generated codes stay case-sensitive.

Alias creation is a conditional insert into the same `links` table. Two people who ask for `spring-sale` at the same moment get one success and one 409, with no lock beyond the owning partition. Before that insert, check `reserved_codes`: routes the service uses or might use, words that would make a link look as if the service itself is speaking (`login`, `verify`, `support`), and brand names it has agreed to protect. The abuse deep dive returns to aliases.

## Deep dive: the redirect path

The redirect is where up to 120,000 reads a second land, so every choice here is about where a request stops.

### 301 or 302

Two HTTP status codes send a browser elsewhere, and caches treat them differently.

| | 301 Moved Permanently | 302 Found |
|---|---|---|
| Meaning | This address has moved for good | Go there this time |
| Browser cache by default | Cacheable even without cache headers; some browsers keep it until the user clears the cache | Not cached unless headers say so |
| Repeat clicks from one browser | Often never reach you | Reach the edge or origin each time |
| Click counts | Undercount repeat visits | Count every visit that reaches a server |
| Takedown | Cannot reach a browser that cached it | Works within the cache lifetime you set |
| Load on you | Lowest | Higher, but the CDN absorbs it |

307 and 308 are the versions of 302 and 301 that also keep the request method. Clicking a link always sends GET, so the difference does not matter here.

A 301 looks attractive because it saves load. But a public shortener must be able to stop a phishing link, and a 301 already sitting in a victim's browser cannot be recalled. Use 302 with an explicit `Cache-Control` header. Send `max-age=0` so the browser asks again every time, and `s-maxage=300` so shared caches such as the CDN may keep the answer for 5 minutes. The browser then always comes back to the edge, the edge rarely goes back to the origin, and a takedown reaches everyone within 5 minutes with no purge. This is the same "short TTL instead of purges" choice Case 1 made, for the same reason. A **TTL** (time to live) is how long a cache may keep a copy; [Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md#invalidation) explains why purging a CDN is not dependable invalidation.

### Response caching or an edge key-value store

At the design target, the CDN must answer most redirects. There are two ways to do it.

- **Cache the HTTP response.** The CDN stores each code's 302 for 5 minutes. This is simple. But every code misses once per edge every 5 minutes, and the long tail of rarely clicked links misses almost every time.
- **An edge key-value store.** Many CDNs offer a small replicated store that code running at the edge can read. Write every active link's code, URL and status into it, and a small edge function answers the redirect itself. A miss there means either a new link that has not replicated yet or a code that does not exist.

Start with response caching. Move to the edge store when the measured origin read rate, not the total read rate, becomes the cost or latency problem (see "Evolution over time"). [API gateways and the edge](../08-system-design/16-api-gateways-and-the-edge.md) covers what edge functions can and cannot do.

### Hot links

A link in a popular post can go from nothing to 50,000 clicks a second in minutes. With a 5-minute edge TTL, each edge asks the origin for that code about once every 5 minutes, so the origin barely notices; the CDN does the work. The risky moment is expiry. If many requests for the code reach one edge just after its copy expires, they can all miss together. Turn on request coalescing at the CDN, so only one request per edge goes to the origin, and let the edge serve the old copy while it refreshes. [Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md#stampedes-and-hot-keys) has the arithmetic. Inside the redirect servers, a small in-process cache of the few thousand most-clicked codes, with a TTL of a few seconds, stops one hot code from overloading one node of the regional cache.

### Negative caching

**Negative caching** means caching the fact that something does not exist. Without it, requests for unknown codes pass every cache and reach the link store. Honest users rarely ask for an unknown code, but scanners ask for little else: a scanner trying 10,000 codes a second sends 10,000 database reads a second, almost all of them misses. Cache 404 answers at the edge for 60 seconds, and rate-limit misses per client address.

There is one trap. With several regions, a link created in Europe may not have reached Asia when the creator's friend in Asia clicks it a second later. If the Asian redirect server answers 404 and the edge caches that for 60 seconds, a real link is broken for a minute. So a redirect server that misses locally asks the link's home region before it answers 404, and only a miss confirmed there is cached. For that, the home region must be readable from the code itself: give each region its own share of the values the first character can take, so a server in Europe draws codes that start only with Europe's characters. The code space and its density stay the same; only who draws from which part changes. The extra cross-region call happens only on misses, which are rare for real users.

A **Bloom filter** can turn away most scanner traffic before it reaches the store. It is a compact bit array that answers either "definitely absent" or "possibly present". At a 1% false-positive rate it needs about 9.6 bits per link, so about 7 GB for 6 billion links, which fits in each redirect server's memory. Add each new code to the filter in its home region as it is created. A far region's copy lags, so treat its "definitely absent" like any other local miss and confirm it with the home region before caching a 404.

## Deep dive: click analytics off the hot path

The obvious design runs `UPDATE links SET clicks = clicks + 1` on every redirect. At 12,000 redirects a second that is 12,000 writes a second, and a viral link sends 50,000 a second to one row. A read-heavy system has become write-heavy on its hottest key. It is the same hidden write Case 1 found with `last_opened_day`, at a far higher rate.

Instead, the redirect writes one log line and returns: the code, the time, a coarse country, the referring site's domain and a user-agent class. The line goes to a local buffer and is shipped to a stream. An aggregator reads the stream, counts clicks per code per minute, and writes totals to `click_counts` every few minutes. Writes to the counts store fall from one per click to one per active code per interval.

Two consequences of the caching choices show up here. First, redirects answered at the edge never reach the redirect servers, so the CDN's own request logs must feed the same stream. If they cannot, the counts are wrong by exactly the hit rate. Second, many clicks are not people. Chat apps and social sites fetch a link to build a preview the moment it is posted, and mail security systems open every link in a message. Tag those clicks by user agent and known address ranges, and show creators the people-like count by default.

Deduplication, late events, exact counts and reconciliation against a batch recount belong to [Case study: ad click aggregation](19-ad-click-aggregation.md), where money depends on them. Here the requirements allow a small error, so a simple pipeline is enough. [Data pipelines and analytics](../08-system-design/20-data-pipelines-and-analytics.md) covers the general shape.

## Deep dive: abuse

A public shortener hides where a link goes, which is exactly what phishing and malware senders want. Its domain earns a reputation from the good links, and the bad ones borrow it. If the service does not run an abuse programme, mail providers and browsers will eventually block its whole domain, and every good link breaks along with the bad ones.

**Scanning on create.** The quick check in the create path compares the destination's domain with a local copy of public and commercial blocklists. The full scan runs from the queue. It follows the destination's own redirects to their end, checks every hop, and may fetch the final page to look for login forms that imitate known sites. The service refuses links to other shorteners, or resolves them and checks the end, because a chain of shorteners is a common way to hide a destination from a check.

**Re-scanning.** A destination can be harmless on Monday and serve malware on Tuesday, because the attacker controls that server. So links must be checked again, but you cannot check everything:

```text
Re-scan all 6 billion links once a day:   6,000,000,000 ÷ 86,400 ≈ 69,000 scans a second
Re-scan only links clicked in the last day (assumption: 50 million distinct):
                                           50,000,000 ÷ 86,400 ≈ 580 scans a second
```

Re-scan by recent clicks, most-clicked first, and treat a sudden rise in clicks on an old link as a reason to re-scan it now. Also act whenever a blocklist update names a domain: find every link to that domain and disable them in one batch. That is a query by destination domain, so keep a small index from domain to codes.

**Takedown through the caches.** Setting `status = disabled` changes one row. The 302 with a 5-minute shared-cache TTL is what carries that change to every edge within the requirement, and because the browser was told `max-age=0`, no browser reuses the old answer. For an urgent case, also send a CDN purge, but the design must keep its promise without one.

**Custom alias squatting.** **Squatting** is claiming a name to exploit someone else's reputation. People will claim aliases that make a link look official, such as `bank-login` or `refund-desk`, and aliases that differ from a real brand by one look-alike character, such as the digit 1 in place of a lower-case l. Reserve brand terms, refuse aliases within one look-alike substitution of a reserved word, and let organisations verify that they own their names. Treat a new account that claims many aliases quickly as suspicious.

**Enumeration.** **Enumeration** means trying codes one after another and recording where each goes. It exposes links people assumed were private, such as shared documents. Random 8-character codes make it slow, the per-client miss limit makes it slower, and the API never shows who created a link. But a shortener cannot make links secret, so the product tells people not to shorten anything they would not post publicly.

## Failure modes

| Failure | What happens | Response |
|---|---|---|
| One link store partition down | Codes on that partition fail on a cache miss; creates landing there fail | Edges serve old copies while the origin fails; a failed create retries with a new random code, which almost always lands on another partition |
| Regional cache tier lost | Every miss goes to the link store at once | Coalesce misses per code, answer the long tail with 503 and a short retry hint, warm the tier from the last hour of the click log |
| Replication lag between regions | A new link is unknown in a far region | Confirm misses with the home region before answering 404; cache only confirmed misses |
| A viral link | One code at tens of thousands of requests a second | CDN coalescing, serve-old-while-refreshing, an in-process cache of the top codes |
| Analytics pipeline down | Counts stop updating | Redirects are unaffected; buffer logs on local disk for 24 hours; show creators "counts delayed" |
| Scanner service down | New links cannot be fully checked | Keep creating after the blocklist check; queue the scans; send links from new accounts to the warning page until scanned |
| A phishing campaign | Thousands of links to one bad domain from fresh accounts | Per-account and per-destination-domain rate limits; disable by domain in one batch |
| Enumeration scan | Miss rate jumps; store reads rise | Negative cache, Bloom filter, per-client miss limits, an alert on the miss ratio |
| Id coordinator down (counter scheme only) | Creation stops when spare blocks run out | Blocks sized for an hour; one more reason this design uses random ids |

## Evolution over time

Do not build the final design on day one. Each stage below begins when a measured number crosses a line, not when the system feels big.

1. **Launch.** One region, a relational database with a primary and a replica, a unique index on `code`, stateless API and redirect servers, the CDN with a 5-minute TTL, and click logs written to files and counted nightly. This handles the starting numbers: 120 writes a second, and an origin read rate the CDN keeps far below 12,000.
2. **Add a cache tier** when the origin's read rate after the CDN passes about 5,000 a second, or replica CPU stays above 60% at peak.
3. **Partition the link store** by a hash of the code when the table passes about 2 TB. At 600 GB a year that is during year four, so plan it in year three. Move the creator index to its own store at the same time.
4. **Stream the click counts** when creators need counts fresher than a day, or the nightly job passes 4 hours of run time.
5. **Go multi-region with an edge store** when the 95th-percentile redirect time from the farthest large market passes 150 ms, or traffic nears the 3.3-billion-a-day design target. Writes stay in each link's home region; reads are answered at the edge. [Multi-region and geo-distribution](../08-system-design/15-multi-region-and-geo-distribution.md) covers the replication choices.

## What an interviewer probes

| Probe | What a strong answer covers |
|---|---|
| "Do the numbers." | Writes and reads per second with a peak, storage over the retention period, cache size, and the conclusion that storage is easy and reads must stop at the edge |
| "How do twenty servers make unique ids?" | Ranges from a coordinator, or random codes with a conditional insert, with the length arithmetic for each; what time-ordered ids leak |
| "Why not hash the URL?" | Birthday collisions at this volume, the shared-row problem, and that it still needs a uniqueness check |
| "301 or 302?" | Browser caching, recall after takedown, analytics, and the `Cache-Control` headers that make 302 cheap |
| "A link goes viral." | The CDN absorbs it; coalescing at expiry; why a counter on the row would fail |
| "Someone scans every code." | Density decides guessability; negative caching; miss limits; codes are not secrets |
| "How do you stop phishing?" | Checks on create, re-scans by click volume, takedown within the TTL, alias squatting |
| "What breaks first as you grow?" | A list of stages, each with a measured trigger |

## How Hoist would do it

Hoist does not need this design, and the reason is worth stating. Sharing today has no server at all. `encodeShare` in `lib/share/encode.ts` compresses `{ mode, files, helpers? }` with raw DEFLATE, encodes it as base64url and adds the prefix `v1.`, and the result goes in the fragment of `/playground#v1.…`. Browsers never send the fragment to a server. `decodeShare` refuses anything longer than `MAX_SHARE_LENGTH`, which is 1,000,000 characters, and validates the payload with Zod. Case 1 estimated about 2,000 short links a day for Hoist and concluded that it should probably build nothing, and measure real link lengths first.

If Hoist ever did build short links, it would reuse three pieces of this design. First, random ids: `newCertificateId` in `lib/progress/certificates.ts` already makes 10 random characters of lower-case base32 (50 bits) with `randomBytes` from `node:crypto`, and a unique primary key plays the part of the conditional insert. Second, a short CDN TTL instead of purges, so a moderator's disable takes effect within minutes. Third, signed-in creation, using the existing session checks, the `isSameOrigin` check in `lib/auth/request.ts`, and the token-bucket limiter in `lib/auth/rate-limit.ts`. That limiter's own comments note that its buckets live in one process's memory, which is enough for one server.

It would never need range allocation, because one process writing to one SQLite database through `lib/db/client.ts` has no other writer to coordinate with. It would never need a separate analytics pipeline, because at Hoist's rate a "last opened" day, written at most once per link per day, is all the counting anyone needs. And its short link would not be a plain 302. A redirect would have to carry the whole `v1.…` payload in the `Location` header. About 2,000 characters for a typical program would work, but the cap allows a million, and servers and proxies commonly limit headers to a few kilobytes or a few tens of kilobytes. That is why Case 1's design serves a static page that fetches the payload and decodes it in the browser.

For the public service, we chose random 8-character codes with a conditional insert, giving up the 6 or 7 characters a coordinated counter could reach, because it removes the coordinator from the design, leaks nothing about volume or timing, and turns a failed partition into a retry instead of an outage.

## Key takeaways

- A URL shortener is a read-heavy single-key lookup; the estimate shows storage is easy, and the hard parts are ids with many writers, redirect caching, counting and abuse.
- How guessable a code is depends on how full the code space is, not on how the code was made; permuting a counter hides order but not density.
- Random codes with a conditional insert need no coordination, because the partition that stores a key is also the one that rejects its duplicate.
- Use 302 with explicit cache headers and a short shared-cache TTL: the CDN absorbs the load, and a takedown still reaches everyone without a purge.
- Never count on the hot path. Write a log line and aggregate later, and remember that edge hits and link-preview bots both distort the count.

## Try it

A marketing customer wants to create 50 million links through the API in one hour before an email campaign, and expects most of them to be clicked once within the following day. In under an hour, redo the estimate for that hour and that day, with the arithmetic shown: writes a second, what this does to the random-code clash rate and to `links_by_creator`, the redirect rate if half the links are clicked within the first 6 hours, and how many of those clicks will come from mail scanners rather than people (choose and label an assumption). Then write under 300 words on what in this design changes and what stays the same, and end with one sentence of the form "we chose X, giving up Y, because Z". Label every invented number "Assumption", and check your write-up against the [system design doc template](../templates/system-design-doc.md).

## Senior signals

- They let the estimate say where the difficulty is, and they say out loud when it shows storage is easy, so the time goes to ids, caches and abuse instead.
- They connect choices across layers: the redirect status code decides takedown speed, analytics accuracy and CDN load at once, and they explain all three before picking one.
- They give every scaling step a measured trigger and plan one stage ahead, instead of drawing the final architecture for a service that does not have the traffic yet.

---

Next: [Case study: a rate limiter as a service](02-rate-limiter-service.md)
