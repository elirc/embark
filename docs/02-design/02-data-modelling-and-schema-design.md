# Data modelling and schema design

> **Reading time:** 14 minutes
> **Prerequisites:** [Designing for change](01-designing-for-change.md)
> **Summary:** A schema is a set of promises about what your data means, and choosing keys, constraints, timestamps and merge rules carefully is what lets sync, deletion and migrations stay boring.

## Data outlives code

You can rewrite a React component in an afternoon. Data written by real users stays around for years, and every future version of the code has to read it. That makes the schema one of the hardest things to change in a system, which is exactly why it deserves the most thought up front (see [Designing for change](01-designing-for-change.md) on irreversible decisions).

Hoist's spec lists nine tables in section 7. They are small, but they contain most of the interesting modelling questions you will meet in a typical web product: identity, secrets, events, aggregates, JSON blobs, dates, deletion and public identifiers. They also have an unusual twist. The guest store in the learner's browser holds the same shapes as the server tables, under a local user id, so that signing up can merge the two "row by row". That one sentence forces a lot of careful thinking, and this chapter works through it.

| Table | What it represents |
|---|---|
| `users` | An account: email, password hash, display name, plan, settings |
| `sessions` | A logged-in browser |
| `password_resets` | A pending single-use reset token |
| `completions` | The fact that a user finished an item, with XP earned |
| `saved_code` | The learner's current files for a project, exercise, challenge or snippet |
| `review_cards` | Spaced review state for one card |
| `activity_days` | Minutes and XP per day, for streaks and the activity grid |
| `achievements` | An achievement earned at a time |
| `certificates` | A certificate issued for a track, with a public id |

## Entities and events

Start by sorting each table into one of two kinds.

An entity is a thing with identity that changes over time. A user changes their display name and is still the same user. `users`, `sessions` and `saved_code` are entities.

An event is a fact about something that happened at a point in time. It does not change. "Ada completed the task `pen-move-1` with 10 XP on 1 October" is an event. `achievements` and `certificates` are close to pure events.

Some tables sit in between. `completions` records a fact, but the unique constraint means it holds one row per item, so a later, better attempt updates the XP. `activity_days` is an aggregate: a running total built from many events. `review_cards` is state derived from a history of answers that the schema does not keep.

Why does the label matter? Because events merge easily (you take the union) while entities need a conflict rule (whose version wins?). Aggregates are the trickiest, because combining two totals is easy to get wrong in a way that double counts. Knowing which kind you have tells you which merge problem you are solving.

## Natural and surrogate keys

A surrogate key is an id with no meaning outside the database, such as a random UUID. A natural key is built from data that already identifies the row in the real world, such as an email address or a `(user, item)` pair.

`users.id` is a surrogate key, and `email` is unique but is not the primary key. That is the right call, because emails change, and you do not want a change of email to rewrite foreign keys in seven other tables.

`completions` has no id column at all in the spec. Its identity is the natural key `(user_id, item_type, item_id)`. That is also right, because the whole point of the table is that a user completes an item at most once. Content items use slugs and ids from the content files as their natural keys, which creates an obligation: a content id must never be renamed once learners have progress against it, or that progress silently detaches. The content validator is a good place to enforce that, for example by comparing ids against a checked-in list of published ids.

## The unique constraint that makes sync safe

The unique constraint on `completions (user_id, item_type, item_id)` is doing much more than preventing duplicates. It makes writes idempotent. An operation is idempotent when doing it twice has the same effect as doing it once.

Hoist's signed-in sync uses an offline queue that replays in order. Networks fail halfway through requests, so the same batch will sometimes be sent twice. With the unique constraint, every completion becomes an upsert:

```sql
CREATE TABLE completions (
  user_id           TEXT    NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_type         TEXT    NOT NULL,
  item_id           TEXT    NOT NULL,
  xp                INTEGER NOT NULL,
  solution_revealed INTEGER NOT NULL DEFAULT 0,
  completed_at      TEXT    NOT NULL,
  PRIMARY KEY (user_id, item_type, item_id)
);

INSERT INTO completions (user_id, item_type, item_id, xp, solution_revealed, completed_at)
VALUES (?, ?, ?, ?, ?, ?)
ON CONFLICT (user_id, item_type, item_id) DO UPDATE SET
  xp = max(xp, excluded.xp),
  solution_revealed = max(solution_revealed, excluded.solution_revealed),
  completed_at = min(completed_at, excluded.completed_at);
```

Replay that statement any number of times and the row ends up the same. Without the constraint, a retry would insert a second row, the XP total would double, and you would be writing deduplication code forever. A constraint in the database is stronger than a check in application code, because it holds for every code path, including the ones you have not written yet.

## Storing the token hash, not the token

`password_resets` stores `token_hash`, not the token. The reasoning is the same as for passwords: if someone gets a copy of the database, from a backup or a leaked file, they should not be able to use what they find. A raw reset token in the table would let them reset any pending account.

The flow is: generate a long random token, email the raw token in the link (through the `Mailer` interface), store only its hash with `expires_at`, and on confirmation hash the submitted token and look it up. Set `used_at` when it is consumed, so it is single-use.

One subtle point: passwords need a slow hash such as argon2id because people choose guessable passwords. A reset token is random and long, so a fast hash such as SHA-256 is enough, and it lets you look up the row by hash directly. Knowing why each choice is made matters more than memorizing which hash goes where. [Security fundamentals for web engineers](../04-systems/02-web-security-fundamentals.md) covers the wider picture.

## JSON columns: when they help and when they hurt

Two columns hold JSON: `users.settings` and `saved_code.files`.

JSON is a good fit when the data is always read and written as a whole, is never filtered or joined on, and its shape is owned by the application. Settings fit perfectly: theme, font size, tab width, key bindings, reduced motion, daily goal. You load them all at once, you never query "all users with Vim bindings", and adding a new setting should not need a migration. Validate settings with a Zod schema on every read and write, and fill in defaults for missing keys, so old rows keep working when you add a field.

JSON is a poor fit when you need to query inside it, enforce constraints on it, or merge parts of it independently. That last point bites `saved_code.files`, as the merge section below shows.

A rule of thumb: if you find yourself writing SQL that reaches into a JSON field in a `WHERE` clause, or wanting a foreign key from inside it, the data wants to be its own column or table.

## Timestamps and time zones: store what you mean

There are two different things people call "a date".

An instant is a single point in time, the same everywhere on Earth. `created_at`, `expires_at`, `completed_at` and `earned_at` are instants. Store them in UTC, either as integers (milliseconds since the epoch) or as ISO 8601 strings ending in `Z`. Pick one format and use it everywhere, so that string comparison and sorting behave.

A calendar date is a day on someone's calendar, with no time attached. `activity_days.day` is a calendar date, and the spec says a day counts toward the streak in the learner's local time zone. So the right value is `2026-10-01` as the learner's own clock saw it, computed on the client when the activity happens. If you instead store a UTC instant and convert later, a learner in a time zone far from UTC who practices late in the evening will see activity land on the wrong day, and their streak will break for no reason they can see. `review_cards.due_on` is also a calendar date, for the same reason.

Store what you mean. If the business rule is about the learner's day, store the learner's day.

## Deletion: "delete account with all data"

The spec requires `DELETE /api/account` to remove the account with all its data. The simplest reliable way is to declare every `user_id` foreign key with `ON DELETE CASCADE`, so deleting the `users` row removes sessions, resets, completions, saved code, review cards, activity, achievements and certificates in one statement.

Two practical notes. SQLite only enforces foreign keys when `PRAGMA foreign_keys = ON` is set on the connection, so make that part of opening the database and test it. And write a test that creates a user with rows in every table, deletes the account, and asserts that no table has rows for that id. That test will catch the day someone adds a tenth table and forgets the cascade.

Deleting a user also deletes their certificates, which means any shared certificate link stops working. That is the honest meaning of "all data", and the privacy page should say so.

## Public ids and internal ids

`certificates.id` is marked public. It appears in `/certificates/[id]` and on a printed page. A public id should be random and long enough that nobody can guess another one, and it should not reveal how many certificates exist. A sequential integer fails both tests: anyone can walk `1, 2, 3` and read other learners' names.

Some teams keep two ids: an internal integer for joins and a random public id for URLs. With a table this small, one random public id is enough. What matters is that once a public id is printed, it never changes.

## Migrations with Drizzle, and expand/contract

Drizzle lets you define the schema in TypeScript and generate SQL migration files from changes to it. Check those files into the repo and review the generated SQL like any other code. Generated does not mean correct, especially for SQLite, where some column changes require rebuilding the table.

For changes to data that is already in use, use the expand/contract pattern:

1. **Expand.** Add the new column or table, nullable or with a default. Old code keeps working.
2. **Write both.** Ship code that writes the old and new shapes.
3. **Backfill.** Fill the new shape for existing rows.
4. **Switch reads.** Ship code that reads the new shape.
5. **Contract.** Stop writing the old shape, then drop it in a later release.

Hoist runs one server with one SQLite file, so you might think you can skip the middle steps. You cannot, because there are other writers: browsers holding old guest data in IndexedDB, tabs still running last week's JavaScript, and offline queues that will replay old-format events tomorrow. The sync endpoint and the guest store need the same discipline as the database. Give the guest store a schema version and migrate it on load.

## The guest store and the merge

The guest store uses the same row shapes as the server, keyed by a local user id such as `local:` followed by a random UUID. On sign-up or log-in, the client sends the guest rows, the server merges them into the account and returns the merged state. The spec's rules are: union of completions, highest XP per item, most recently edited code per file.

Turn those rules into a data-modelling exercise and several questions appear.

**Completions.** Union by natural key, keep the max XP. What about `solution_revealed`? Make it sticky: once true on either side, true in the result. It records a fact that happened, and OR-ing it is commutative and idempotent. For `completed_at`, keep the earliest.

**Saved code.** "Most recently edited code per file" needs a timestamp per file, but `saved_code` has one `updated_at` per row, and `files` is a JSON blob. If you keep the schema as written, the best you can do is "most recently edited row wins", which can throw away a newer file edited on the other side. To honor the rule, either store `{ source, updatedAt }` per file inside the JSON, or move files into their own table keyed by `(user_id, scope, scope_id, path)`. Either change is a good candidate for a `DECISIONS.md` entry.

**Review cards.** There is no timestamp of the last review, so "latest wins" is not available. A safe choice is to keep the card in the lower box with the earlier `due_on`, so the learner sees it sooner rather than never. Better still, add `last_reviewed_at` before launch.

**Activity days.** Adding minutes from both sides seems natural, but addition is not idempotent: run the merge twice and the totals double. Taking the max per day is idempotent and slightly undercounts in a rare case. That trade is usually worth it.

Here is a sketch of the completion and file merges.

*Illustrative sketch, not code from the repository.*

```ts
type Completion = {
  itemType: string; itemId: string; xp: number;
  solutionRevealed: boolean; completedAt: string; // UTC ISO, ends in "Z"
};
type SavedFile = { source: string; updatedAt: number };

const keyOf = (c: Completion): string => `${c.itemType}:${c.itemId}`;

export function mergeCompletions(a: Completion[], b: Completion[]): Completion[] {
  const byKey = new Map<string, Completion>();
  for (const c of [...a, ...b]) {
    const prev = byKey.get(keyOf(c));
    byKey.set(keyOf(c), prev === undefined ? c : {
      ...prev,
      xp: Math.max(prev.xp, c.xp),
      solutionRevealed: prev.solutionRevealed || c.solutionRevealed,
      completedAt: prev.completedAt < c.completedAt ? prev.completedAt : c.completedAt,
    });
  }
  return [...byKey.values()].sort((x, y) => keyOf(x).localeCompare(keyOf(y)));
}

export function mergeFiles(
  a: Record<string, SavedFile>, b: Record<string, SavedFile>,
): Record<string, SavedFile> {
  const out: Record<string, SavedFile> = { ...a };
  for (const [path, file] of Object.entries(b)) {
    const mine = out[path];
    const newer = mine === undefined || file.updatedAt > mine.updatedAt ||
      (file.updatedAt === mine.updatedAt && file.source > mine.source);
    if (newer) out[path] = file;
  }
  return out;
}
```

Notice the tie-break on equal timestamps. Without it, `merge(a, b)` and `merge(b, a)` could differ. A good merge is commutative (order of arguments does not matter), associative (grouping does not matter) and idempotent (merging the same data twice changes nothing). Those three properties are exactly what property-based tests check well, as [TDD and property-based thinking](../03-quality/02-tdd-and-property-thinking.md) explains. The sync side of this story continues in [State management and local-first sync](04-state-management-and-local-first-sync.md).

## Key takeaways

- Sort tables into entities, events and aggregates first; each kind has a different merge problem.
- Use constraints in the database, such as the unique key on completions, to make retries and syncs idempotent by construction.
- Store secrets as hashes, instants in UTC, and calendar dates as dates in the learner's own time zone. Store what you mean.
- Use JSON columns for data read and written as a whole; move data into columns or tables when you need to query, constrain or merge its parts.
- Change live data with expand/contract, and remember that browsers, old tabs and offline queues are writers too.

## Try it

Write down the merge rule for every one of the nine tables, including the ones guests never create (such as `certificates`). For each rule, state whether it is commutative, associative and idempotent, and if not, change it until it is. Then implement `mergeCompletions` and `mergeFiles` and test those three properties with generated inputs. [Exercise 8: Design the guest merge and property-test it](../07-practice/08-guest-merge-property-tests.md) walks through this step by step.

## Senior signals

- They ask "what happens if this request is sent twice?" for every write path, and answer it with a database constraint rather than a code comment.
- They spot that a rule like "latest per file" needs a timestamp at the same granularity, and raise the schema change before the code is written.
- They write the account-deletion test that checks every table, and they add migrations in expand/contract steps even when a one-shot change looks simpler.

---

Next: [API design and versioned protocols](03-api-design-and-versioned-protocols.md)
