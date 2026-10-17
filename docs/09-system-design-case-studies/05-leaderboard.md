# Case study: a leaderboard

> **Reading time:** 26 minutes
> **Prerequisites:** [Data at scale](../08-system-design/03-data-at-scale.md), [Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md), [Consistency and coordination](../08-system-design/06-consistency-and-coordination.md), [Case study: a distributed cache](04-distributed-cache.md)
> **Summary:** Global, friends and weekly leaderboards for tens of millions of players: sorted sets, exact versus approximate rank, sharding by score, period resets, and scores you can trust.

A **leaderboard** is a list of players ordered by score. On a small game it really is one query: `SELECT name, score FROM scores ORDER BY score DESC LIMIT 10`, with an index on `score`. That query stays fast at any size, because reading the first ten entries of a sorted index costs about the same whether the table has a thousand rows or a billion.

The design changes when a different question arrives: "what is my rank?" For the player in 25-millionth place, a plain index has to count the 25 million entries above them, and you need that answer thousands of times a second. Most of this case follows from one decision: **which questions need an exact answer, and for whom.**

The numbers in this case are **assumptions** unless they cite a file. Try the design yourself for 20 minutes before reading on, then compare ([How to use this material](../00-how-to-use-this.md) explains why).

## Requirements and non-goals

The product is a mobile game with a public competitive mode. Each finished match produces a score.

- **Boards.** One global all-time board (best single-match score), one weekly board and one daily board (total points earned in the period), and a friends board for each player.
- **Top N.** Anyone can see the top 100 of any board. It may be a second or two out of date.
- **My rank and neighbours.** A player can see their own position and the five players just above and below them.
- **Friends board.** A player sees all their friends ordered by score, with exact positions.
- **Freshness.** A player's own new score shows on their screen at once. It shows on boards other people read within 2 seconds at the 95th percentile.
- **Resets.** Daily and weekly boards start empty at a fixed instant, and the final standings of the last period stay viewable for 30 days.
- **Trust.** A score on a public board must come from a match the game's servers saw. Prizes are paid for the weekly top 10.

Non-goals: the matchmaking and game servers themselves, detailed anti-cheat (this case only needs to know where trust comes from and what to do with a suspicious score), chat, and the friend graph, which another service owns and this service only reads.

## Estimates

| Input | Value | Source |
|---|---|---|
| Registered players | 50,000,000 | Assumption |
| Daily players | 5,000,000 | Assumption |
| Weekly players | 15,000,000 | Assumption |
| Score updates at peak | 2,000 a second | Assumption |
| Board reads at peak | 20,000 a second: 50% top 100, 40% my rank, 10% friends | Assumption |
| Friends per player | 200 at most, 50 on average | Assumption |
| Memory per sorted-set entry | About 100 bytes, all overheads included | Assumption; measure it with your store |
| Cost of one step through an in-memory structure | About 100 ns, one likely cache miss | Assumption |
| Rate a database counts index entries | About 10,000,000 a second per core | Assumption |

```text
Updates, written to every board:  2,000 a second × 3 boards (all-time, weekly, daily) = 6,000 writes a second

Memory, every player in a sorted set:
  all-time:  50,000,000 × 100 B                  = 5.0 GB
  weekly:    15,000,000 × 100 B × 2 periods      = 3.0 GB   (this week and last week)
  daily:      5,000,000 × 100 B × 2 periods      = 1.0 GB
  total                                          ≈ 9 GB, plus a replica of the same size

Rank of the median player with a plain index:
  entries to count:      25,000,000
  time:                  25,000,000 ÷ 10,000,000 a second = 2.5 s of one core
  8,000 rank reads a second, players spread evenly down the board (average 1.25 s each):
                         8,000 × 1.25 s ≈ 10,000 cores busy

Rank in a skip list with span counts (explained below):
  steps:                 about log2(50,000,000) ≈ 26 (a real skip list takes a small multiple
                         of this, about 2× on average; the conclusion holds even at 4×)
  time:                  26 × 100 ns ≈ 2.6 µs
  at 8,000 a second:     8,000 × 2.6 µs ≈ 21 ms of CPU each second, about 2% of one core

One update in the skip list:  remove the old node and insert the new one ≈ 2 × 26 steps ≈ 5 µs
  at 6,000 a second:          6,000 × 5 µs = 30 ms each second, about 3% of one core
```

Three results come out of this. Counting rank with a plain index is not slow, it is impossible: no budget pays for ten thousand cores to answer one question. A structure that knows rank directly makes the same question almost free. And the whole problem fits in one machine's memory at a few percent of one core, so at this size sharding is a choice for availability or growth, not a necessity.

## API

*Illustrative sketch of the API.*

```text
Internal, called only by game servers:
POST /internal/scores   { eventId, playerId, matchId, score, finishedAt }   → 202 | 409 duplicate

Public, called by game clients:
GET /v1/boards/{boardId}/top?limit=100   → 200 { asOf, entries: [{ rank, playerId, name, score }] }
GET /v1/boards/{boardId}/me?around=5     → 200 { score, rank?, percentile, above: [...], below: [...] }
GET /v1/boards/{boardId}/friends         → 200 { asOf, entries: [{ position, playerId, name, score }] }

boardId:  all-time | weekly-2026-W42 | daily-2026-10-16
```

Two choices are already visible. There is no public "submit score" route: a game server that ran the match reports the score, and the `eventId` makes a resent call harmless. And `me` has an optional `rank` but a required `percentile`, because not every player gets an exact rank, as the second deep dive argues.

## High-level design

```text
game client ── match ──> game server (decides the score)
                              │ POST /internal/scores
                              v
                        score API: idempotency on eventId, plausibility limits
                              │  one transaction:
                              │    INSERT score_events; UPSERT scores (all-time, weekly, daily); INSERT outbox
                              v
                        scores database (durable, the source of truth)
                              │ outbox relay
                              v
                        board updater ──> board store: one sorted set per board (top 100,000 only)
                                               + one score histogram per board (every player)
                                               primary with one replica

game client ── GET top / me / friends ──> read API servers (many)
                                             ├─ top 100: cached in process for 1 s
                                             ├─ histograms: copied into memory every 2 s
                                             ├─ exact rank and neighbours: board store
                                             └─ friends: friend service + scores multi-get
```

1. A game server finishes a match and posts the score with a unique `eventId`.
2. The score API writes the event, updates the player's row on each board, and adds an outbox row, all in one transaction. The **outbox** is a table of messages written in the same transaction as the change they describe, so the change and the message cannot disagree ([Asynchronous work](../08-system-design/05-asynchronous-work.md) covers it).
3. The board updater reads the outbox and applies each change to the board store's sorted sets and histograms.
4. Read servers answer the top 100 from a one-second cache and most rank questions from a local histogram copy, and go to the board store only for exact ranks near the top.
5. The game client shows the player's new score from its own match result, so the player never waits for the board.

## Data model

| Store | Record | Key | Notes |
|---|---|---|---|
| Database | `score_events` | `event_id` | Append-only audit: player, match, raw score, received time, status (accepted, held, rejected). Kept 30 days, then archived |
| Database | `scores` | (`board_id`, `player_id`) | Current score on each board and `achieved_at`; index on (`board_id`, `score` descending, `achieved_at`) |
| Database | `boards` | `board_id` | Kind, period start and end, state: open, grace or final |
| Database | `board_results` | (`board_id`, `rank`) | The frozen top 1,000 of a finished period |
| Board store | Sorted set `lb:{board_id}` | Player id | The top 100,000 players of the board, ordered by score |
| Board store | Histogram `hist:{board_id}` | Bucket number | Count of players in each score bucket, for every player on the board |
| Friend service | Friend list | Player id | Owned elsewhere; read only |

The database is the **source of truth**: if the board store and the database disagree, the database is right and the board store is rebuilt from it. The board store is a **derived copy**, built for one access pattern and allowed to be lost. That is how a cache relates to its database in [Case study: a distributed cache](04-distributed-cache.md), with one difference: a cache can fill itself one key at a time on a miss, and a board cannot. A rank needs every higher score present, so a partly filled board gives wrong answers, not slow ones.

```text
scores row:      board_id 16 B + player_id 16 B + score 8 B + achieved_at 8 B + overhead ≈ 70 B
all-time rows:   50,000,000 × 70 B ≈ 3.5 GB, about 7 GB with the score index
score_events:    say 60,000,000 a day × 100 B ≈ 6 GB a day → 180 GB for 30 days
```

The database is large but ordinary: a peak of 2,000 transactions a second, each touching four or five rows, is well within what one relational primary handles.

## Deep dive: the serving data structure

### What a sorted set is

A **sorted set** is a collection of unique members, each with a numeric score, kept in score order. Several in-memory data stores offer one as a built-in type. A common implementation combines two structures:

- A **hash table** from member to score, so "what is player 42's score?" and "remove player 42" start in constant time.
- A **skip list**: a linked list in score order with extra levels of "express" links above it. Each node is promoted to the next level up with a fixed probability, such as one in four. A search starts on the top level, moves right while the next node still comes before the target, then drops a level. The expected number of steps grows with the logarithm of the size.

The detail that makes rank cheap is a **span**: each link also stores how many bottom-level nodes it jumps over. Add up the spans of the links you follow on the way to a node, and you have that node's position. Rank becomes a by-product of the search, about 26 steps for 50 million members, instead of a count of everything above.

A B-tree can do the same if every internal page stores how many entries lie beneath each child. A search tree that stores these subtree counts is called an **order-statistic tree**; the B-tree form is sometimes called a counted B-tree. Most relational databases do not keep those counts in their indexes, which is why `COUNT(*) WHERE score > ?` scans. [Data at scale](../08-system-design/03-data-at-scale.md) covers how B-tree indexes work. The only new fact you need here is that "how many entries come before this one?" is a question a plain index answers by walking, not by looking.

| Question | Plain database index | Sorted set with spans | Score histogram |
|---|---|---|---|
| Top 100 | Read 100 entries: fast | About 26 steps, then 100: fast | Cannot answer |
| Rank of player 1,000 | Count 1,000 entries: fast | About 26 steps | Approximate |
| Rank of player 25,000,000 | Count 25,000,000 entries: about 2.5 s | About 26 steps | Approximate, from at most 1,000 counters |
| Five players above and below | Range scan from my score: fast | About 26 steps, then 10 | Cannot answer |
| One score update | Index update on disk | Two searches in memory | Two counter changes |

The database index is good at everything except counting, so it stays useful for neighbours and rebuilds. The sorted set counts well but costs memory per member. The histogram costs almost nothing and answers only "roughly where am I?"

### Rebuilding after loss

Assume the board store will lose its data one day: a failed primary whose replica was behind, an operator mistake, a corrupt snapshot. The recovery is a rebuild from the `scores` table, and its cost shapes the design.

```text
Full rebuild of every player on the all-time board:
  read rows:      50,000,000 × 70 B = 3.5 GB; at 200 MB/s (assumption) ≈ 18 s
  insert members: 50,000,000 ÷ 500,000 a second (assumption, pipelined) = 100 s
  about 2 minutes for one board, more for all of them

Rebuild of the top 100,000 only:
  SELECT player_id, score, achieved_at FROM scores
  WHERE board_id = ? ORDER BY score DESC, achieved_at ASC LIMIT 100000
  one index range read of 100,000 rows: well under a second
```

Writes do not stop during a rebuild, so note the outbox position, load the snapshot, then replay every outbox message from that position. This works only if replaying a change the snapshot already contains is harmless. For the all-time board the update is "keep the larger of the stored score and the new one", and taking a maximum twice gives the same result as taking it once. For the weekly and daily boards the update is "add these points", which is not safe to repeat. The fix: the database row and the outbox row change in one transaction, so the message can carry the new total instead of the increment, and setting a value twice is harmless.

That is the same lesson as Hoist's per-device counters in [Consistency and coordination](../08-system-design/06-consistency-and-coordination.md#counting-without-double-counting): **send state, not deltas**, whenever a message might arrive twice.

While a board rebuilds, read servers keep serving the last top 100 they cached, labelled with its `asOf` time, and answer rank from their last histogram copy. Players see a board a minute old. Nobody sees an empty one.

## Deep dive: exact versus approximate rank

### Who needs an exact number

Ask what each player does with their rank.

- A player at rank 37 cares about 36 and 38. They are chasing names they know. Exactness matters.
- A player at rank 23,481,207 cannot tell that number from 23,480,000, and seeing it every day is more likely to discourage them than to motivate them. What helps is "you are in the top 47%" and "earn 120 more points to reach the top 40%".

So give **exact rank to the top 10,000 players** of each board and a **percentile** to everyone else. A percentile here is the share of players with a higher score, rounded to a whole percent, or to a tenth of a percent near the top.

### The histogram

A **histogram** is a list of score ranges, called **buckets**, with a count of players in each. To estimate a rank, add the counts of every bucket above the player's bucket, then add a share of their own bucket, assuming the players inside it are spread evenly.

Equal-width buckets work badly, because most players sit near the bottom of the range and a few are far above. Choose the edges so each bucket holds about the same number of players. Recompute the edges from the `scores` table once a day for the all-time board, and once per period for weekly and daily boards, using the previous period's final scores.

```text
Buckets:              1,000, each holding about 50,000,000 ÷ 1,000 = 50,000 players
Memory:               1,000 × 8 B (edge) + 1,000 × 8 B (count) = 16 KB per board
Worst-case error:     the whole bucket, 50,000 places
As a percentile:      50,000 ÷ 50,000,000 = 0.1 percentage points
Rank estimate time:   sum at most 1,000 counters ≈ 1 µs; keep running totals and it is one lookup
```

An error of 0.1 percentage points is invisible when you round to a whole percent. The count in each bucket is exact, because the board updater moves a player from their old bucket to their new one on every update. Only the position inside a bucket is estimated, and the bucket's own count tells you the worst-case error, so you can alert when a bucket grows too full.

One caution: moving a player between buckets is a change of counts, not a value you set, so a message applied twice moves them twice. The outbox delivers at least once, so this will happen. Recount every histogram from the `scores` table on a schedule, say every 10 minutes, and after every rebuild, then swap the new copy in. One recount reads 50 million index entries, about 5 seconds of one core at the rate assumed above. Between recounts, a few duplicate moves add a few places of error, far inside the 50,000-place bound.

### What it buys

At 16 KB per board, every read server keeps a copy of every histogram in memory and refreshes it every 2 seconds. Most of the 8,000 rank reads a second never leave the read server. The board store sees only the players who are near the top.

It also changes what the sorted set must hold. It no longer needs every player, only enough to give exact ranks to the top 10,000. Keep the top 100,000, ten times that, so ordinary movement near the edge does not keep pushing members in and out. The rule is simple and keeps an **invariant**, a fact that is always true: **the set holds exactly the highest 100,000 scores.** When an update arrives, insert the player if their score beats the lowest member, then remove the lowest member if the set has grown past 100,000. Because every higher score is in the set, the rank of any member is exact.

```text
Top 100,000 per board × 100 B = 10 MB
5 boards (all-time, this week, last week, today, yesterday) = 50 MB instead of 9 GB
```

Be honest about why. At 50 million players the full sets fit on one machine, so memory does not force the choice. You make it because a rebuild takes under a second instead of minutes, a replica copies 50 MB instead of 9 GB, the most common rank question never touches a shared store, and most players get a more useful answer. At 500 million players, memory would force it anyway.

The friends board is the opposite case: always exact. It is small, and a player knows every name on it, so an estimate there would look like a bug.

## Deep dive: sharding, friends and ties

### When one board outgrows one node

The estimate showed one board store using a few percent of one core. Suppose the game grows: 500 million players, 50,000 updates a second, and the product wants full exact ranks back. Then one board no longer fits one node, and there are two ways to split it.

**Shard by player.** Hash the player id to pick one of S shards. Each shard holds a sorted set of its own players.

- Updates spread evenly, and a player never changes shard.
- Top N becomes **scatter-gather**: ask every shard for its own top N, then merge. This is correct, because each player in the global top N is also in the top N of their own shard. Merging S × N entries is cheap.
- Rank becomes a question to every shard, "how many players have a higher score than X?", followed by adding up the answers. Every rank read is S requests, and its latency is the latency of the slowest shard.

**Shard by score range.** Shard 1 holds scores above 90,000, shard 2 holds 50,000 to 90,000, and so on. A small table, refreshed every second, holds each shard's member count.

- Rank is one request: the counts of all higher shards from the small table, plus the local rank inside your own shard.
- Top N comes from the top shard alone, as long as it holds at least N players.
- Scores drift. In a weekly board everyone starts at zero, so in the first hour every player is in the bottom shard. As the week goes on, players climb, and each one that crosses a boundary must be deleted from one shard and inserted in another. Those are two writes on two machines with no shared transaction, so for a moment the player is in both shards or in neither.
- The ranges must be rebalanced as the distribution changes, by splitting a shard that grows too full and merging ones that empty.

| | By player | By score range |
|---|---|---|
| Update | One shard, never moves | One shard, or two when crossing a boundary |
| Top N | Ask all S shards, merge | Ask the top shard |
| Exact rank | Ask all S shards, add the answers | One shard plus a small count table |
| Load balance | Even by construction | Skewed; needs rebalancing as scores drift |
| A shard is down | Every rank answer is wrong; top N may miss players | Ranks in that range and below are wrong |
| Best fit | Write-heavy boards, few rank reads | Read-heavy boards that need exact rank |

A third option usually comes first: **shard by board, not inside a board.** Daily, weekly, regional and game-mode boards are independent, so place each whole board on one node and spread boards by a hash of the board id. Nothing is scattered or gathered, and no player moves. Only a board too large for one node needs the schemes above, and the top-100,000 design keeps every board small.

### The friends board

A friends board needs the scores of up to 200 friends. There are two ways to build it, the same two a news feed faces ([Case study: a news feed](06-news-feed.md) covers them in depth).

```text
Build on read:   2,000 friends reads a second × 50 friends = 100,000 score lookups a second,
                 grouped into one multi-get per shard: 2,000 batched requests a second to each shard
Build on write:  2,000 updates a second × 50 friends = 100,000 writes a second into
                 per-player friend sets, each holding up to 200 entries
```

The numbers match, but lookups are cheaper than writes, and building on read needs no work when friendships change. So build on read: fetch the friend list, read every friend's score from the `scores` rows (or from a cache of them, as in the [distributed cache case](04-distributed-cache.md)), sort at most 200 entries in memory, and cache the result for that player for 10 seconds.

### Ties and stable order

Two players with the same score need an order that does not change between page loads, and a rule players accept as fair. The usual rule is that whoever reached the score first ranks higher.

One way is to put the rule into the score itself. Many sorted-set implementations store the score as a 64-bit floating-point number, which holds every whole number exactly only up to 2^53 ([Numbers and floating point](../01-foundations/10-numbers-and-floating-point.md) explains why). Split those 53 bits:

```text
Weekly board:   seconds since the week started fit in 20 bits (604,800 < 2^20 = 1,048,576)
Leaves:         53 − 20 = 33 bits for the points: up to 8,589,934,591
Sort key:       points × 2^20 + (2^20 − 1 − secondsIntoWeek)
                more points sort higher; for equal points, an earlier time sorts higher
```

*Illustrative sketch, not code from any library:*

```ts
const TIME_BITS = 20;
const TIME_MAX = 2 ** TIME_BITS - 1;

export function sortKey(points: number, secondsIntoWeek: number): number {
  if (!Number.isSafeInteger(points) || points < 0 || points >= 2 ** (53 - TIME_BITS)) {
    throw new RangeError("points outside the range this board can order exactly");
  }
  return points * 2 ** TIME_BITS + (TIME_MAX - secondsIntoWeek);
}

export const pointsOf = (key: number) => Math.floor(key / 2 ** TIME_BITS);
```

An all-time board needs a wider time field, which leaves fewer bits for points. Do the arithmetic for each board instead of copying the weekly layout. If the points cannot fit, keep the plain score and break ties by member id. That order is stable but arbitrary, so tell players what it is.

Also decide what number to show for a tie. With the sort key, every player has a unique position. Many games prefer to show tied players the same rank: 1, 2, 2, 4. To do that, count the players with strictly more points, which is one more search, for the first key with those points. Whatever you choose, write the rule down. Hoist's `leaderboard-sort` challenge (`content/tracks/debugging-and-testing/challenges/leaderboard-sort.ts`) does exactly that: its statement says equal scores go in name order, so every correct answer is the same answer.

## Deep dive: time windows and trust

### A reset is a new key

The naive weekly reset sets 15 million scores to zero at midnight on Sunday. Even at 50,000 writes a second, that takes 15,000,000 ÷ 50,000 = 300 seconds: five minutes in which the board is half old week and half new week, and every player's first match of the week races the reset job.

Instead, put the period in the key: `weekly-2026-W42`, then `weekly-2026-W43`. At the boundary, the score API starts writing to the new board id, and the read API starts reading it. The reset costs no writes at all. The old board stays readable, which is what "last week's final standings" needs. It is deleted from the board store a few days later, after its top 1,000 has been copied to `board_results`.

A shared board needs one boundary instant for everyone, so define each period in one time zone, usually UTC (Coordinated Universal Time), and show players the local time it ends. Per-player local weeks would have players competing over different intervals.

### Late scores and the grace window

A match that finishes at 23:59:58 on the last day may reach the score API at 00:00:03. Assign it by `finishedAt`, the time the game server recorded, not by arrival time. Then keep each board in one of three states, held in the `boards` table:

| State | Accepts scores | Shows as |
|---|---|---|
| Open | Yes | Live |
| Grace, for 5 minutes after the end (assumption) | Only matches that finished before the end | "Final results in a few minutes" |
| Final | No; late events are recorded and rejected | Final standings; prizes are computed now |

Prizes are paid only from a final board. That keeps a slow game server from changing a result after the money has moved.

### Scores you can trust

The weekly top 10 wins prizes, and every daily player sees the top 100. A false score at rank 1 is a lie that affects millions of other people. [Consistency and coordination](../08-system-design/06-consistency-and-coordination.md) gives the rule this design follows: a lie that affects only its author can be tolerated within limits, and one that affects other people must be decided on the server.

**Server-authoritative** means the server, not the client, decides the score. Here the game server ran the match and posts the result, and the client has no route to submit a score at all. That one choice removes the most common attack: a modified client, or a replayed request with a large number in it.

The score API still applies **plausibility limits**, rules about what an honest score can look like, because game servers have bugs and accounts get stolen:

- A single match cannot score above the most the game allows.
- A player cannot finish matches faster than matches can be played.
- A sharp jump in a player's daily total compared with their own history is held for review.

A held score is stored in `score_events` with status `held` and reaches no board until it is cleared. Spend the checking effort where the damage is. A score that would enter the top 10,000 of a board gets stricter checks, and one that would enter the top 100 is held until it is verified. A suspicious score at rank 30 million harms nobody and needs little attention. This fits the previous deep dive: the players who receive exact ranks are also the players whose scores you check most carefully.

## Failure modes

| Failure | What happens | Response |
|---|---|---|
| Board store primary fails | Exact ranks and neighbours stop updating | Promote the replica; read servers keep serving cached top 100 and histogram percentiles meanwhile |
| Board store data lost | Sorted sets empty | Rebuild the top 100,000 from the `scores` index and replay the outbox from the noted position; under a second per board |
| Outbox relay stops | Boards stop moving; scores are safe in the database | Alert on outbox age; boards show `asOf`; the relay resumes from its position |
| A message is applied twice | Without care, a weekly total doubles | Messages carry the new total, not the increment; histograms, whose bucket moves cannot be repeated safely, are recounted on a schedule |
| Histogram edges are stale | One bucket fills up and its estimates get coarse | Alert when any bucket holds more than twice its target; recompute edges early |
| Period boundary | Nothing is reset, so nothing can half-finish | New board id; old board kept until its results are archived |
| A game server sends a wrong score | A false score reaches the board | Plausibility limits, stricter holds near the top, and a correction that rewrites the `scores` row and lets the outbox carry it |
| One board read 20,000 times a second | The board store is overloaded if every read reaches it | One-second cache per read server; with 40 read servers the store sees about 40 top-100 reads a second |
| Friend service down | Friends board fails | Serve the player's last cached friends board with its age |

## Evolution over time

Each stage starts when a measured number crosses a line, not when the system feels big.

1. **Launch, up to about 1 million players.** The `scores` table with its index, `ORDER BY score DESC LIMIT 100` cached for 5 seconds, and rank by `COUNT(*)`. At 1 million players the median count is 500,000 entries, about 50 ms of one core, which is fine at low traffic. Key weekly and daily boards by period from the first day, because changing that later means a migration.
2. **Add the board store** when the 95th-percentile rank query passes 50 ms, or rank reads pass a few hundred a second. Feed it from an outbox so the database stays the source of truth.
3. **Add histograms and trim to the top 100,000** when percentiles become the product's answer for most players, or when a full rebuild takes longer than you can tolerate a stale board.
4. **Spread boards across nodes by board id** when regional and game-mode boards multiply and one node passes about 50% of its CPU or memory.
5. **Shard a single board** by score range or by player only when one board's update rate exceeds one node. Many games never reach this stage.

## What an interviewer probes

| Probe | What a strong answer covers |
|---|---|
| "Why not just `ORDER BY ... LIMIT`?" | It is right for top N at any size; rank by counting grows with the player's position, with the arithmetic to show it |
| "How does a sorted set know a rank?" | Skip list plus hash; a span on each link; about log2(n) steps |
| "How much memory?" | Entries × bytes per entry, per board and per period, plus a replica; the conclusion that 50 million fits on one machine |
| "Does every player need an exact rank?" | No; exact for the top, a histogram percentile for the rest, with the error bound computed |
| "It does not fit on one node." | Shard by board first; then by player (scatter-gather) or by score range (drift and rebalancing), with the trade-offs |
| "Two players have the same score." | A stated tie rule; a composite sort key within the float's exact range, or a member-id tie-break |
| "How do you reset the weekly board?" | A new key per period, one time zone, a grace window, prizes from a final board |
| "Someone posts a fake score." | No client-submitted scores; plausibility limits; more checking near the top |
| "The store loses its data." | A durable table as the source of truth, a rebuild from its index, and a replay that is safe to repeat |

## How Hoist would do it

Hoist has the raw material for a leaderboard. `XP` in `lib/progress/xp.ts` gives each kind of work its value: 10 for a task, 50 for a lesson, 200 for a project, and 20, 40 or 80 for a challenge. `taskXp` halves a task's XP when the solution was revealed. `levelFor` in `lib/progress/levels.ts` turns a total into a level on a curve where each level costs `LEVEL_STEP_XP`, 100 XP, more than the one before. `selectXpTotal` in `lib/progress/store.ts` adds up the XP of every completion on the device. On the server, the `activity_days` table in `lib/db/schema.ts` holds XP per learner per day, with per-device counters in its `sources` column. Even so, SPEC.md section 3 lists "Social features, forums and comments" as out of scope, and there are two reasons beyond scope to be careful.

**The trust gap.** Every XP number Hoist stores arrives through sync, from checks that ran in the learner's own browser. That is the gap [Case 4 of the worked case studies](../08-system-design/12-case-studies.md#case-4-a-remote-code-execution-service-for-hoist) names for certificates. `lib/progress/sync-schema.ts` validates the shape of each activity day, but each XP counter it accepts can be any whole number up to 1,000,000 (the `Count` bound). `activityFromSources` in `lib/progress/merge.ts` caps a day's minutes at 1,440 (`MAX_MINUTES_PER_DAY`), but not its XP. The comment in `lib/progress/levels.ts` puts the whole curriculum at about 27,000 XP. A public board ranked by synced XP would therefore reward whoever edits their sync payload, and one edited request would put them first. Hoist has no game server to make its scores authoritative. Server grading, as Case 4 sketches it, is the only real fix, and it is costly.

**The audience.** Hoist teaches beginners. A global board shows almost every one of them that they are far behind. That is the "rank 23,481,207" problem from the second deep dive, aimed at people who are still deciding whether they can learn to code at all.

The Hoist-shaped option is an **opt-in weekly cohort**. A learner who chooses to join is placed with about 30 others who joined around the same time, and sees only that group, ranked by XP earned this week. Thirty people are few enough that every position means something, and a newcomer can realistically finish near the top. It needs no sorted set, no histogram and no board store. It is one query.

*Illustrative sketch; `cohort_members` is a table Hoist does not have.*

```sql
SELECT m.user_id, COALESCE(SUM(MIN(a.xp, :day_cap)), 0) AS week_xp  -- SQLite's two-argument MIN clamps each day
FROM cohort_members AS m
LEFT JOIN activity_days AS a
  ON a.user_id = m.user_id AND a.day BETWEEN :week_start AND :week_end
WHERE m.cohort_id = :cohort_id
GROUP BY m.user_id, m.joined_at
ORDER BY week_xp DESC, m.joined_at ASC;
```

```text
Rows read:   30 members × 7 days = 210 rows, each found through the (user_id, day) primary key
Opens:       say 20,000 learners in cohorts × 3 views a day = 60,000 a day ≈ 0.7 a second
Cache:       per cohort for 60 s; a cohort of 30 cannot produce much read traffic
```

Two details come from the code. First, the `day` column holds "YYYY-MM-DD" strings in the learner's own time zone, as the header comment of `lib/db/schema.ts` says, so a cohort week is a range of local day strings, and learners in different zones finish their week a few hours apart. Placing learners in cohorts by time zone keeps that difference small, and for a group with no prize it does not matter. Second, the cohort is still a place where one learner's numbers affect what others see. Clamp each day's XP to a plausible ceiling in the query (`:day_cap` above), such as the roughly 2,000 XP that the `lib/progress/levels.ts` comment gives for all of track 1, and add a "report" button. With no prize and 29 viewers, that is a proportionate defence. Record the scope change in `DECISIONS.md` before building it, as the spec asks for any choice it does not settle.

For the game in this case, we chose exact rank only for the top 10,000 of each board, with histogram percentiles for everyone else, giving up an exact position for about 49,990,000 players, because it keeps each sorted set at about 10 MB, moves most rank reads off the shared store, makes a rebuild take under a second, and gives players outside the top a number they can use. For Hoist, we chose a 30-person opt-in weekly cohort computed with one SQL query, giving up any global ranking, because Hoist's XP is not trustworthy enough to rank strangers in public, and a small group encourages beginners where a large one discourages them.

## Key takeaways

- `ORDER BY score DESC LIMIT N` is the right answer for top N at any size. The hard question is "what is my rank?", which a plain index answers by counting everything above you.
- A sorted set (a hash plus a skip list whose links store spans) answers rank in about log2(n) steps, and 50 million members fit in a few gigabytes; do the memory arithmetic before reaching for shards.
- Decide which questions need exact answers. Exact ranks for the top few thousand and a histogram percentile for everyone else is cheaper, faster to rebuild and more useful to most players.
- Keep a durable score table as the source of truth and treat the in-memory board as a derived copy you can rebuild; send totals, not increments, so a replayed message is harmless.
- Key periodic boards by period so a reset is a new key, not a mass write; let only servers submit scores, and spend checking effort where a false score would be seen.

## Try it

The game adds 40 regional weekly boards, and the product team wants every player to see an exact rank, not a percentile, on their regional board. Regions range from 200,000 to 6,000,000 weekly players (assumption). In under an hour, redo the memory and update-rate estimates for full sorted sets of every regional board, with the arithmetic shown, and decide how to place the boards across nodes. Then work out the exact-rank cost for the largest region with and without the top-100,000 design. Write under 300 words on what changes from this case, and end with one sentence of the form "we chose X, giving up Y, because Z". Label every invented number "Assumption", and check your write-up against the [system design doc template](../templates/system-design-doc.md).

## Senior signals

- They ask which users need an exact answer before choosing a data structure, and they can state the error bound of the approximate answer in numbers.
- They name the source of truth and the derived copies in every design, and they say how long a rebuild takes and why a replay is safe.
- They put trust checks where the harm is: no client-submitted scores, stricter checks near the top, and a smaller, opt-in design when the scores cannot be trusted at all.

---

Next: [Case study: a news feed](06-news-feed.md)
