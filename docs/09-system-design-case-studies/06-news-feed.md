# Case study: a news feed

> **Reading time:** 24 minutes
> **Prerequisites:** [Asynchronous work: queues, workers and the outbox](../08-system-design/05-asynchronous-work.md), [Event-driven architecture and streaming](../08-system-design/08-event-driven-architecture.md), [Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md), [Case study: a leaderboard](05-leaderboard.md)
> **Summary:** A home feed over a follow graph: fan-out on write, on read and the hybrid, feed storage and pagination, where ranking plugs in, and making deletes reach every copy.

A **news feed** is the list a person sees when they open a social app: recent posts from the accounts they follow, newest or best first, loaded a page at a time as they scroll. The **follow graph** is the set of "A follows B" relationships between accounts. Each relationship is an **edge**. The feed is a read of that graph joined with the posts its edges point at.

This case argues one idea. A feed is a **read model**: a copy of data shaped for one query, kept separate from the data that accepts writes. [Event-driven architecture and streaming](../08-system-design/08-event-driven-architecture.md#cqrs-separate-read-models) teaches read models and CQRS, and this chapter does not teach them again. It applies them. Every post has to be paid for somewhere: at write time, by copying it into each follower's feed; at read time, by gathering it from each followed account when someone looks; or partly at each. You do not get to choose freely. The shape of the follower distribution, a large group of ordinary accounts and a small number with tens of millions of followers, decides most of it for you.

Try the design yourself for 20 minutes before reading on, then compare ([How to use this material](../00-how-to-use-this.md) explains why).

## Requirements and non-goals

Functional requirements:

- A person can follow and unfollow other accounts, and can block an account.
- A person can create a text post with optional media, visible to everyone or to followers only.
- The home feed shows posts from followed accounts, newest first by default, with an optional ranked order. It loads 20 posts at a time and scrolls back at least 500 posts.
- A person sees their own new post in their own feed at once.
- A deleted post, or one changed to a narrower audience, stops appearing in every feed that should no longer show it.
- Each post shows a like count.

Non-functional requirements, written as numbers:

- The first page of the feed returns within 200 ms at the 95th percentile.
- A new post reaches the feeds of 99% of followers within 30 seconds. Followers of very large accounts may see it a little later, but within a minute.
- A deleted post disappears from every feed within 5 seconds of the delete, and from all stored copies within 24 hours.
- Like counts may lag by a few seconds and may be approximate on very popular posts.
- The feed read path is available 99.95% of the time. Posting can briefly degrade to "accepted, delivering soon".

Non-goals:

- The ranking model itself. This chapter treats ranking as a stage with an interface, and [Case study: a recommendation system](20-recommendation-system.md) covers what goes inside it.
- Search, trending topics and "accounts you might like". Those read different indexes.
- Comments, direct messages and push notifications. Chat is the [next case](07-chat-system.md), and notifications are [their own platform](08-notification-service.md).
- Media storage and delivery. Posts hold media ids; a separate store and a CDN serve the bytes.

## Estimates

| Input | Value | Source |
|---|---|---|
| Registered accounts | 300 million | Assumption |
| Daily active accounts | 100 million | Assumption |
| Accounts that post on a given day | 10% of daily active, 2 posts each | Assumption |
| Accounts followed per account, on average | 200 | Assumption |
| Followers per account | Median 150, long tail to 50 million | Assumption |
| Accounts with more than 1 million followers | 2,000, averaging 3 million followers and 5 posts a day | Assumption |
| Feed reads per daily active account | 20 a day | Assumption |
| Peak to average ratio | 3 to 1 | Assumption |
| Post ids kept per feed | 500, at 8 bytes each | Assumption |
| Stored size of one post, without media | 1 KB | Assumption |

First, a property of every follow graph that keeps the other numbers consistent. Each edge is one "following" for one account and one "follower" for another, so the average number of followers equals the average number followed. Here both are 200. The median follower count, 150, is lower than the mean because a few huge accounts pull the mean up.

```text
Edges:                 300,000,000 × 200                      = 60 billion
Posts a day:           100,000,000 × 10% × 2                  = 20 million
Posts a second:        20,000,000 ÷ 86,400                    ≈ 230 average, ≈ 700 at peak

Push, median author:   230 posts a second × 150 followers     ≈ 35,000 feed inserts a second
One 50M-follower post: 50,000,000 feed inserts
                       = 50,000,000 ÷ 35,000                  ≈ 1,430 s ≈ 24 minutes of the whole
                                                                 network's median fan-out

Edges into big accounts: 2,000 × 3,000,000                    = 6 billion (10% of all edges)
Big accounts a day:      2,000 × 5 posts × 3,000,000          = 30 billion feed inserts
Everyone else a day:     20,000,000 posts × 180 followers     ≈ 3.6 billion feed inserts
                         (180 = the 54 billion remaining edges ÷ 300 million accounts)
Share from big accounts: 30 ÷ 33.6                            ≈ 89% of all push writes,
                                                                 from 10,000 of 20 million posts

Feed reads:            100,000,000 × 20                       = 2 billion a day
                       2,000,000,000 ÷ 86,400                 ≈ 23,000 a second, ≈ 70,000 at peak
Pull, every author:    23,000 reads × 200 followed accounts   ≈ 4.6 million list lookups a second,
                                                                 ≈ 14 million at peak

Feed store:            500 ids × 8 bytes                      = 4 KB per account
                       100,000,000 daily accounts × 4 KB      = 400 GB
                       180,000,000 accounts active in 30 days = 720 GB, × 3 copies ≈ 2.2 TB
Post store:            20,000,000 × 1 KB                      = 20 GB a day ≈ 7.3 TB a year
Recent-post cache:     3 days × 20 GB                         = 60 GB
```

Read the numbers before designing anything. Under pure **fan-out on write** (also called **push**: copy each post's id into every follower's feed when it is posted), an ordinary post costs about 150 small writes, and the whole network's ordinary posting costs tens of thousands of writes a second. That is large but steady. One post from the largest account costs 50 million writes, as much as 24 minutes of everything else, and the 2,000 largest accounts together would cause 89% of all push writes from one two-thousandth of the posts.

Under pure **fan-out on read** (also called **pull**: build each feed when it is opened, by fetching recent posts from every followed account), posting is free, but every one of 70,000 feed reads a second at peak touches 200 lists, most of which belong to small accounts and will not be in any cache.

Neither extreme works at this size. The 2.2 TB feed store and the 60 GB post cache, on the other hand, are ordinary. Storage is not the hard part. Where you pay for each post is.

## API

*Illustrative sketch of the API; no Hoist code implements it.*

```text
POST   /v1/posts                 { text, mediaIds?, audience: "public" | "followers" }
                                 Idempotency-Key header
                                 → 201 { postId, createdAt } | 400 | 429
DELETE /v1/posts/{postId}        (author)  → 204
PATCH  /v1/posts/{postId}        (author)  { audience } → 200

GET    /v1/feed?cursor=…&limit=20&order=latest|ranked
                                 → 200 { posts: [...], nextCursor, newerCursor }
GET    /v1/feed/new?since=…      → 200 { count }   (for a "new posts" banner)

PUT    /v1/follows/{accountId}   → 204   (idempotent: following twice is one follow)
DELETE /v1/follows/{accountId}   → 204
PUT    /v1/blocks/{accountId}    → 204

PUT    /v1/posts/{postId}/like   → 204   (idempotent per account)
DELETE /v1/posts/{postId}/like   → 204
```

Three choices are worth naming. Follow and like use `PUT` on the target, so a retried request is harmless and needs no idempotency key; post creation is not naturally idempotent, so it takes one ([Service boundaries and contracts](../08-system-design/07-service-boundaries-and-contracts.md#idempotency-keys-for-non-idempotent-operations) explains the pattern). The feed takes an opaque **cursor**, a token that marks where the last page ended, never an offset. And the feed response returns two cursors: one to scroll back, and one to ask later for posts newer than the top of the page.

## High-level design

```text
 author                                                          reader
   │ POST /v1/posts                                                │ GET /v1/feed
   ▼                                                               ▼
 post service ── write ──> post store (by post id)            feed service
   │   (same transaction)                                          │ 1. read feed list ──> feed store
   └──> outbox ──> queue ──> fan-out workers                       │ 2. merge big-account lists
                                │  read followers ──> graph store  │    (copy held in memory)
                                │  skip inactive, skip big authors │ 3. rank (optional stage)
                                └──> append id ──> feed store      │ 4. hydrate ids ──> post cache ──> post store
                                                                   │ 5. filter: deleted, private, blocked
                                     big-account recent lists <────┘ 6. return 20 + cursors
```

The write path:

1. The post service validates the post, gives it a time-ordered 64-bit id, and writes the post row and an outbox row in one transaction. The **outbox** is a table of pending messages written in the same transaction as the data, then delivered by a separate relay ([Asynchronous work](../08-system-design/05-asynchronous-work.md#the-dual-write-problem-and-the-outbox-pattern)).
2. It appends the id to the author's own feed and to the author's recent-posts list, so the author sees the post at once.
3. It returns 201. Delivery to followers happens after the response.
4. A fan-out worker takes the message, reads the author's follower list from the **graph store** (the service that holds follow edges) in pages of a few thousand, and appends the post id to each active follower's feed list. If the author has more than 1 million followers, it does nothing: those posts are pulled at read time.

The read path:

1. The feed service reads the reader's list of post ids from the **feed store**, the store of per-account feed lists.
2. It merges in recent ids from the big accounts the reader follows.
3. If the reader asked for a ranked feed, it passes the candidates to the ranking stage.
4. It **hydrates** the page: it turns 20 ids into 20 full posts with one **multi-get**, a single request for many keys, against the post cache.
5. It drops any post that is deleted, no longer visible to this reader, or by a blocked account, and returns the page with its cursors.

## Data model

| Store | Key | Value | Read by |
|---|---|---|---|
| `posts` | `post_id` (time-ordered 64-bit) | `author_id`, `created_at`, `text`, `media_ids`, `audience`, `status` (visible, deleted, hidden by moderation) | Hydration, by exact id |
| `followers` | Partition `followee_id`, sorted by `follower_id` | `created_at` | Fan-out workers, paging through one author's followers |
| `following` | Partition `follower_id` | `followee_id`, `is_big` | Pull for big accounts; rebuilding a feed |
| `feeds` | `account_id` | Capped list of up to 500 `post_id`s, newest first | Every feed read |
| `author_recent` | `author_id` | The author's last 100 `post_id`s | Pull for big accounts; rebuilding a feed |
| `blocks` | `account_id` | Set of blocked account ids | Read-time filtering, fan-out |
| `likes` | `post_id`, `account_id` | `created_at` | "Did I like this?", uniqueness |
| `like_counts` | `post_id`, `shard` | Partial count | Hydration, summed |
| `last_active` | `account_id` | Day last seen | Fan-out workers: whether to push |

The follow graph is stored twice, once keyed by the account being followed and once by the follower, because the two questions ("who must receive this post?" and "whom does this reader follow?") are each asked very often and each needs its own key. Writing two rows per follow is the price of answering both with one lookup. If the second write fails, a repair job compares the two copies; the `followers` copy is the one fan-out trusts.

The post id is **time-ordered**: its high bits are a timestamp, so sorting by id sorts by creation time, and a feed list needs no separate time field. [Case study: a URL shortener](01-url-shortener.md#deep-dive-ids-when-many-servers-write) compares ways to make unique ids on many servers and what a time-ordered id reveals. Here, revealing roughly when a post was made is acceptable, because the post shows its time anyway.

## Deep dive: fan-out on write, on read, and the hybrid

| | Fan-out on write (push) | Fan-out on read (pull) | Hybrid |
|---|---|---|---|
| Cost of one post | One insert per follower | Nothing extra | One insert per active follower, for authors under 1 million followers |
| Cost of one feed read | One list read | One list read per followed account (200), then a merge | One list read, plus a merge of about 20 small lists held in memory |
| Worst case | One 50-million-follower post: 50 million writes, about 8 minutes at 100,000 writes a second | A reader who follows 5,000 accounts: 5,000 lookups for one page | A reader who follows hundreds of big accounts: a larger in-memory merge |
| Freshness | Seconds behind, more during a backlog | Exact at read time | Seconds behind for most, exact for big accounts |
| Wasted work | Writes to feeds nobody opens today | None | Writes to feeds nobody opens, limited by skipping inactive followers |
| Storage | 500 ids per active account | None beyond posts | 500 ids per active account, plus 100 ids per big account |

Pure push fails on the tail. The 50-million-follower post is slow as well as expensive. At an assumed 100,000 feed writes a second across the worker fleet, it takes 500 seconds to reach the last follower, so the "within a minute" requirement is broken by one post, and every ordinary post queued behind it waits too. It is also wasteful: with 100 million of 300 million accounts active on a given day, about two thirds of those 50 million writes go to feeds nobody will open today.

Pure pull fails on the middle. Every read does 200 lookups, and the lists it reads belong mostly to small accounts. Small accounts are many and each one is read rarely, so a cache cannot keep most of their lists, and the 14 million lookups a second at peak fall through to storage.

The hybrid uses each method where it is cheap. Push for the roughly 300 million ordinary accounts, whose fan-out is small and steady. Pull for the 2,000 accounts above the threshold, whose recent lists are few and read constantly. The second half is the surprising part:

```text
Big-account recent lists:   2,000 accounts × 100 ids × 8 bytes   = 1.6 MB
Pull work per read:         about 20 big accounts followed (6 billion edges ÷ 300 million)
At peak:                    70,000 reads × 20                     = 1.4 million lookups a second,
                                                                    all in local memory
Push writes avoided:        30 billion a day, 89% of the total
Push writes kept:           3.6 billion a day ≈ 42,000 a second, ≈ 125,000 at peak
```

1.6 MB fits in the memory of every feed server. Each server subscribes to a stream of big-account posts and keeps its own copy, so the pull half of the hybrid is a memory read, not a network call. The same lookups against 300 million rarely read lists would be the whole problem.

A careful reader may notice something. Count operations instead of costs, and push looks cheaper even for big accounts: an author with F followers who posts 5 times a day costs 5F inserts under push, while pull costs one lookup per follower read, and with a third of followers active and 20 reads each that is about 6.7F lookups. The operations are not the same kind, though. A push insert is a durable write to a different partition for every follower, and it arrives in a burst. A pull lookup on a big account reads one small, shared list that is already in memory. Compare the cost of each kind of operation, not only the count.

Choosing the threshold is a tuning decision, not a law. Lower it and you push less, but readers merge more lists. Raise it and you push more, but merges shrink. Start at a value where the pulled lists fit comfortably in each feed server's memory, and measure two numbers: the fan-out queue's oldest-message age, and the time spent merging per read. An account that crosses the threshold changes mode. Its old posts, already pushed, stay in feeds and age out; its new ones are pulled. A background job sets `following.is_big` on its followers' rows, so readers know to merge it.

## Deep dive: feed storage and pagination

A feed list is a capped, ordered list of post ids per account. Capping at 500 means the oldest id drops off as a new one arrives, so an account's feed never grows without bound and a fan-out write is always "add one, trim one". Storing ids, not posts, keeps each entry at 8 bytes and keeps exactly one copy of each post's text.

The list lives in an in-memory store with replicas, partitioned by account id. If it is lost, it can be rebuilt from `following` and `author_recent`, so it is a cache of a read model, not a source of truth. It needs replicas for availability, not the stronger durability the post store needs.

**Cursors, not offsets.** New posts arrive at the head of the list while the reader scrolls down it. With an offset, a page boundary shifts each time a post arrives, so the reader sees a post twice or skips one. A cursor that carries the id of the last post shown says "continue after this one", and arrivals at the head shift nothing. [Service boundaries and contracts](../08-system-design/07-service-boundaries-and-contracts.md#pagination-at-scale) explains offset against keyset pagination and stable ordering; here the time-ordered post id is the stable key, because it is unique. Two feed-specific details matter:

- The cursor must cover the merged feed, not just the pushed list. Encode the last id shown, and let the server take "ids older than this" from both the pushed list and the big-account lists. Because both are ordered by the same time-ordered id, one value works for both.
- A ranked feed has no natural order between requests: scores change while the reader scrolls. Store the ranked list of candidate ids for the session, say 30 minutes, under a session key, and make the cursor point into that stored list. Otherwise page two is ranked again from scratch and can repeat items from page one.

**The "new posts" banner.** `newerCursor` lets the client ask "how many posts are newer than the top of my page?" every minute or so, cheaply, from the list alone. When the count is above zero, the client shows a banner instead of moving the page while the reader is reading it. A live connection could push the count instead ([Real-time systems](../08-system-design/17-real-time-systems.md) covers the costs), but a feed rarely needs one.

**Hydration.** A page of 20 ids becomes 20 posts in one multi-get to the post cache. At peak that is 70,000 × 20 = 1.4 million post lookups a second. The cache holds 3 days of posts (60 GB), and because feeds are mostly recent, most lookups hit. A miss falls through to the post store, and the cache fills on the way back. Two traps. A viral post makes one cache key very hot, so keep a short-lived copy in each feed server's own memory as well ([Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md#stampedes-and-hot-keys) covers hot keys and stampedes). And the author's name and avatar need hydrating too, which is a second multi-get, not one call per post.

**Inactive accounts.** Pushing to an account that has not opened the app in months gains nothing. Fan-out workers check `last_active` and skip accounts not seen in 30 days, and the feed store drops their lists. Assume 60% of accounts are active in a 30-day window; skipping the rest cuts push writes from about 42,000 a second on average to about 25,000. When an inactive account returns, the feed service sees an empty list and rebuilds it by pull, once: read `following`, take recent ids from each followed account's `author_recent`, merge, and write the list back. That costs about 200 lookups, the same as one pure-pull read. The returning reader waits a little longer for the first page; show it as soon as the first 20 are ready and finish the rest in the background.

## Deep dive: ranking as a stage

A ranked feed is the same pipeline with one more stage. Keep its boundary narrow, so the ranking team can change what is inside without touching storage or fan-out.

*Illustrative sketch, not code from the repository:* the interface between the feed service and ranking.

```ts
interface Candidate {
  postId: string;
  authorId: string;
  createdAt: number;
  source: "pushed" | "pulled";
}

interface Ranker {
  /** Returns the candidates in display order, possibly fewer of them. Must answer within budgetMs. */
  rank(readerId: string, candidates: Candidate[], budgetMs: number): Promise<Candidate[]>;
}
```

The stages, in order:

1. **Candidate generation.** Take the newest few hundred ids from the materialised feed and the big-account lists. This is the hybrid fan-out from the first deep dive, unchanged. Ranking cannot show a post that never became a candidate, so fan-out sets the limit of what ranking can do.
2. **Scoring.** The ranker scores each candidate for this reader. What goes into a score is the subject of [Case study: a recommendation system](20-recommendation-system.md).
3. **Policy.** Rules applied after scoring: no more than two posts in a row from one author, the reader's own new post near the top, a minimum share of fresh posts.

Three engineering rules keep ranking from hurting the feed:

- **Give it a budget and a fallback.** Out of the 200 ms read budget, give ranking a fixed slice, say 50 ms. If it does not answer in time, return the newest-first order. A slow ranker should cost relevance, never availability.
- **Filter before ranking, not only after.** Remove blocked authors and deleted posts from the candidates first, so the ranker never spends effort on, or logs, something the reader must not see. Filter again after hydration, because state can change in between.
- **Record what was shown.** Log the candidate set and the order returned for a sample of reads. Without that you cannot measure whether a new ranker helped, and the recommendation chapter explains why the feedback loop needs it.

## Deep dive: deletes, privacy and counters

A post id may sit in millions of feed lists. Deleting the post must make it vanish from all of them within seconds, and no system can rewrite millions of lists in seconds. The design meets the requirement in two layers.

**Filter at read time.** The post store is the source of truth. A delete sets `status = deleted` there and removes the post from the post cache. Since every feed read hydrates ids through the post cache and store, a deleted post comes back as deleted or missing, and the feed service drops it. The visible effect is immediate, limited only by how fast the cache entry is removed. [Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md#invalidation) explains the invalidation choices; here, each feed server's in-memory copy of hot posts also needs a short time-to-live (TTL), a few seconds, so a missed removal message still expires quickly.

**Clean up asynchronously.** A background job then removes the id from stored feed lists, using the same follower pages the fan-out used. It is not urgent: the read-time filter already hides the post. Many systems skip this step for ordinary deletes and let the 500-entry cap age the id out. Run it for deletes that carry a legal or safety duty, and record when it finished, because "deleted from every stored copy within 24 hours" is something you may have to prove. Account deletion is the same job at a larger scale: every post the account made, every edge, every like. [Privacy, compliance and the data lifecycle by design](../08-system-design/26-privacy-compliance-and-data-lifecycle.md) covers proving it.

Filtering costs page size. If 3 of 20 ids on a page are filtered out, the page shows 17. Over-fetch: ask for 30 ids, hydrate, filter, and return the first 20, carrying the cursor from the last id actually returned.

**Audience changes.** Making a post followers-only is a narrower version of a delete: the post still exists, but some feed lists hold an id their owner may no longer see. Hydration checks the post's `audience` against the reader on every read, using a single question ("does this reader follow the author?") answered from the `following` list already loaded for the merge.

**Blocks.** When A blocks B, three things must happen: B's posts leave A's feed, A's posts leave B's feed, and neither appears to the other again. Remove the follow edges both ways at once, filter both directions at read time using each reader's block set, and have fan-out workers skip any follower who blocks the author. Then a background job cleans both feed lists. Filtering by author before hydration needs the author id next to each post id in the feed list, at 16 bytes instead of 8. That doubles the feed store to about 4.3 TB with copies, and in return lets the feed service drop a blocked author's posts before hydration and before ranking. Whether that is worth the memory depends on how often people block, so measure before choosing.

**Like counts.** The `likes` table holds one row per account and post. It is exact, it answers "did I like this?", and it stops anyone liking twice. Counting those rows on every read would be far too slow for a popular post, so keep a separate count. A single counter row for a post with 100,000 likes in its first hour is a **hot key**, one key that receives far more traffic than the rest. Split the count across, say, 16 shards: each like adds one to a randomly chosen shard, and a read sums the 16 shards, then caches the total for a few seconds. The displayed number is then approximate and slightly behind, which the requirements allow. A repair job can recount from `likes` for any post whose shards look wrong. [Case study: a leaderboard](05-leaderboard.md) faces the same choice between exact and approximate numbers for rank, and exact counts with money attached are a different problem, handled in [Case study: ad click aggregation](19-ad-click-aggregation.md).

## Failure modes

| Failure | What happens | Response |
|---|---|---|
| Fan-out backlog | New posts reach followers late | Alert on oldest-message age; add workers; consider moving more authors to pull |
| Fan-out worker crashes partway through an author's followers | Some followers got the post, some did not | Resume from the last follower page committed; the feed append is idempotent (adding an id already present does nothing) |
| Feed store partition lost | Those accounts' feeds are empty | Rebuild by pull on next read, at the cost of a slower first page; rate-limit rebuilds so a large loss does not overload the post store |
| Post cache lost | Every hydration goes to the post store at once | Coalesce misses per key, serve partial pages, and warm the cache from the last hour of posts |
| Graph store slow | Fan-out stalls; rebuilds stall | Fan-out queues build up but nothing is lost; reads of existing feeds keep working |
| Ranker slow or down | Ranked feeds miss the budget | Fall back to newest first after the budget; never fail the read |
| Delete message lost | A deleted post stays in some in-memory caches | Short TTLs on per-server copies; the post store remains correct; the cleanup job retries |
| A big account crosses the threshold | Readers do not yet merge its list | Keep pushing until the `is_big` job finishes for all its followers, then switch; for a while both happen, and the merge removes duplicates |
| A post goes viral | One post id is hot in the cache; one counter is hot | In-process copies of hot posts; sharded like counters |

## Evolution over time

Do not build the hybrid on day one. Each step starts when a measured number crosses a line.

1. **Launch: pull from one database.** Posts in a relational table with an index on `(author_id, post_id)`. A feed read is one query over the reader's followed accounts, newest first, limited to 20. With 100,000 accounts, a third of them active each day, that is about 8 feed queries a second, about 23 at peak, each about 200 index seeks: a load one database handles easily.
2. **Cache the pulled feed** for each reader for a minute when database CPU at peak passes about 60%. Most readers reload often, so a short cache absorbs most reads.
3. **Move to push** when the pull query's 95th percentile passes the read budget, which happens as follow counts and traffic grow. Add the outbox, the queue, the fan-out workers and the feed store.
4. **Add the hybrid** when the first accounts reach a size where one post visibly delays the fan-out queue. Watch the queue's oldest-message age after big posts; that number tells you.
5. **Add ranking** as a separate stage once there is enough interaction data to beat newest first in a controlled experiment ([Experimentation and feature platforms](../08-system-design/21-experimentation-and-feature-platforms.md) covers running one).
6. **Go multi-region** when read latency from distant markets breaks the budget. Feeds are per account, so each account's feed list can live in its home region; posts are copied to every region for hydration ([Multi-region and geo-distribution](../08-system-design/15-multi-region-and-geo-distribution.md)).

## What an interviewer probes

| Probe | What a strong answer covers |
|---|---|
| "Push or pull?" | Both, and why: the cost per post under each, the celebrity arithmetic, and that the follower distribution decides |
| "Where is the threshold?" | A tuning value chosen by measuring queue age and merge time, with a plan for accounts that cross it |
| "How big is the feed store?" | Ids not posts, the cap, active accounts only, the multiplication shown, and that it is rebuildable |
| "How does paging work while new posts arrive?" | A cursor on a time-ordered id, merging across pushed and pulled lists, a stored ranking for ranked feeds |
| "A post is deleted. What happens to the copies?" | Read-time filtering for the visible effect, asynchronous cleanup for stored copies, cache TTLs |
| "How do you count likes on a viral post?" | Exact rows for uniqueness, sharded counters for display, why approximate is acceptable |
| "Someone inactive for a year comes back." | No pushes while away; rebuild by pull on return; show the first page early |
| "What if ranking is slow?" | A fixed slice of the latency budget and a newest-first fallback |

## How Hoist would do it

Hoist has no feed of this kind. Section 3 of `SPEC.md` lists "Social features, forums and comments" as out of scope, so there is no follow graph and no account whose writes reach another account's screen.

The nearest structure is the dashboard, and the way it is built is the lesson. `dashboardModel` in `lib/progress/dashboard.ts` is a pure function that takes a learner's progress and the content index and returns everything the dashboard shows: XP and level, the streak, today's goal, track progress, the 12-week activity grid and the "Continue" target. `components/dashboard/DashboardView.tsx` calls it in the browser, on data read from the device's store (`lib/progress/local.ts`, which keeps progress in IndexedDB through idb-keyval). The comment at the top of `dashboard.ts` notes that guests and signed-in learners are treated the same, because both read that store. So the dashboard is a per-reader view, computed on read, on the reader's own device. It needs no fan-out because nobody else writes into it. The only author of a learner's progress is that learner.

Now imagine a "what's new in the curriculum" feed: a list of newly added lessons, projects and challenges. It looks like a feed, but it needs no fan-out either, for the opposite reason. Every learner would see the same list. Hoist already builds content views like that once, at build time: `scripts/build-content-index.ts` runs before `dev` and `build` (the `predev` and `prebuild` scripts in `package.json`) and writes `lib/content/registry.generated.ts`, and `app/dashboard/page.tsx` notes that the curriculum outline is baked in at build time. A "what's new" list would be one more build-time read model of the same kind, written once and served as a static file to everyone.

Put the two side by side and you have the rule this chapter rests on: **fan-out exists only when each reader's feed differs and is made from other people's writes.** Same content for everyone: build it once. Different content, but only from your own writes: compute it on read, where the data already is. Different content made from many other people's writes: now you are choosing where to pay for each post.

| Feed | Differs per reader? | Made from others' writes? | Where it is paid for |
|---|---|---|---|
| "What's new in the curriculum" | No | Authors' content, same for all | Once, at build time |
| Hoist dashboard | Yes | No, only the learner's own | On read, in the browser |
| Social home feed | Yes | Yes | At write time, read time, or both |

If Hoist ever dropped that non-goal, say to let learners follow classmates' finished projects, it would start at step 1 of the evolution and stay there. With the 100,000 daily learners assumed in [Approaching a system design](../08-system-design/01-approaching-a-design.md), and assuming five feed reads each and 20 followed classmates:

```text
Feed reads:      100,000 × 5 ÷ 86,400        ≈ 6 a second, ≈ 18 at peak
Index seeks:     18 × 20 followed classmates  = 360 a second
```

That is a few hundred indexed reads a second against the SQLite file behind `lib/db/client.ts`, a small load. Pull has no fan-out queue, no feed store and no deletes to chase through copies.

For the large service, we chose the hybrid, push for authors under 1 million followers and pull for those above, giving up one simple code path and a single freshness guarantee for both halves, because it removes 89% of fan-out writes while keeping the pulled part small enough to sit in every feed server's memory. For Hoist, we would choose fan-out on read from one indexed table, giving up a fast path for readers who follow many people, because at a few hundred lookups a second the simplest design has nothing to fix.

## Key takeaways

- A feed is a read model: decide where each post is paid for, at write time, at read time or both, and let the follower distribution decide where each method is cheap.
- Do the celebrity arithmetic: one post to 50 million followers can cost as much as 24 minutes of the whole network's ordinary fan-out, which is why large accounts are pulled.
- Store post ids, not posts, in capped per-account lists; skip inactive accounts; treat the feed store as rebuildable, because it is a copy.
- Page with a cursor on a time-ordered id that covers both the pushed and the pulled lists, and store the ranked order for a session so paging a ranked feed is stable.
- Make deletes visible by filtering at read time against the source of truth, and clean the stored copies later; never promise to rewrite millions of lists in seconds.

## Try it

Change the follower distribution and redo the design in under an hour. Suppose the product adds "communities" and the long tail flattens: no account has more than 100,000 followers, but the average account now follows 1,000. Redo the estimate with the arithmetic shown: edges, push inserts a second at peak, pull lookups a second at peak, and the feed store size if the cap rises to 1,000 ids. Then write under 300 words on whether the hybrid still makes sense, what the threshold should be, and which deep dive changes the most. End with one sentence of the form "we chose X, giving up Y, because Z". Label every invented number "Assumption", and check your write-up against the [system design doc template](../templates/system-design-doc.md).

## Senior signals

- They name where each post is paid for, at write time, read time or both, before drawing any boxes, and they let the follower distribution, not habit, decide.
- They compare costs by kind, not only by count: a durable write to a distant partition is not the same as a lookup in a small list already in memory.
- They design deletes, blocks and audience changes together with fan-out, because every copy made for speed is a copy that a later delete must reach.

---

Next: [Case study: a chat system](07-chat-system.md)
