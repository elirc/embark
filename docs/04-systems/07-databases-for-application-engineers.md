# Databases for application engineers

> **Reading time:** 20 minutes
> **Prerequisites:** [Data modelling and schema design](../02-design/02-data-modelling-and-schema-design.md), [Performance engineering](01-performance.md)
> **Summary:** Indexes, query plans, transactions, isolation and migration mechanics on a single database, using Hoist's SQLite schema and Drizzle setup.

Every signed-in learner's progress in Hoist lives in one SQLite file. The schema is in `lib/db/schema.ts`, the connection is opened in `lib/db/client.ts`, and almost every query the server runs is in `lib/progress/server.ts` and `lib/auth/accounts.ts`. The ORM (object-relational mapper, the library that turns TypeScript calls into SQL) is Drizzle, and the driver is `better-sqlite3`.

This chapter covers that one database on one machine. Table design and keys belong to [Data modelling and schema design](../02-design/02-data-modelling-and-schema-design.md), and multiple servers to [Data at scale](../08-system-design/03-data-at-scale.md). The question here: once the tables exist, what does the database do with your queries, and how do you keep it fast, correct and safe to change?

## What the database does for you

A database makes three promises that would be hard to keep in application code.

| Promise | What it means | Where Hoist relies on it |
|---|---|---|
| Durability | Once a write is committed, it survives a crash | A sync response tells the device which events were applied, and the device then forgets them |
| Constraints | Rules the database checks on every write, from every code path | Composite primary keys make sync upserts idempotent; `ON DELETE CASCADE` makes "delete account" one `DELETE` in `deleteUser` (`lib/auth/accounts.ts`) |
| Concurrency control | Many readers and writers see a consistent state | Readers keep working while a sync writes |

**Durability** depends on settings. SQLite's `synchronous` setting decides how often it forces data to disk. `lib/db/client.ts` does not set it, so a connection from `openDb` reads back `1` (NORMAL) once the WAL file is open (WAL is explained below; `better-sqlite3` is built with `SQLITE_DEFAULT_WAL_SYNCHRONOUS=1`, and a fresh file reports `2` until its first statement runs). At NORMAL a commit survives the Node process crashing, but a power cut or operating system crash can lose the last few commits. `FULL` forces every commit to disk. In a scratch file, 1,000 single-statement inserts took about 145 ms at NORMAL and about 750 ms at FULL. This matters in one place in Hoist: after a sync response the device drops its queued events, so a commit lost to a power cut is lost for good. For learner progress that is a reasonable risk; for payments it would not be. Make that choice on purpose.

**Constraints** are only as strong as what the database can see. Drizzle's `enum` option on `completions.item_type` is a TypeScript type, not a database rule (`DECISIONS.md`: "TypeScript enum only; SQLite has no CHECK"), so a script writing raw SQL is not checked at all. **Concurrency control** is the subject of the isolation section.

## Indexes

An **index** is a second copy of some columns, kept sorted, with a pointer back to the full row. It lets the database find rows without reading the whole table.

### The B-tree intuition

SQLite stores tables and indexes as **B-trees**: trees of fixed-size pages (4,096 bytes each in Hoist's database). Leaf pages hold the sorted entries. Pages above them hold just enough of each key to say which child to visit next. Each page has many children, so the tree is wide and shallow.

To find an entry, SQLite reads the root page, picks a child, reads that, and so on down to a leaf. The number of page reads is the depth of the tree. At the leaf it can walk forward through neighbouring entries in order, which makes a range such as "due on or before today" cheap.

### A rough estimate: how deep is the tree?

Take the composite index `review_cards_due_idx` on `(user_id, due_on)`. Estimate one entry's size:

- `user_id` is a random UUID: 36 bytes.
- `due_on` is a `YYYY-MM-DD` string: 10 bytes.
- The pointer back to the row (the row id) plus per-entry overhead: about 10 bytes.
- Total: about **56 bytes** per entry.

A 4,096-byte page holds at most 4,096 ÷ 56 ≈ **73** entries. Pages are rarely full, so assume about **60**.

How many levels does a million entries need? 60 × 60 × 60 = 216,000: too few. 60 × 60 × 60 × 60 ≈ 13,000,000: enough. So **four levels**, or four page reads to reach any learner's cards out of a million.

Now check it. A scratch database built from Hoist's real migrations and filled with 1,000,000 synthetic cards (5,000 learners × 200 cards) reports through SQLite's `dbstat` table that `review_cards_due_idx` has about 15,300 pages for 1,000,000 entries, 65 per page, 4 levels deep. The estimate holds. The table itself took about 20,000 pages. Reading four pages instead of twenty thousand is the whole point of an index.

### Hoist's real indexes

Some indexes in `lib/db/schema.ts` are declared by name. Others come for free: SQLite builds an index for every unique constraint, and for every primary key that is not a single integer column. `drizzle/0000_init.sql` shows the named ones.

| Index | Columns | Where it comes from | Query that uses it |
|---|---|---|---|
| `sessions_user_idx` | `user_id` | `index(...)` in schema | `createSession` deletes a learner's expired sessions; `deleteUserSessions` signs a learner out everywhere |
| `review_cards_due_idx` | `user_id, due_on` | `index(...)` in schema | `loadProgress` (by `user_id` only, see below) |
| `password_resets_user_idx` | `user_id` | `index(...)` in schema | `invalidateResetTokens` |
| `users_email_unique` | `email` | `.unique()` on the column | `findUserByEmail` at log-in |
| `certificates_user_track_idx` | `user_id, track` | `uniqueIndex(...)` in schema | `listCertificates`; also stops a second certificate for the same track |
| `sqlite_autoindex_completions_1` | `user_id, item_type, item_id` | The composite primary key | `loadProgress`; every completion upsert |

### Why column order matters

An index on `(user_id, due_on)` is sorted by `user_id` first, and by `due_on` only within each learner: all of learner A's cards in date order, then all of learner B's.

For "cards due today for this learner" (`user_id = ? AND due_on <= ?`), SQLite jumps to that learner's first entry and walks forward until the date passes today; every entry it reads is one it wants. Reverse the order to `(due_on, user_id)` and every learner's due cards are mixed together by date. Finding one learner's would mean reading thousands of others', so the planner ignores that index for this query.

The rule: columns tested with `=` first, then the one column tested with a range or used for sorting. An index can serve any **leftmost prefix** of its columns. That is why the completions primary key on `(user_id, item_type, item_id)` also serves `WHERE user_id = ?` in `loadProgress`, but cannot help a query on `item_id` alone.

### Unique constraints are indexes too

To reject a duplicate, SQLite must find an existing key fast, so every unique constraint builds an index and the lookup comes free. `maybeIssueCertificates` in `lib/progress/certificates.ts` inserts with `.onConflictDoNothing()`, and `certificates_user_track_idx` makes a second certificate for one track impossible even if two requests race. `listCertificates` reads through the same index by `user_id`.

### What indexes cost

Every index is another B-tree to update on every insert, every delete, and every update that touches its columns. In the scratch database, `review_cards_due_idx` took about 63 MB per million cards, or 63 bytes a card. In two runs on a busy laptop, inserting 400,000 cards in random order took between 1.4 and 2 times as long with the index as without it. The absolute times varied a lot between runs; the direction did not.

Here is an honest finding. No server query in Hoist filters `review_cards` by `due_on` today. The due list is computed on the device, in `lib/progress/review.ts`, and `loadProgress` reads cards by `user_id`, which the primary key already serves. The due index pays its write cost for a query the server does not yet run.

The trade-off to choose for Hoist: keep it, and write down why. Cards are written rarely (once per finished lesson and per review answer), so the extra write cost is invisible next to a network round trip, and any future server-side "how many cards are due" query needs exactly this index. Record that in `DECISIONS.md`, and drop the index if no such query arrives within a few releases. An index without a query is a cost with no benefit.

## Reading a query plan

You do not have to guess whether a query uses an index. Put `EXPLAIN QUERY PLAN` in front of it and SQLite shows its **query plan**: which table it reads, through which index, in what order.

| Phrase in the plan | What it means | Is it a problem? |
|---|---|---|
| `SCAN t` | Read every row of the table | On a large table in a request path, yes |
| `SEARCH t USING INDEX i (a=?)` | Jump into index `i`, then fetch matching rows from the table | Usually fine |
| `USING COVERING INDEX i` | Every column the query needs is in the index, so the table is never read | The best case |
| `USE TEMP B-TREE FOR ORDER BY` | Sort the results in a temporary structure | Fine for small results, costly for large ones |

### A worked example from `loadProgress`

`loadProgress` in `lib/progress/server.ts` runs one `select` per table. Here is the review cards one:

```ts
db.select().from(reviewCards).where(eq(reviewCards.userId, userId)).all()
```

To see the SQL Drizzle sends, call `.toSQL()` instead of `.all()`:

```sql
select "user_id", "card_id", "box", "due_on", "last_result", "lesson_id", "kind",
       "last_reviewed_at"
from "review_cards" where "review_cards"."user_id" = ?
```

Against a database built from the three migrations in `drizzle/`, the plan is:

```text
SEARCH review_cards USING INDEX review_cards_due_idx (user_id=?)
```

`SEARCH`, not `SCAN`: good. The planner used `review_cards_due_idx` for its leftmost column, though the primary key index would do as well. Without statistics (collected by SQLite's `ANALYZE` command) the choice between similar indexes follows the planner's own rules, so do not depend on which it picks.

The plan is not `COVERING`, because the query asks for every column and the index holds two. Compare a count of due cards:

```sql
select count(*) from review_cards where user_id = ? and due_on <= ?
```

```text
SEARCH review_cards USING COVERING INDEX review_cards_due_idx (user_id=? AND due_on<?)
```

Both conditions are answered inside the index; the table is never touched. (SQLite prints the upper bound as `due_on<?` for both `<` and `<=`.) In the million-card scratch database this took about 0.01 ms, against about 0.13 ms to fetch the full rows of one learner's due cards.

Now break it. Drop `review_cards_due_idx` and plan "due today, sorted by date" again:

```text
SEARCH review_cards USING INDEX sqlite_autoindex_review_cards_1 (user_id=?)
USE TEMP B-TREE FOR ORDER BY
```

It still finds the learner through the primary key, but checks all of that learner's cards and sorts them. With 200 cards per learner that took about 0.18 ms instead of 0.13 ms: barely different. A query with no usable leading column suffers far more. "Due cards for all learners" is a `SCAN`, and took between about 160 and 360 ms across runs.

One join is worth knowing. `validateSession` in `lib/auth/accounts.ts` runs on almost every signed-in request, and plans as one search per table, so confirm it stays that way:

```text
SEARCH sessions USING INDEX sqlite_autoindex_sessions_1 (id=?)
SEARCH users USING INDEX sqlite_autoindex_users_1 (id=?)
```

## N+1 queries and how ORMs hide them

An **N+1 query** pattern is one query to fetch a list, then one more query for each item in it. Ten certificates, eleven queries.

Across a network each query costs a round trip of a millisecond or more, so N+1 is a classic cause of slow pages. SQLite runs inside the Node process, so a query is a function call; a primary key lookup in the scratch database took about 10 microseconds. N+1 is cheaper here, but not free, and writes change the picture (see the next section).

Hoist mostly avoids it. `loadProgress` runs six queries, one per table, however many rows the learner has, and `maybeIssueCertificates` loads existing certificates once into a `Set` before looping over tracks.

Many ORMs hide N+1 behind **lazy loading**: reading `user.certificates` quietly runs a query. Drizzle's core query builder, used throughout Hoist, runs exactly the statement you wrote; its relational API (`db.query`) needs `relations(...)` definitions, and `lib/db/schema.ts` has none.

In Drizzle code, N+1 hides behind function names instead. In `applySync`, each `codeDelete` event calls `deleteCodeRow`, which runs a `DELETE` and then calls `recordCodeDeletion`, which runs `getCodeDeletion` (a `SELECT`) and an upsert. Three statements per event, none visible at the call site. A device that deleted 50 snippets offline causes 150 statements.

To see what a request really does, turn on logging: `drizzle(sqlite, { schema, logger: true })` prints every statement Drizzle sends, and `better-sqlite3` accepts a `verbose` function that receives every statement. If the count for one request grows with the data, you have found an N+1.

## Transactions

A **transaction** groups statements so they take effect together or not at all. That property is **atomicity**: if anything inside fails, the database rolls back every change since the transaction began.

`saveProgressDiff` in `lib/progress/server.ts` wraps its upserts across six tables in `db.transaction((tx) => { ... })`. A sync writes every changed completion, code file, activity day, reveal, review card and achievement, or none of them. Without it, two things go wrong.

**Partial state.** If the process died after writing completions but before `activity_days`, the learner would have a finished lesson with no activity for that day. Hoist happens to recover, because the device resends events that got no response and the merge in `lib/progress/merge.ts` is idempotent. Most systems have no such safety net.

**Speed.** Outside a transaction, each statement is its own transaction and pays the full cost of a commit: writing a commit record to the log and taking and releasing the write lock. In a scratch file with Hoist's settings, 1,000 inserts as separate statements took about 145 ms; inside one transaction, about 9 ms. A guest snapshot merge at sign-in can write hundreds of rows, so this is a large part of why sign-in is quick.

### A gap worth reviewing

Not every write in `applySync` is inside that transaction. `deleteCodeRow` deletes the `saved_code` row and then records a tombstone in `code_deletions`, as separate statements with no transaction around them. If the process died between them, another device still holding the code would sync it back: the exact bug tombstones exist to fix. The window is tiny, but real.

The fix is to run all of `applySync`'s writes in one transaction. `better-sqlite3` transactions nest: one started inside another becomes a **savepoint**, a marker that can be rolled back to on its own. Drizzle's `db.transaction` calls `better-sqlite3`'s `transaction` directly (`node_modules/drizzle-orm/better-sqlite3/session.js`), so the nesting carries through.

*Illustrative sketch, not code from the repository.*

```ts
// In app/api/progress/sync/route.ts: one transaction around the whole sync.
const result = db.transaction(() =>
  applySync(db, userId, body.data, {
    index,
    afterWrite: (data) => maybeIssueCertificates(userId, { index, db, data }),
  }),
);
```

One rule comes with this: the function passed to a `better-sqlite3` transaction must be synchronous. If it returns a promise, `better-sqlite3` throws "Transaction function cannot return a promise". Read the request body first, then do all the database work in one synchronous block, as the sync route already does.

## Isolation and SQLite's model

**Isolation** is how much one transaction can see of another running at the same time. Weak isolation allows **anomalies**: results that could not happen if the transactions ran one after the other.

| Anomaly | In plain words | A Hoist-shaped example | Possible in SQLite? |
|---|---|---|---|
| Dirty read | You read a change that is later rolled back | A progress page shows XP from a sync that then fails | No |
| Lost update | Two read-modify-writes run at once, and the second overwrites the first | Two syncs for one learner both read, both merge, and the later write drops the earlier one's rows | Not inside one transaction; yes if the read happens before the transaction starts |
| Write skew | Two transactions each check a rule, then each write a different row, and together they break the rule | A made-up "at most 20 named snippets" rule: two devices each count 19 and each add one | Not inside one transaction; same caveat |

SQLite's model is simple. Any number of connections may read at once, but **only one may write at a time**, for the whole file. So transactions on one SQLite database are **serialisable**: the result always matches some order of running them one at a time. The strongest isolation level comes free, because there is no concurrent writing to isolate.

`lib/db/client.ts` sets two options on every connection:

- `journal_mode = WAL`. **Write-ahead logging** appends changes to a separate file, `hoist.db-wal`, while readers keep reading the last committed state, so readers and the writer do not block each other. A second writer waits up to `better-sqlite3`'s default busy timeout of 5,000 ms, then fails with `SQLITE_BUSY`.
- `foreign_keys = ON`. SQLite leaves foreign key checks off by default, and the setting belongs to the connection, not the file. A tool that opens `hoist.db` without it will delete a user and leave their completions behind, because the cascade never fires.

The caveat in the table matters for Hoist: `applySync` reads with `loadProgress` before `saveProgressDiff` starts its transaction. In one Node process this is safe, because `better-sqlite3` is **synchronous**: each query blocks the thread until it finishes, so no other request can run between the read and the write. With two processes on one file, the lost update becomes possible. [Concurrency and race conditions](../01-foundations/06-concurrency-and-race-conditions.md) works through that case and its fix.

The synchronous design has a cost too. While a query runs, the whole Node process waits, including requests that never touch the database ([Mental models of the JavaScript runtime](../01-foundations/04-the-javascript-runtime.md) explains why). The million-card `SCAN` took up to a third of a second, in which no page would render and no API call would be answered. With this driver a slow query is a stalled server, which is the strongest reason to read query plans.

## Migration mechanics

A **migration** is a script that changes the schema from one version to the next. Hoist keeps them in `drizzle/`:

| File | What it does |
|---|---|
| `0000_init.sql` | Creates the first nine tables and their indexes |
| `0001_progress_sync.sql` | Adds the `reveals` table and new columns to `activity_days`, `review_cards` and `saved_code` |
| `0002_code_deletions.sql` | Adds the `code_deletions` tombstone table |
| `meta/_journal.json` | Lists each migration with an index, a tag and a `when` timestamp in milliseconds |
| `meta/000N_snapshot.json` | The full schema after each migration, which `drizzle-kit` compares against |

You change `lib/db/schema.ts` and run `npm run db:generate`, as the header of `schema.ts` says. `drizzle-kit` compares the schema with the last snapshot and writes the difference as a new SQL file.

### How they are applied

`openDb` in `lib/db/client.ts` calls Drizzle's `migrate` every time it opens a database. The code in `node_modules/drizzle-orm/sqlite-core/dialect.js` shows what that does:

1. Create a `__drizzle_migrations` table if it is missing, with a hash and a `created_at` per applied migration.
2. Read the newest `created_at`.
3. Inside one `BEGIN` ... `COMMIT`, run every migration whose journal `when` is later than that, split on the `--> statement-breakpoint` markers.
4. Roll everything back if any statement fails.

Because `openDb(":memory:")` also migrates, unit tests that open a database (for example `tests/unit/sync-client.test.ts`) run all three migrations, so a broken one fails the suite before it reaches real data.

Step 3 has a trap: migrations are chosen by timestamp, not by name. If two branches each generate a migration and the one generated first is applied second, its `when` is older than the newest applied one, so it is **skipped without an error**. After rebasing onto a branch that added a migration, delete your generated file and generate it again.

### Changes SQLite cannot make in place

SQLite's `ALTER TABLE` can add a column, rename a table or column, and drop a column in simple cases. It cannot change a column's type, nullability or default, or change a key. Notice how `0001_progress_sync.sql` adds `items integer DEFAULT 0 NOT NULL`: a new `NOT NULL` column needs a default.

For anything else, `drizzle-kit` generates a **table rebuild**: create `__new_users`, copy the rows across, drop `users`, rename `__new_users` to `users`, all wrapped in `PRAGMA foreign_keys=OFF` and `PRAGMA foreign_keys=ON`.

Here is the trap. SQLite ignores a change to `foreign_keys` inside a transaction, the migrator runs inside one, and `openDb` has already turned foreign keys on. So `DROP TABLE users` deletes every user, and `ON DELETE CASCADE` deletes their child rows. In a scratch database from Hoist's migrations, with one user and one completion, that rebuild pattern inside `BEGIN` ... `COMMIT` left **zero** completions.

Review generated SQL like any other code, and look hardest at:

- Any `DROP TABLE` on a table others reference. For Hoist, that is `users`. Write that migration by hand and test it on a copy of real data.
- Any new `NOT NULL` column: does the default make sense for existing rows?
- Any new index on a large table: building it reads the whole table and blocks writers meanwhile.

## Operational basics

**Where the file is.** `DB_PATH` in `lib/db/client.ts` is `HOIST_DB_PATH` if set, otherwise `data/hoist.db`. The README lists the others: Playwright's own dev server uses `data/e2e.db`, CI `data/ci.db`, and `npm run perf` `data/perf.db`. All are git-ignored, and `npm run clean:data` removes the test ones.

**Backups.** In WAL mode a database is three files: `hoist.db`, `hoist.db-wal` and `hoist.db-shm`. Recent commits may live only in the `-wal` file until a **checkpoint** copies them into the main file, which SQLite does every 1,000 pages of log (about 4 MB). Copying the files of a running server can miss commits or catch them at different moments. Take a consistent copy with `VACUUM INTO 'backup.db'` or `better-sqlite3`'s `db.backup(path)`, or stop the server first. A folder synced by a cloud file client copies the three files separately, so it is not a backup.

**File size and VACUUM.** The file's size is its page count times 4,096 bytes. Deleting rows does not shrink it; freed pages go on a free list (`PRAGMA freelist_count`) and are reused. `VACUUM` rebuilds the file without them, but rewrites everything, needs up to twice the disk space, and blocks writers while it runs. Run it in quiet hours after large deletes, not on a timer.

**What grows.** Each spaced-review answer adds a completion row with an id of the form `cardId@day` (`answerCard` in `lib/progress/review.ts`). Estimate the growth:

- A review session holds up to 15 cards (`DEFAULT_SESSION_SIZE` in the same file).
- A learner who reviews every day: 15 × 365 = **5,475** rows a year.
- In a scratch database, review completion rows with realistic ids took about **250 bytes** each, counting the table and its primary key index.
- 5,475 × 250 ≈ **1.4 MB** per daily reviewer per year.
- 10,000 daily reviewers: about **14 GB** a year.

The deck is bounded: 455 quiz questions and 93 predict exercises across 91 lessons, so at most 548 cards per learner. The review log is not. The trade-off to choose for Hoist today: keep one file, since even tens of gigabytes is within SQLite's range, and take a nightly `VACUUM INTO` copy. Watch the size of `completions` alongside the metrics in [Observability](06-observability.md). If it grows as estimated, the review log is the first candidate for a summary table, long before a second database.

## Key takeaways

- An index is a sorted B-tree: four page reads find one learner's cards among a million. Put `=` columns first and the range or sort column last; any leftmost prefix of an index is usable.
- Every index costs space and write time (about 63 bytes a card for `review_cards_due_idx`, and noticeably slower inserts), so each one should name the query it serves.
- Read `EXPLAIN QUERY PLAN` before you trust a query: `SEARCH` and `COVERING INDEX` are good, a `SCAN` on a large table in a request path is not, and with a synchronous driver a slow query stalls the whole process.
- Transactions give atomicity and, in SQLite, much faster batched writes; keep them synchronous, and do the reads that decide the writes inside them.
- Review generated migrations: they are applied by timestamp, and a SQLite rebuild of `users` inside the migrator's transaction cascades deletes into every child table.

## Try it

Work on a copy, never on `data/hoist.db` itself. Save this helper outside the repository (for example as `~/db-lab.cjs`). It is an illustrative sketch to adapt, not part of the codebase.

```js
// Run from the Hoist repo root so better-sqlite3 resolves from its node_modules.
//   node ~/db-lab.cjs copy <live.db> <copy.db>
//   node ~/db-lab.cjs plan <copy.db> "<sql>"
//   node ~/db-lab.cjs exec <copy.db> "<sql>"
const { createRequire } = require("node:module");
const Database = createRequire(`${process.cwd()}/package.json`)("better-sqlite3");
const [mode, file, arg] = process.argv.slice(2);

if (mode === "copy") {
  // A consistent snapshot, even while the dev server is writing.
  new Database(file, { readonly: true }).exec(`VACUUM INTO '${arg}'`);
} else if (mode === "plan") {
  const db = new Database(file, { readonly: true });
  const params = Array(arg.split("?").length - 1).fill("x");
  for (const row of db.prepare(`EXPLAIN QUERY PLAN ${arg}`).all(...params)) {
    console.log(row.detail);
  }
} else if (mode === "exec") {
  new Database(file).exec(arg);
}
```

1. Start the dev server once so `data/hoist.db` exists, sign up, and finish a lesson.
2. Copy it: `node ~/db-lab.cjs copy data/hoist.db data/lab.db`. The `data/*.db` pattern in `.gitignore` keeps the copy out of git.
3. Plan three real queries and write down each result: the review cards `select` in `loadProgress` (get its SQL with `.toSQL()`), the session join in `validateSession`, and the expired-session delete in `createSession`, which is `delete from sessions where user_id = ? and expires_at < ?`.
4. Drop one index: `node ~/db-lab.cjs exec data/lab.db "DROP INDEX sessions_user_idx"`. Plan all three again.
5. Write down what changed and why, and estimate what the changed query would cost with 100,000 rows in `sessions`. Then delete `data/lab.db`.

## Senior signals

- They attach `EXPLAIN QUERY PLAN` output, before and after, to any pull request that adds a query or an index, and can name the query each index exists for.
- They read every generated migration line by line, and write rebuilds of referenced tables by hand, tested against a copy of real data.
- They keep transactions short and synchronous, put the reads that decide a write inside the same transaction, and know which writes in their code path still run outside one.

---

Next: [Build systems and bundling](08-build-systems-and-bundling.md)
