# Exercise 14: Expand, migrate, contract a schema change

> **Level:** 3 Advanced
> **Time:** 8 to 12 hours
> **Draws on:** [Zero-downtime migrations and progressive rollouts](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md), [Databases for application engineers](../04-systems/07-databases-for-application-engineers.md), [Data modelling and schema design](../02-design/02-data-modelling-and-schema-design.md), [CI/CD and release discipline](../05-delivery/02-ci-cd-and-release-discipline.md)
> **Summary:** Move saved code from a JSON column to one row per file without downtime, while old servers, old tabs and offline queues keep working.

## Goal

In a scratch project, move Hoist's saved code from two JSON columns to a new `saved_files` table with one row per file. Ship the change as a series of releases, each one correct on its own, each with a rollback you have written down and tested. You finish with a phase plan, migrations, a restartable backfill, a verification script, and tests that replay old-format sync events against every phase.

## Background

Today a saved workspace is one row in `saved_code` (`drizzle/0000_init.sql`). The `files` column holds a JSON object from path to text. Migration `drizzle/0001_progress_sync.sql` added a second JSON column, `file_updated_at`, which maps each path to the time that file last changed, in milliseconds.

Those per-file times exist for one rule. "Merge rules" in `DECISIONS.md` and `mergeSavedCode` in `lib/progress/merge.ts` say: per file, the copy with the newer `fileUpdatedAt` wins; a file without a time uses the row's `updatedAt`; on a tie, the longer text wins, then the lexicographically greater text. Files are never deleted by a merge. A whole row is deleted by a `codeDelete` event or `deleteCodeRow` (or with the account, by cascade), and the delete also writes a **tombstone** (a record that says "this was deleted at this time") to `code_deletions`.

The rule is about single files, but the storage is about whole rows. To change one file, the server loads both JSON objects, merges in memory, and writes both back (`putCode` and `writeCode` in `lib/progress/server.ts`). Nothing in the database stops a path from appearing in `files` but not in `file_updated_at`. [Data modelling and schema design](../02-design/02-data-modelling-and-schema-design.md) gives the general rule: when you need to merge parts of a JSON value independently, those parts want to be rows.

The precedent is `drizzle/0002_code_deletions.sql`. It added one table and changed nothing old, so an old server process never noticed it, and a rollback left the table unused. [Zero-downtime migrations](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md) walks through that case. This exercise is harder, because in the end you must *remove* something old.

The pattern is called **expand, migrate, contract**. Expand: add the new structure next to the old one. Migrate: write to both, copy old data across, and move reads over. Contract: stop using the old structure, then remove it. Each step is a separate release, so at any moment at most two neighbouring versions are running.

One fact makes this easier than it looks. Clients never see columns. The `code` event in `lib/progress/sync-schema.ts` carries `files` and `fileUpdatedAt` as maps, and the server turns it into storage. So the wire format can stay the same in every phase, and "old-format events still apply" becomes a property of each phase's server code, which you can test.

## Constraints

- TypeScript, Vitest, better-sqlite3, and Drizzle or plain SQL, in a scratch project. Do not change the Hoist repository.
- Build a stand-in with the same shape as the real code: `saved_code` and `code_deletions` tables as in the migrations above, and three functions modelled on `lib/progress/server.ts`: `putCode` (merge an upload, respect tombstones, write), `deleteCodeRow` (delete and record a tombstone) and a read function like `rowToCode`. Write your own `mergeSavedCode` from the rule in `DECISIONS.md`.
- At least four separately deployable phases. Each phase states its rollback, and says when rollback stops being a plain redeploy.
- Every phase accepts the old event shapes: a `code` event with no `fileUpdatedAt` (sent by a client from before milestone 6), a current `code` event, a `codeDelete`, and a `PUT /api/code` body without `stepId` or `name`.
- The backfill is batched, resumable from a checkpoint and idempotent: running a batch twice gives the same result as running it once.
- No phase may lose a file or bring back a deleted row.
- Open the database the way `openDb` in `lib/db/client.ts` does: WAL mode and `foreign_keys = ON`.

## Steps

1. **Write the phase plan as a table.** The [design doc template](../templates/design-doc.md) can hold it. Start from this outline; split or merge phases if you can say why.

   | Phase | Schema | Server writes | Server reads | Rollback |
   |---|---|---|---|---|
   | 0. Today | `files`, `file_updated_at` | JSON | JSON | n/a |
   | 1. Expand | add `saved_files` | JSON | JSON | Redeploy the previous build; the table sits unused |
   | 2. Dual write | same | JSON and rows, one transaction | JSON | Redeploy; rows go stale, so rerun the backfill before phase 4 |
   | 3. Backfill | add a checkpoint table | JSON and rows | JSON | Stop the script; nothing reads the rows yet |
   | 4. Switch reads | same | JSON and rows | rows, behind a flag | Turn the flag off; JSON is still complete |
   | 5. Stop writing JSON | same | rows only | rows | Run a reverse backfill (rows to JSON), then redeploy phase 4 |
   | 6. Contract | drop both JSON columns | rows | rows | No redeploy fixes it; restore the backup taken before the migration |

   Then, for every phase, add a second table with one row per running version: the old server process still serving during the deploy, the new one, a tab opened before the deploy, an event queued offline before phase 1, and the previous build after a rollback. Two columns: what it reads, what it writes. The overlap rows are where the bugs are. A phase 1 process still serving after phase 2 starts writes JSON only, so the rows it touches go stale. That is why the backfill starts only once every process runs phase 2, and why the backfill doubles as the repair tool after any rollback.

   Mark the **point of no return**: the first phase where redeploying the previous build gives wrong answers. In the outline it is phase 5. From then on the JSON is no longer a complete copy, so turning the flag off, or running any build from phase 3 or earlier, reads stale code.

2. **Expand.** Write migration `0003` for the new table: user id, scope, scope id, path, text and the file's `updated_at`, with primary key `(user_id, scope, scope_id, path)`. Decide whether it has a foreign key to `saved_code` with `ON DELETE CASCADE`. A cascade makes `deleteCodeRow` remove the files for you, which is the simplest guard against a deleted row's files surviving. It also means a parent row must exist before its files, and that any migration which rebuilds `saved_code` deletes every file. Write the decision down.

3. **Dual write.** Change your `writeCode` to upsert (insert, or update when the key already exists) the merged files into `saved_files` in the same transaction as the JSON. In the real code, `putCode` calls `writeCode` outside a transaction, and `deleteCodeRow` runs two separate statements. Decide whether your stand-in keeps that, and what a crash between the statements would leave behind.

4. **Backfill with a checkpoint.** Walk `saved_code` in primary-key order in batches, and save the last key to a checkpoint table in the same transaction as the batch. Read and write inside that one transaction, so a `codeDelete` cannot land between reading a row and writing its files. For each file, take the time from `file_updated_at`, or the row's `updated_at` when the path is missing. On a conflict with a row that dual write already made, apply the merge rule instead of overwriting.

   *Illustrative sketch, not code from the repository.*

   ```ts
   import type Database from "better-sqlite3";

   type Key = { userId: string; scope: string; scopeId: string };

   export function runBatch(db: Database.Database, after: Key | null, size: number): Key | null {
     return db.transaction(() => {
       const rows = selectAfter(db, after, size); // ORDER BY user_id, scope, scope_id LIMIT size
       for (const row of rows) {
         const files: Record<string, string> = JSON.parse(row.files);
         const times: Record<string, number> = JSON.parse(row.file_updated_at);
         for (const [path, text] of Object.entries(files)) {
           const at = times[path] ?? row.updated_at;
           mergeFileRow(db, row, path, text, at); // read the existing row, apply the rule in TypeScript
         }
       }
       const last = rows.at(-1);
       const next = last ? { userId: last.user_id, scope: last.scope, scopeId: last.scope_id } : null;
       saveCheckpoint(db, "saved_files_backfill", next);
       return next;
     })();
   }
   ```

   Apply the tie rule in TypeScript, not in SQL. In JavaScript, `"😀".length` is 2, because strings count UTF-16 code units; SQLite's `length()` counts characters and returns 1. Text comparison differs too, because SQLite compares UTF-8 bytes. A tie broken in SQL can disagree with `mergeSavedCode`, and then the two stores disagree about which copy won.

   Size the batches from a measurement, as the zero-downtime chapter shows. A worked estimate, with assumed numbers you should replace: 500,000 `saved_code` rows (that chapter's 20,000 accounts with 25 rows each) and 3 files per row on average give 1,500,000 file rows. A batch of 200 parent rows is about 600 upserts. If one batch measures 15 ms and you pause 75 ms between batches (five times the batch time), the run is 500,000 / 200 = 2,500 batches × 90 ms = 225 seconds, about 4 minutes, and no live write waits longer than about 15 ms. Code text is stored twice until phase 6, so check free disk space first.

5. **Verify, then switch reads behind a flag.** Write a verification script whose checks each print what they found:

   ```sql
   -- Files in the old shape and in the new shape: the two counts must match.
   SELECT count(*) FROM saved_code, json_each(saved_code.files);
   SELECT count(*) FROM saved_files;
   -- Files with no parent row: must be 0.
   SELECT count(*) FROM saved_files f
     LEFT JOIN saved_code c USING (user_id, scope, scope_id)
     WHERE c.user_id IS NULL;
   ```

   Counts can match while contents differ, so add a **checksum**: a short fingerprint of the data. For each parent row, sort the paths, join path, time and text with a separator, and hash the result with SHA-256 from `node:crypto`, once from the JSON and once from the rows. Report every row whose two hashes differ. Before turning the flag on, run in **shadow mode**: serve JSON, also read the rows, compare, and log mismatches. Read the flag from an environment variable on the server, in the style of `lib/access/flags.ts`, so turning it off needs no build. See [Feature flags and gating](../05-delivery/04-feature-flags-and-gating.md).

6. **Stop writing JSON.** `files` is `NOT NULL` with no default (`0000_init.sql`), so the phase 5 build must still write something, such as `{}`. Write the reverse backfill now and test it, because it is the only rollback this phase has.

7. **Contract.** Write migration `0004` to drop both columns. SQLite can do this with `ALTER TABLE ... DROP COLUMN` when the column is not part of a key or an index. Read the generated SQL first. If it is a table rebuild, its `DROP TABLE saved_code`, with foreign keys on, cascades into `saved_files` and deletes every file; [Databases for application engineers](../04-systems/07-databases-for-application-engineers.md) shows that trap. Write down how long you wait before this phase, and why the 90-day offline window does not decide it (events never name columns).

8. **Replay old-format events against each phase.** Build one list of fixture events and one runner that applies them through a given phase's server functions. Use phase 0 as the **oracle**: the result you trust. For every phase, and for every overlapping pair (phase N and phase N+1 writing to the same database file in turn), assert that reading through that phase's read path gives the same saved code as phase 0. The fixtures must include:

   | Fixture | What it checks |
   |---|---|
   | `code` with no `fileUpdatedAt` | Every file falls back to the row's `updatedAt` |
   | `code` with one older and one newer file | A per-file choice, not a whole-row choice |
   | Two copies with equal times and different lengths | The longer text wins, including text with emoji |
   | `codeDelete` at T, then `code` saved at T and at T − 1 | Both stay deleted; `<=` counts an equal time as deleted |
   | `code` saved at T + 1 after that delete | The newer save wins and ends the tombstone |
   | `PUT` body without `stepId` or `name` | Both stay unchanged |

## Acceptance criteria

- [ ] A phase plan with at least four deployable phases, each with a stated rollback and a per-version read and write table.
- [ ] The point of no return is marked, with the reason.
- [ ] Migrations for expand and contract exist, and the contract SQL was read and contains no table rebuild.
- [ ] Dual write updates JSON and rows in one transaction.
- [ ] The backfill runs in batches, saves its checkpoint in the same transaction as each batch, and gives identical results when run twice or restarted from any checkpoint.
- [ ] The verification script reports matching counts, zero orphans and zero checksum mismatches on a seeded database.
- [ ] Reads switch behind a flag that can be turned off without a build.
- [ ] Every fixture in step 8 passes against every phase and every overlapping pair, compared with phase 0.
- [ ] A test deletes a row while the backfill is part-way through and shows its files do not return.

## Stretch goals

- Simulate a crash mid-backfill: run the script in a child process, kill it between batches and inside a batch, restart it, and show the result equals an uninterrupted run.
- Measure the backfill's effect on a concurrent read workload: run a loop of reads during the backfill, record the 50th and 99th percentile latency with and without it, and choose the batch size and pause from that data.
- Add a per-file sync event behind the flag and show that old `code` events and the new event merge to the same result in any order.

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Phase plan | One migration that does everything | Four or more phases, each deployable | Per-version tables for every phase with the overlap rows filled in, and the point of no return marked with its reason |
| Compatibility | Old events tested only on the final phase | Old events replayed against every phase | Also replayed against every overlapping pair, compared with a phase 0 oracle |
| Backfill safety | One big transaction | Batched with a checkpoint | Idempotent, merge-aware on conflict, safe against deletes, sized from a measured batch |
| Rollback | "Redeploy the old build" for every phase | A rollback per phase | Each rollback tested, including the reverse backfill, with the point where a redeploy stops being enough |
| Verification | "It looked right" | Counts compared | Counts, orphans and a per-row checksum, plus shadow reads before the switch |
| Tests | Happy path only | A fixture for every event shape | Fixtures cover ties, emoji, equal-time deletes and a delete during the backfill |

## Reflection questions

1. Which phase was hardest to roll back, and could you have reordered the plan to make it easier?
2. In phase 4 the read path could instead read both stores and merge them, because the merge rule is commutative, associative and idempotent. What would that buy you, and what would it cost?
3. Where did the overlap between two running versions surprise you? Describe the sequence of writes.
4. Hoist runs one process against one SQLite file. Which phases would change with three server instances, or a second region? (Compare with [Exercise 18](18-design-sync-across-regions.md).)

Back to the [practice set](README.md) or the [Hoist engineering handbook](../README.md).
