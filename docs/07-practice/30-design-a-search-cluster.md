# Exercise 30: Design a search cluster for learners' own code

> **Level:** 4 Design
> **Time:** 10 to 15 hours
> **Draws on:** [Exercise 16: Design search and recommendations](16-design-search-and-recommendations.md), [Data at scale](../08-system-design/03-data-at-scale.md), [Security and multi-tenancy at scale](../08-system-design/11-security-and-multi-tenancy.md), [Asynchronous work: queues, workers and the outbox](../08-system-design/05-asynchronous-work.md), [Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md), [Search systems](../08-system-design/18-search-systems.md)
> **Summary:** Design server-side search that lets every learner search their own saved code and the whole catalog, with per-learner isolation, near-real-time updates from sync, and deletes that really disappear.

## Goal

Write a system design doc, from the [system design doc template](../templates/system-design-doc.md), for search over a signed-in learner's own saved code in every project, exercise, challenge and snippet, with catalog results beside it. Back it with a prototype that shards an inverted index, measures index size and query latency, and proves with a test that no query returns another learner's document.

The argument: a catalog index is a static file rebuilt on deploy. Once search covers private data that changes every few seconds, it becomes a stateful cluster with the same problems as a database: partitioning, replication, freshness and deletion. Ranking is not the subject: [Exercise 16](16-design-search-and-recommendations.md) decided the in-browser catalog's fate and how to judge relevance. Spend your hours on the data.

## Background

### Catalog search today

Before every build, `scripts/build-search-index.ts` collects documents (`lib/search/build.ts`, `lib/search/studio.ts`) and writes one MiniSearch index to `public/search-index.json`: 1,680 documents in 895,553 bytes. MiniSearch is a JavaScript library built on an **inverted index**, a map from each term to the documents that contain it. Nothing in the file is private. Assume the catalog stays where your answer to Exercise 16 put it.

### Saved code

Saved code lives in the `saved_code` table (`lib/db/schema.ts`), keyed by `(user_id, scope, scope_id)`, where scope is `project`, `exercise`, `challenge` or `snippet` (`SAVED_CODE_SCOPES`). The `files` column is a JSON object from path to contents; `file_updated_at` holds a change time per file and `updated_at` the row's latest change.

Two server paths write it, both in `lib/progress/server.ts`: `applySync`, behind `POST /api/progress/sync` (the client waits `SYNC_DEBOUNCE_MS`, 1,000 ms, before sending; `lib/progress/sync.ts`), and `putCode`, behind `PUT /api/code/[scope]/[id]`. Both merge with `mergeSavedCode` (`lib/progress/merge.ts`): the newest copy of each file wins, and the result keeps the union of both copies' paths. So a file never vanishes through a merge; the unit of deletion is the whole row.

`deleteCodeRow` removes a row and records a **tombstone**, a marker saying "deleted at time T", in `code_deletions`. `listCodeDeletions` prunes tombstones older than `CODE_DELETION_TTL_MS`, 90 days, and a save newer than the deletion ends it. The comment on the constant admits the edge: a device offline for longer may bring the row back.

Account deletion is different. `DELETE /api/account` calls `deleteUser` (`lib/auth/accounts.ts`), which deletes one `users` row; `saved_code` and `code_deletions` rows go by `ON DELETE CASCADE`, so no application code sees them go.

`lib/progress/limits.ts` allows at most `MAX_FILES` (50) files per row and `MAX_FILE_CHARS` (200,000) characters per file; larger code stays on the device (`codeFitsSync`). Nothing caps the number of rows. Guests' code never reaches the server, and a signed-in device keeps every row in IndexedDB under `code:<scope>:<scopeId>` (`lib/progress/local.ts`).

### Code is not prose

The catalog analyser in `lib/search/options.ts` was tuned for prose. On code it fails in specific ways:

| Rule today | Good for prose | Wrong for code |
|---|---|---|
| `tokenize` splits on `- _ . , ;` and more | "template-literal" matches "template literal" | `getUserName` stays one token, so "user" never finds it |
| `processSearchTerm` drops one-character terms | "a" is noise | `i`, `x` and `n` are real identifiers (and `$` never survives `tokenize`) |
| `STOP_WORDS` includes `if`, `for`, `this`, `in`, `of` | "the event loop" still finds the lesson | with `combineWith: "AND"`, the query "for of" becomes empty |

Code needs its own analyser: split camelCase and snake_case but also keep the whole identifier, ignore case but rank exact matches higher, and keep keywords and short names.

## Constraints

- **Isolation.** A learner only ever sees their own code. The user id comes from the session, as it does in the route handlers under `app/api/`, and the index enforces ownership by its structure, not only by a filter every author must remember ([Security and multi-tenancy at scale](../08-system-design/11-security-and-multi-tenancy.md#tenant-isolation-in-data)).
- **Freshness.** State a number, for example: a saved file is searchable within 5 seconds of the sync response, at the 99th percentile.
- **Deletion.** For a deleted row and a deleted account, state two deadlines: gone from results (for example, 60 seconds), and gone from index storage, replicas and snapshots (for example, 30 days).
- **Source of truth.** `saved_code` stays the source of truth. The index is derived data you can rebuild.
- **Catalog.** Say how catalog and code results appear together. Do not redo Exercise 16's ranking.
- **No new third parties.** A hosted search vendor would hold learners' code; if you propose one, say what changes on the privacy page (`app/privacy/page.tsx`), which promises "No analytics, advertising or third-party trackers".
- **A scratch project** for the prototype, with minisearch 7.2.0 as Hoist uses, or another engine with its version recorded.

## Steps

1. **Requirements, and the option with no server.** Write functional requirements ("a learner who types `fetchScores` sees their snippet that defines it, and the lesson on fetch") and non-functional ones with numbers. Then argue the device-only option at its strongest: every signed-in device already holds the learner's code, so a local index needs no cluster and works offline. Name the requirement that forces a server, if one does: a phone before its first full sync, identical results everywhere, or a server-side reader such as the tutor in [Case study: an AI tutor in Hoist](../10-ai-engineering/21-case-study-an-ai-tutor-in-hoist.md). If none holds, write "not yet". Then assume server search is needed.

2. **Estimates.** Show the arithmetic. Inputs are assumptions; the learner counts and sync rate follow [Approaching a system design](../08-system-design/01-approaching-a-design.md) and [Data at scale](../08-system-design/03-data-at-scale.md).

   | Quantity | Arithmetic | Result |
   |---|---|---|
   | Saved files | 1,000,000 learners × 40 files | 40,000,000 |
   | Raw code | 40,000,000 × 3 KB | 120 GB |
   | Index | 120 GB × overhead factor 1.5 (replace with your measurement) | 180 GB |
   | All copies | 180 GB × 3 (a leader and two replicas) | 540 GB |
   | Shards | 180 GB ÷ 20 GB = 9, rounded up to 16 for growth | 16 |
   | Queries | 100,000 daily learners × 3 searches × 4 requests (one per pause while typing) ÷ 86,400 s | about 14 a second, 140 at a tenfold peak |
   | Index updates | 300 sync requests a second at peak × one in three carrying code | about 100 a second, 300 KB a second |
   | Full rebuild | 120,000 MB ÷ 10 MB/s per worker = 12,000 s; ÷ 16 workers | 3.3 hours, or 12.5 minutes in parallel |

   Writes arrive about as often as reads. That is the shape of a database, not of a file rebuilt on deploy.

   A quick trial while this exercise was written gave a first factor: the `.js`, `.html` and `.css` files under Hoist's `content/`, spread across 200 synthetic learners with 60 files each, a camelCase-splitting tokenizer, 8 shards, MiniSearch 7.2.0 on Node 24. Index bytes were 0.57 times raw bytes, and p95 query time was about 5 ms. Reused files flatter the ratio; measure your own.

3. **Partitioning.** Compare the two main choices on the same rows. **Scatter-gather** means sending a query to every shard and merging the replies.

   | | By learner id: one shard per query | By document: scatter-gather |
   |---|---|---|
   | Fan-out | One shard | Every shard. With 1% slow replies per shard, 16 shards give 1 − 0.99¹⁶ ≈ 15% slow queries ([Search systems](../08-system-design/18-search-systems.md#when-search-becomes-a-service)) |
   | Isolation | Routing key is the session's user id; a shard can keep one sub-index per learner | An owner filter on every shard; one missed filter leaks code |
   | Hot learner | One shard carries all their size and load | Spread evenly |
   | Account deletion | One shard | Every shard |
   | Rebalancing | Move whole learners ([Data at scale](../08-system-design/03-data-at-scale.md#rebalancing-and-consistent-hashing)) | Reindex a share of everything |
   | Catalog part | Cannot be split by learner: copy it to every shard, or query it separately | Sharded with the rest; one query covers both |

   MiniSearch's `filter` runs after matching, so a shared shard does work for every learner whose code matches, not only the one asking. Measure that against one small index per learner.

   For the catalog, either keep it where Exercise 16 put it and add a "Your code" group (`groupResults` in `lib/search/client.ts` already shows groups in a fixed `SEARCH_GROUPS` order, so scores from two indexes are never compared), or copy it, under 1 MB, into every shard.

4. **Replication and lag.** With a leader and two asynchronous followers per shard, write what a reader sees during the lag: a new save missing, a deleted snippet still there. Choose a way to give **read-your-writes**, meaning a learner always sees their own last change: read from the leader for a few seconds after a write; return a version token from sync that the query must reach; or overlay the device's own store, adding local changes and hiding local deletes. See [Consensus and replication in practice](../08-system-design/14-consensus-and-replication-in-practice.md).

5. **The update path.** Compare three ways for a save to reach the index:

   | Path | How | Main risk |
   |---|---|---|
   | Synchronous write | `applySync` calls the index before returning | Dual write: one write succeeds, one fails, and they disagree for good; a slow index slows sync |
   | Outbox | A row in an outbox table, in the same transaction as the change; an indexer polls it ([Asynchronous work](../08-system-design/05-asynchronous-work.md#the-dual-write-problem-and-the-outbox-pattern)) | One more table and worker |
   | Change data capture | An indexer reads the database's change log ([Event-driven architecture](../08-system-design/08-event-driven-architecture.md#change-data-capture)) | SQLite has no built-in change feed, so this waits for Postgres; check whether cascaded deletes are reported |

   Two details from the real code matter. First, only `saveProgressDiff` opens a transaction; `applySync` calls `deleteCodeRow` before it, and `putCode` writes with no transaction at all, so an outbox entry for a delete or a `PUT` needs those writes moved inside one. Second, let the outbox carry keys, not code. The indexer reads the current row, so a burst of ten saves becomes one job and code never sits in a second log. Make the indexer **idempotent**, safe to run twice: each document id is `userId/scope/scopeId/path`, its version is the row's `updated_at`, which `mergeSavedCode` never moves backwards, and an older version never overwrites a newer one. An equal version must still be applied: a merge can add a path from an older copy without raising `updated_at`.

6. **The deletion path.** Trace a row delete from `deleteCodeRow` to the index. The index keeps its own tombstone at least as long as an older update could still arrive from the outbox, a window unrelated to the 90-day code tombstone. If a long-offline device restores a row, the index follows the source of truth. For accounts, the cascade emits nothing, so write an explicit "account deleted" entry in the same transaction as `deleteUser`. Most engines only mark a deleted document and free its bytes when its segments (the unchangeable files the engine writes) are merged, and snapshots still hold it: say what forces those copies out in time. Add a job that, after the deadline, alerts if any document for a deleted owner remains. See [Exercise 33](33-design-a-data-deletion-pipeline.md) for the other copies and [Privacy, compliance and the data lifecycle by design](../08-system-design/26-privacy-compliance-and-data-lifecycle.md).

7. **Hot learners.** The limits allow 50 × 200,000 = 10,000,000 characters in one row, and rows are uncapped. A learner with 200 rows at the limit holds about 2 GB, a tenth of a 20 GB shard. Choose among an indexing quota (for example, the first 50 KB of each file), a per-learner rate limit on updates ([Exercise 15](15-design-a-rate-limiter.md)), and a shard of their own. Say what the learner is told when part of their code is not searchable.

8. **Rebuild from the source of truth.** When the tokenizer changes or an index is lost, build a new version beside the old one: record the outbox position, index a snapshot of `saved_code`, replay changes since that position, compare document counts per learner with the table, run the isolation test, then switch an **alias**, the stable name queries use, in one step, the versioned-name idea from [Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md). Say how long a tokenizer change takes.

9. **Prototype.** In the scratch project:

   - Generate a corpus with a long tail: most learners have a few files, a few have hundreds. Avoid random words (too many terms) and copies of one file (too few). Give each learner a **canary**, an identifier that appears only in their code.
   - Partition by learner hash and by document, at 1, 4 and 16 shards.
   - Measure index bytes per stored byte at two corpus sizes, and p50 and p95 latency (the times within which half and 95% of queries finish) over at least 1,000 queries per setting, as medians of three runs, with machine and versions recorded.
   - Write the isolation test. It must also check that each learner finds their own canary, or it passes on an empty index.

   *Illustrative sketch, not code from the repository.*

   ```ts
   import MiniSearch from "minisearch";

   export function shardFor(userId: string, shards: number): number {
     let h = 2166136261; // FNV-1a
     for (const ch of userId) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
     return (h >>> 0) % shards;
   }

   // `owner` must be a stored field, so the filter can read it.
   export function searchOwnCode(shards: MiniSearch[], userId: string, query: string) {
     const shard = shards[shardFor(userId, shards.length)]!;
     return shard.search(query, { filter: (hit) => hit.owner === userId });
   }

   it("finds your own canary and never another learner's", () => {
     for (const a of learners) {
       expect(searchOwnCode(shards, a.id, a.canary).length).toBeGreaterThan(0);
       for (const b of sample(learners, 20)) {
         if (b.id !== a.id) expect(searchOwnCode(shards, b.id, a.canary)).toHaveLength(0);
       }
     }
   });
   ```

10. **Failure modes.** For each, say what the learner sees and what the system does: the indexer falls behind; a shard leader is lost; the outbox grows without bound; two tokenizer versions are queried together; a delete never reaches the index; a route takes the user id from the request body; the whole cluster is down. For the last, a good default shows catalog results and the device's own code, labelled as such.

11. **Trade-off.** One paragraph: what you chose, what it costs, and the number that would reverse it. A position to argue against, and the one I would choose for Hoist: partition by learner, keep the catalog in the browser with "Your code" as its own group, feed an idempotent indexer from an outbox written in the same transaction as the change, and overlay the device's store for read-your-writes. A query touches one shard, and isolation follows the routing key. The costs: uneven shards, and one more system deletion must reach. Revisit it if search must cross learners, as for a teacher searching a class in [Exercise 32](32-design-school-tenancy.md); then the partition key becomes the school ([Multi-tenant SaaS architecture](../08-system-design/23-multi-tenant-saas-architecture.md)).

## Acceptance criteria

- [ ] The doc follows the system design doc template; freshness and both deletion deadlines are numbers with a way to measure them.
- [ ] The device-only option is argued at its strongest, and the requirement that rules it out (or does not) is named.
- [ ] The estimates show their arithmetic, and the overhead factor is your measurement.
- [ ] Partitioning is compared in one table, including the catalog part.
- [ ] The update path is chosen from three options, with document ids, versions and idempotency specified.
- [ ] Row and account deletion are traced to results, storage, replicas and snapshots, with a verification job.
- [ ] Index bytes per stored byte and p95 latency are measured for both partitionings at 1, 4 and 16 shards.
- [ ] The isolation test passes, and fails when you break the routing on purpose.
- [ ] Hot learners, rebuild, failure modes and the trade-off each have their own section.

## Stretch goals

- **Code-aware ranking.** Rank a definition (`function fetchScores`) above a call (`fetchScores()`), and measure the change on a small judged set with Exercise 16's metric.
- **Atomic switch.** Show that a query during the alias switch never sees half of each version.

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Estimates and measurements | Numbers guessed | Arithmetic shown, prototype measured | Estimates checked against measurements, gaps explained, method reproducible |
| Partitioning | One option | Two options on the same rows | Catalog, hot learners and fan-out tail argued with your own numbers |
| Isolation | A filter in the query | Routing by session user id, test passes | Isolation by structure, a test that fails when broken and cannot pass vacuously |
| Freshness and update path | "Near real time" | A number and an outbox or similar | Idempotent versions, transaction boundaries checked in `lib/progress/server.ts`, read-your-writes chosen |
| Deletion | Delete from the index | Rows and accounts traced to results | Deadlines for storage, replicas and snapshots, cascades handled, verification job |
| Doc clarity | Hard to follow | Complete and readable | A reviewer could approve or challenge each decision without asking you |

## Reflection questions

1. Which requirement made the device-only option lose, and how sure are you that the product really has it?
2. Where did your measured overhead factor differ from 1.5, and what in your corpus caused it?
3. A learner deletes a snippet and searches for it two seconds later. Walk through every component that decides whether they see it.
4. Explain to a junior engineer, in three sentences, why a search index over private data is a database problem.

Back to the [practice set](README.md). Related: [Search systems](../08-system-design/18-search-systems.md), [Case study: typeahead and search autocomplete](../09-system-design-case-studies/09-typeahead-autocomplete.md), [Exercise 18: Design sync across regions](18-design-sync-across-regions.md). Back to the [Hoist engineering handbook](../README.md).
