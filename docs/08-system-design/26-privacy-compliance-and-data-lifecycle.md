# Privacy, compliance and the data lifecycle by design

> **Reading time:** 18 minutes
> **Prerequisites:** [Security and multi-tenancy at scale](11-security-and-multi-tenancy.md), [Data modelling and schema design](../02-design/02-data-modelling-and-schema-design.md), [Data pipelines and analytics](20-data-pipelines-and-analytics.md), [Multi-region and geo-distribution](15-multi-region-and-geo-distribution.md)
> **Summary:** Privacy as a system design constraint: turning principles into testable requirements, a data inventory, retention as code, deletion that reaches every copy, export, audit trails and regional law as an input to architecture.

Most engineers meet privacy as a page of legal text written near launch. The page makes promises such as "we delete your data when you ask", and the system either keeps them or does not. Whether it can was decided months earlier, when someone chose where logs go, how long backups live, and whether a new table cascades on delete.

This chapter argues one thing: **privacy obligations are system requirements, and they apply to every copy of the data.** If you design for them from the first table, they cost little. If you add them later, some become impossible, because you no longer know where all the copies are.

Two limits before you start. First, this is not legal advice. Laws differ by country and change over time. This chapter names them only in general terms, such as "data protection laws like the EU's GDPR", and it never claims that Hoist complies with any of them. Second, Hoist's own legal pages say the same. SPEC 5.19 asks for short, original privacy and terms pages, each headed by a notice that it needs legal review before public launch, and `components/legal/LegalPage.tsx` renders that notice at the top of each one. An engineer's job is to make the system able to keep the promises the lawyers settle on, and to tell them precisely what it does today.

Some ground is already covered elsewhere. [Security and multi-tenancy at scale](11-security-and-multi-tenancy.md#privacy-and-data-minimisation-at-scale) covered data minimisation, the certificate-id guessing arithmetic, and three habits for logs, retention and copies. [Data modelling and schema design](../02-design/02-data-modelling-and-schema-design.md#deletion-delete-account-with-all-data) covered the `ON DELETE CASCADE` design behind account deletion. [Observability for frontend engineers](../04-systems/06-observability.md#privacy-is-a-design-constraint) set the privacy rules for telemetry. This chapter builds on all three without repeating them.

## Privacy requirements are requirements

Privacy principles are usually written as nouns: purpose, minimisation, retention. A noun cannot fail a test. A requirement can. So the first step is to rewrite each principle as a statement that a test, a script or a reviewer could check and find false.

| Principle | What it means | A testable statement for Hoist |
|---|---|---|
| **Purpose** | Each piece of data is collected for a named reason and used only for that reason. | Every table in `lib/db/schema.ts` and every storage key on the device appears in the data inventory with a purpose. A CI check fails if one is missing. |
| **Minimisation** | Collect and keep only what the purpose needs. | A guest who completes a lesson causes no request to `/api/progress` or `/api/code`. An end-to-end test watches the network and asserts this. |
| **Retention** | Every kind of data has a deletion date. | After the retention job runs, no `sessions` row has an `expires_at` earlier than the job's start time, and no `code_deletions` row is older than 90 days. |
| **Access** | A person can get a copy of the data held about them. | For a test account with rows in every table, the export contains every row keyed by that user id. |
| **Correction** | A person can fix data that is wrong. | A learner can change every field they typed: display name, password and email. (Today the email cannot be changed; `PATCH /api/account` changes only the display name.) |
| **Deletion** | A person can have their data removed. | After `DELETE /api/account`, no table holds a row for that id, and within the stated backup window no backup does either. |
| **Residency** | Some data must stay inside a named country or region. | For a learner pinned to a region, every store that holds their data is in that region, including backups and logs. |
| **Audit** | Privileged changes to personal data leave a record. | Running the plan seed script adds exactly one audit record naming the operator, the account id, the old and new plan, and a reason. |

Writing them this way found a real gap at once: Hoist lets a learner correct their display name and password, but not their email. The deletion row exposed a word, "within", that needs a number. And every row needs a list of stores to check against, which is the next section.

## A data inventory

A **data inventory** is a table of every place that holds personal data, with what it holds, who owns it, how long it is kept and how it is deleted. **Personal data** here means anything that relates to an identifiable person: an email, a user id, an IP address, the code someone typed. You cannot meet any requirement in the table above for a store you do not know exists.

Here is Hoist's inventory as the code stands. "Owner" names the module that writes the store, as a stand-in for the team that would own it in a larger company. "Category" groups data by how much harm a leak would do: **identity** (who you are), **credentials** (proof of identity), **learning record** (what you did), **learner content** (free text and code, which can contain anything) and **technical** (addresses and times).

| Store | Location | Category | Owner | Retention | Deletion path |
|---|---|---|---|---|---|
| `users` | Server, SQLite (`./data/hoist.db`, or `HOIST_DB_PATH`) | Identity, credentials, preferences (`settings` JSON) | `lib/auth/accounts.ts` | Until account deletion | `deleteUser` |
| `sessions` | Server | Credentials (token hash), technical | `lib/auth/accounts.ts` | 30 days, sliding | Log-out, password change, expiry check, cascade |
| `password_resets` | Server | Credentials (token hash) | `lib/auth/accounts.ts` | Valid one hour; the row is never removed | Cascade only |
| `completions`, `reveals`, `review_cards`, `activity_days`, `achievements` | Server | Learning record | `lib/progress/server.ts` | Until account deletion | Cascade |
| `saved_code` | Server | Learner content | `lib/progress/server.ts` | Until the learner deletes it, or account deletion | Per-item delete, cascade |
| `code_deletions` | Server | Learning record (what was deleted, when) | `lib/progress/server.ts` | 90 days, pruned lazily | `listCodeDeletions`, cascade |
| `certificates` | Server; display name, track and date shown on a public page | Learning record, public | `lib/progress/certificates.ts` | Until account deletion | Cascade |
| `hoist-guest` / `progress` | Device, IndexedDB | Learning record, learner content | `lib/progress/local.ts` | Until log-out, account deletion, or the browser clears site data | `clearLocalData` |
| `hoist-sync` / `queue` | Device, IndexedDB | Pending changes, including code | `lib/progress/sync.ts` | Until the server acknowledges each event | `clearQueue`, called from `signOutLocal` |
| `hoist-settings` | Device, localStorage | Preferences | `lib/settings/store.ts` | No limit | None in code; the browser's "clear site data" |
| `hoist:studio:v1` | Device, localStorage | Learner content (notes, reflections, drafts) | `lib/studio/store.ts` | No limit | None in code |
| `hoist-recent-searches` | Device, localStorage | Typed text, the last 5 queries (`MAX_RECENT`) | `lib/search/recent.ts` | No limit | "Clear" in the search palette |
| `hoist-playground-draft` | Device, localStorage | Learner content | `lib/playground/draft.ts` | No limit | Overwritten by the next draft |
| `hoist_session` cookie | Device, cookie | Credential (the token itself) | `lib/auth/api.ts` | Up to 30 days | Cleared on log-out and account deletion |
| Request logs | The host | Technical (IP addresses, pages requested) | Operations | "For a short time" (`app/privacy/page.tsx`); no number | The host's log rotation |
| Backups | Wherever operations puts them | Everything in the database | Operations | Not defined; the repository has no backup job | Expiry of each backup |

The table is not complete on purpose. The device holds more `hoist-` keys than the ones listed, the server keeps some data in memory and prints more to its console than you might expect, and the service worker keeps its own caches. The [Try it](#try-it) section asks you to find them.

Three things stand out even in this partial table.

- **The database is the easy part.** Every server table hangs off `users` with `onDelete: "cascade"`, and `openDb` in `lib/db/client.ts` sets `PRAGMA foreign_keys = ON`, so one statement removes all of it. The hard rows are the ones at the bottom: devices, logs and backups.
- **"No limit" is a decision nobody made.** The localStorage keys have no retention because nobody asked the question, not because someone decided they should live forever.
- **Two retention values are words, not numbers.** "A short time" for request logs, and nothing at all for backups, cannot be tested, and they cannot appear in a deletion promise.

Keep the inventory in the repository, next to the code, and review it in every change that adds a store.

## Retention as code

**Retention** is how long a kind of data is kept before it is deleted. "Retention as code" means the rule lives in the code as a named constant, close to the data, and something in the code enforces it. Hoist already does the first half well.

```ts
// Excerpts. From lib/auth/accounts.ts (other lines omitted):
export const SESSION_DAYS = 30;
export const SESSION_MS = SESSION_DAYS * 86_400_000;
export const RESET_TOKEN_MS = 60 * 60_000;

// From lib/progress/server.ts:
export const CODE_DELETION_TTL_MS = 90 * 86_400_000;
```

Each constant has a stated reason. Ninety days, for example, is how long a deletion marker (a **tombstone**) must survive so that a device that was offline does not bring deleted code back; [Consistency and coordination](06-consistency-and-coordination.md) discusses that trade-off. The privacy page repeats the session and reset numbers in plain words, which is right: the page and the constants should be checked against each other.

The second half, enforcement, is where Hoist has gaps. [Asynchronous work](05-asynchronous-work.md#scheduled-jobs) showed that Hoist has no scheduler and cleans up lazily, inside requests that touch the data anyway. Its table lists what that leaves behind: sessions of learners who never return, every used or expired reset row, and tombstones of learners who stop syncing. Each of those rows is personal data kept past its purpose. An expired session row still links a user id to a time they were active.

The fix is the scheduled retention job that chapter 5 described, written to the same three rules: idempotent, one copy at a time, and small batches. In SQL it is three loops.

*Illustrative sketch, not code from the repository.*

```sql
-- Repeat each statement until it deletes 0 rows. :now is the job's start time in ms.
DELETE FROM sessions WHERE rowid IN (
  SELECT rowid FROM sessions WHERE expires_at < :now LIMIT 2000);

DELETE FROM password_resets WHERE rowid IN (
  SELECT rowid FROM password_resets WHERE expires_at < :now LIMIT 2000);

-- 90 days = 90 × 86,400,000 ms = 7,776,000,000 ms (CODE_DELETION_TTL_MS)
DELETE FROM code_deletions WHERE rowid IN (
  SELECT rowid FROM code_deletions WHERE deleted_at < :now - 7776000000 LIMIT 2000);
```

The reset rule needs no "used" condition. A reset row expires one hour after it is created, whether it was used or not, so "expired" covers both.

Keep one property from chapter 5: correctness must never depend on the job. Every read already checks expiry itself, so a missed run only leaves rows on disk for longer. The read path protects security; the job protects privacy and disk space.

To make retention reviewable, put the rules in one place and test that every table has one.

*Illustrative sketch, not code from the repository.*

```ts
type Rule =
  | { kind: "until-account-deletion" }
  | { kind: "expires"; column: string; afterMs: number };

export const RETENTION = {
  users: { kind: "until-account-deletion" },
  sessions: { kind: "expires", column: "expires_at", afterMs: 0 },
  password_resets: { kind: "expires", column: "expires_at", afterMs: 0 },
  code_deletions: { kind: "expires", column: "deleted_at", afterMs: CODE_DELETION_TTL_MS },
  // ...one entry per table in lib/db/schema.ts
} satisfies Record<string, Rule>;
// A unit test lists the tables in the schema and fails if any is missing here.
```

The test is the point. The day someone adds a table, the build asks them how long its rows live.

## Deletion that reaches every copy

Here is what happens today when a learner deletes their account. `DELETE /api/account` in `app/api/account/route.ts` checks the request, checks the password with `verifyPassword`, then calls `deleteUser`, which deletes the `users` row; every child table cascades. The response clears the session cookie. In the browser, the delete form in `app/settings/SettingsView.tsx` then calls `signOutLocal` (`lib/progress/sync.ts`), which stops sync, clears the `hoist-guest` progress store with `clearLocalData`, clears the sync queue, and forgets the cached profile in `hoist-last-user`.

That is a good design for the primary copy. Now list what it does not reach.

- **Backups.** A backup taken last night still holds the account.
- **Log files.** Request logs hold IP addresses and paths. If an operator runs production with `HOIST_MAILER=console`, `ConsoleMailer` in `lib/mail/index.ts` prints the recipient's email and the message text to the server console, and that output usually ends up in a log file. (`NullMailer` deliberately leaves the link out of its log line, for a security reason that also helps privacy.)
- **Freed space on disk.** SQLite marks a deleted row's space as free but does not overwrite it straight away, and in WAL mode recent pages also sit in the `-wal` file. The bytes can stay on disk until the space is reused. SQLite's `secure_delete` setting overwrites deleted content, at some write cost. [Storage internals an engineer must know](13-storage-internals.md) explains why storage engines work this way.
- **Replicas during lag.** After the move to Postgres planned in [From one box to many](02-from-one-box-to-many.md), a replica applies the delete a moment after the primary. During that lag, a read from the replica can still return the account.
- **Object storage.** [Data at scale](03-data-at-scale.md) proposes moving large code bodies to object storage, named by a hash of their content. A database cascade does not delete objects. And because two learners with identical files share one object, an object can go only when no row points to it.
- **Analytics copies.** Any pipeline from [Data pipelines and analytics](20-data-pipelines-and-analytics.md) copies data into another store with its own retention.
- **The learner's other devices.** The deleting device clears its progress store. Another laptop still holds a full copy in IndexedDB until its next online page load, when the session check fails and the device copy is cleared. But in that case the sync code keeps any unsent queue on the device, parked under `hoist-sync-parked-owner` for "that account's next log-in on this device", which will never come. And no device clears `hoist-settings`, `hoist:studio:v1`, `hoist-playground-draft` or `hoist-recent-searches` on deletion. A device that is never opened again keeps its copy for good.
- **Third parties.** A real mail provider keeps sent messages. A payment provider (`lib/billing/provider.ts` names Stripe as the example) keeps a customer record. Each is a processor with its own deletion process, which you must call.

The privacy page says deletion "clears the copy on that device". That is true of the progress store and false of the localStorage keys. Either the code should clear them, or the page should say what stays. Nobody lied; the promise was simply written in words that no test checks.

### Backups: let them expire, and do not bring accounts back

You cannot practically rewrite old backups to remove one person. The usual approach has two parts.

1. **Let backups expire on a fixed schedule,** and state the window in the privacy policy. Deleted data then disappears from backups when the last backup that contains it expires.
2. **Keep a deletion ledger.** A **deletion ledger** is a small table of the user ids deleted recently, with the time of each deletion. If you ever restore a backup, you replay the ledger against the restored copy before it serves traffic, so deleted accounts do not come back. The ledger holds only ids and times, and it needs a retention rule too: the backup window plus a margin.

### Crypto-shredding

There is a second way to delete from copies you cannot edit. **Crypto-shredding** means encrypting each learner's data with a key that belongs to that learner alone, and deleting the key instead of the data. Every copy of the encrypted data, in every backup and replica, becomes unreadable at once.

In practice, you keep a table of per-user **data keys**, each one itself encrypted by a master key held in a key management service. Sensitive columns, such as the `files` column of `saved_code`, are stored encrypted with the learner's data key. Deleting the account deletes the key row.

The catch is that the key table is backed up too. If key backups live as long as data backups, shredding achieves nothing until both expire. So the keys must live in a separate store with a much shorter backup window, or none.

| Approach | What it reaches | Cost | How it fails |
|---|---|---|---|
| Cascade in the live database | The primary, and replicas after lag | Almost none; Hoist has it | Misses backups, logs, devices and third parties |
| Expiring backups plus a deletion ledger | Backups, after the window | Disciplined operations; a ledger replay on every restore | A restore that skips the ledger brings accounts back |
| Crypto-shredding | Every copy of the encrypted columns, at once | Key management, encryption on every read and write; encrypted columns cannot easily be searched or indexed | A long-lived backup of the key table undoes it; columns left unencrypted are not covered |
| Per-copy deletion jobs | Analytics stores, object storage, third parties | One job per store, each with its own failure handling | A new copy added without a job; a job that fails silently |

Most systems use the first two and add per-copy jobs as copies appear. Crypto-shredding earns its cost when backups are long-lived or sit where you cannot run deletes.

### Estimate: how long until a deletion is complete

A deletion is complete only when the last copy is gone. Work it out for each copy, using stated assumptions.

| Copy | Assumption | Worst case after the delete |
|---|---|---|
| Primary database | Cascade in one statement | 0 seconds |
| Replica | Replication lag of up to 60 seconds during a busy period | 60 seconds |
| Request and error logs | Logs kept 14 days (an assumption; the privacy page gives no number) | 14 days |
| Nightly backups | One backup a night, each kept 30 days | 30 days, plus up to 1 day for the expiry run |
| A device never opened again | No expiry on the device | Never |

The backup row needs care. The worst case is a backup taken just before the deletion. It holds the account and lives for 30 days, so the account exists somewhere for 30 days after the learner pressed "delete". If the job that removes expired backups runs once a day, add up to one more day: about 31 days.

Leaving aside the device that is never opened again, the deletion is therefore complete in about 31 days, and the policy must say so. "Removes your account at once" is a promise the system cannot keep; "removes it from the live service at once and from backups within 31 days" is one it can.

Two levers shorten the window. Keep backups for 7 days instead of 30, which cuts the worst case to 8 days but leaves less time to notice a corruption before the last good copy expires. Or crypto-shred the sensitive columns, which makes them unreadable at once, though the rest of the row still waits for the backup to expire. Neither lever helps the device that is never opened again. For that row, the honest answer is a sentence on the privacy page: data stored in your browser stays there until you clear it.

## Access and export

A **right of access**, in the data protection laws that have one, lets a person ask for a copy of the data held about them. Hoist's answer today is the "Export data (JSON)" button in Settings.

`downloadExport` in `app/settings/SettingsView.tsx` builds the file in the browser. It calls `exportSnapshot` from `lib/progress/local.ts`, which reads every row from the device's IndexedDB store. It adds the account's email, display name and plan from the signed-in profile and the device's settings, and downloads the result through `URL.createObjectURL`. Nothing is fetched from the server.

That fits Hoist's local-first design, but it exports what this device knows, not what Hoist holds.

- **Certificates are missing.** The device store has no certificate rows; certificates live only on the server. `GET /api/progress` (`app/api/progress/route.ts`) already returns them, along with the full progress snapshot and stored settings, but the export does not call it.
- **Server-only records are missing:** the sign-up time, session times, reset requests and code tombstones.
- **A stale device exports stale data.** An offline device exports whatever it last merged.
- **Studio is separate.** The Settings page says so: Studio notes, bookmarks and activity have their own export in "My notebook". For an access request, the person needs both, and needs to be told that.

For a formal access request, the authoritative answer is the server's copy plus a plain statement of what lives only on devices. The smallest step is to build the export from `GET /api/progress` when the learner is signed in, and fall back to the device store for guests.

### At scale, export is a job

At a larger size, exports become **asynchronous jobs**: the learner asks, a worker builds the file, stores it for a short time, and sends a link. [Workflow and job orchestration](19-workflow-and-job-orchestration.md) covers how to run such jobs reliably. Is it worth it for Hoist? Estimate it.

**Assumptions:** 1 million registered learners; 1% of them request an export each year; an average export of 200 KB of JSON, which is the 100 KB of saved code and progress per learner assumed in [Approaching a system design](01-approaching-a-design.md), doubled for pretty-printing and margin.

- Requests a year: 1,000,000 × 1% = 10,000.
- Requests a day: 10,000 ÷ 365 ≈ 27.
- Data a year: 10,000 × 200 KB = 2,000,000 KB, about 2 GB.
- A burst, where 5% of learners ask in one week after a news story: 50,000 ÷ 604,800 seconds ≈ 0.08 requests a second.

The average load is negligible. The tail is what matters. `lib/progress/limits.ts` allows 50 files of 200,000 characters per saved-code row (`MAX_FILES`, `MAX_FILE_CHARS`), which is about 10 MB of text per row. A learner with 20 full rows has about 200 MB of code. Turning that into one pretty-printed JSON string inside a request handler holds several copies in memory and blocks the Node.js thread for seconds, for everyone.

So the reason to make export a job is not volume but size. A worker can stream rows into a file without holding them all, a limit of one export per learner per day stops repeated requests, and nothing blocks the request path. The job also creates one new copy of the data, so it needs a rule too: the file lives for 7 days behind an expiring link, and an account deletion deletes pending export files.

## Audit trails

An **audit trail** is an append-only record of privileged actions: who did what, to whose data, when and why. **Append-only** means records are added and never changed or removed by the application. A **privileged action** is one that an ordinary learner cannot perform on their own data: an operator changing a plan, a support agent viewing an account, a job deleting rows.

Hoist has one today. `scripts/db-seed-pro.ts` grants or removes Pro for an account by email. It calls `setPlan` in `lib/auth/accounts.ts`, which updates `users.plan`, then prints a line to the terminal. Nothing records who ran it, why, or what the plan was before. When billing arrives, the webhook route that `lib/billing/provider.ts` describes will call `setPlan` too. So plan changes are the first candidate: one record for each, with the actor being an operator or a billing event id.

A plain table is a start, but an operator with database access could edit it. **Tamper evidence** means any change to past records can be detected, even if it cannot be prevented. A **hash chain** gives it: each record stores the hash of the record before it, so changing or removing one record breaks every hash after it.

*Illustrative sketch, not code from the repository.*

```ts
import { createHash } from "node:crypto";

interface AuditEntry {
  seq: number;
  at: string;                   // ISO time
  actor: string;                // operator name, or "billing:<event id>"
  action: "set_plan";
  subjectId: string;            // users.id, never the email
  detail: { from: "free" | "pro"; to: "free" | "pro"; reason: string } | null; // null once erased
  bodyHash: string;             // sha256 of the canonical JSON of the fields above
  prevHash: string;             // chainHash of entry seq - 1; 64 zeros for the first
  chainHash: string;            // sha256(prevHash + bodyHash)
}

const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

/** Returns the seq of the first broken entry, or null if the chain is intact. */
export function verifyChain(
  entries: AuditEntry[],
  canonical: (e: AuditEntry) => string, // canonical JSON of seq, at, actor, action, subjectId, detail
): number | null {
  let prev = "0".repeat(64);
  for (const e of entries) {
    if (e.prevHash !== prev || e.chainHash !== sha256(prev + e.bodyHash)) return e.seq;
    // An erased entry keeps only its hash; every other entry must still match it.
    if (e.detail !== null && e.bodyHash !== sha256(canonical(e))) return e.seq;
    prev = e.chainHash;
  }
  return null;
}
```

Three details make it work.

- **Anchor the head.** Someone who can rewrite the whole table can rebuild the whole chain. Once a day, copy the latest `chainHash` somewhere the database operator cannot change, such as storage in a separate account. A rebuilt chain then no longer matches the anchor.
- **Canonical JSON.** `bodyHash` must be computed from the same bytes every time, so fix the key order and number format, or verification fails for no reason.
- **Chain the body's hash, not the body.** This matters for the next point.

**Audit logs hold personal data too.** An audit record names a user, an operator and a reason, which may itself say something about the person. So the audit log needs an inventory row, a retention rule and an answer to "what happens when the subject deletes their account?". Using `subjectId` instead of the email helps, because the id points at nothing once the `users` row is gone. If a record's details must be erased, the sketch keeps `bodyHash` and sets `detail` to null. The chain still verifies, and a tool can report "details erased" instead of "tampered". How long audit records are kept, and whether they outlive the subject's account, is a question for legal review. Write the question down in the design doc instead of guessing.

## Regional law as a constraint

Data protection laws differ by country, and some apply where the person lives rather than where the company is. They reach the architecture in four ways.

**Residency pins data and every copy.** [Multi-region and geo-distribution](15-multi-region-and-geo-distribution.md#data-residency-as-a-constraint) covers the home-region design, the global directory problem, and the rule that residency covers backups, standbys and logs as well as the primary rows. To check it, add a "region" column to the inventory.

**Cross-border transfer.** A transfer is not only a copy of a database. A support agent in another country who opens an account record is a transfer. So is a mail provider that processes messages in another region, or an error-reporting service. Each **processor**, meaning a company that handles personal data on your behalf, belongs in the inventory with the region where it processes data. Customers and regulators may ask for this **subprocessor list**.

**Per-tenant contracts.** When schools or companies become tenants, as in [Multi-tenant SaaS architecture](23-multi-tenant-saas-architecture.md), their contracts add terms: data deleted 30 days after the contract ends, residency in one country, approval before adding a processor, notice within a stated time after a breach. Treat these as per-tenant configuration with defaults, read through the tenant context, not as code branches named after customers.

**Young learners.** Hoist is a beginner platform, and many beginners are young. Laws in several places add rules for children's data, and the rules differ. Do not guess at them in code. Treat age as a design input and raise it as an explicit question for legal review: is there a minimum age, is a parent's or school's agreement needed, and can a school agree on a learner's behalf? Some defaults are sensible whatever the answer. Collect no behavioural analytics. Keep nothing public by default. The certificate page shows a display name publicly, and a young learner may type their full name there, so consider making the public page something the learner turns on, rather than something they must know to avoid.

## Consent and purpose

**Purpose limitation** means data collected for one reason is not reused for another without a new basis. Hoist collects an email for log-in and password resets. Sending a newsletter to that email is a new purpose. It needs its own opt-in, its own record of who agreed and when, and its own line on the privacy page.

**Consent**, where a feature relies on it, is a record, not a checkbox. Store what the person agreed to (the version of the text), when, and how to withdraw. Withdrawing must be as easy as agreeing, and must stop the collection on the device as well as on the server, including anything already queued.

Hoist has no analytics today. `app/privacy/page.tsx` lists, under "What Hoist does not do", "No analytics, advertising or third-party trackers." That sentence is a requirement. Any new collection starts by changing that page, reviewed before the code ships, as [Data pipelines and analytics](20-data-pipelines-and-analytics.md#privacy-in-pipelines) argues. And when the page and the code disagree, as they do for the device's localStorage keys after deletion, the code is wrong until someone decides otherwise and changes the page on purpose.

## Privacy review in the design process

Privacy problems are cheap to fix in a design document and expensive to fix after launch. Add a short section to the [system design doc template](../templates/system-design-doc.md), next to "Security and tenancy".

- [ ] **New data.** List every new field, table, key or log line that holds personal data, with its purpose.
- [ ] **Inventory.** Add each new store to the data inventory, with owner, region and retention as a number.
- [ ] **Copies.** Name every copy this design creates: replicas, caches, backups, exports, analytics, processors.
- [ ] **Deletion.** For each copy, say how account deletion reaches it and how long it takes. Update the deletion-completion estimate.
- [ ] **Access.** Say whether the export includes the new data, and if not, why.
- [ ] **Privileged actions.** List any operator, support or job action on personal data, and the audit record each writes.
- [ ] **Region.** Say where the new data and its copies live, and whether that changes for a pinned tenant.
- [ ] **Promises.** Quote the privacy page lines this design affects, and attach the proposed new text.
- [ ] **Open legal questions.** List them as questions for review. Do not answer them in the doc.

If a reviewer cannot tick a box, the design is not finished.

## What I would choose for Hoist

**Keep local-first minimisation.** Guests send nothing to the server, and that is the strongest privacy property Hoist has.

**Add a scheduled retention job** for sessions, reset rows and tombstones, following chapter 5's three rules, with the retention map and the test that every table has a rule.

**State the backup window on the privacy page** the day backups exist: "removed from the live service at once, and from backups within 31 days". Pick the number from the backup schedule, not the other way round, and add the deletion ledger to the restore runbook. While you are there, give request logs a number, and either make account deletion clear the device's localStorage keys or say plainly that they stay.

**Audit operator plan changes first.** `scripts/db-seed-pro.ts` is the only privileged write today, and the billing webhook will be the second. A hash-chained audit table with a daily anchor is an afternoon's work, and it is far easier to add before there are many privileged paths than after.

**Adopt per-user encryption keys only if backups become long-lived or residency arrives.** With a 30-day backup window and one region, crypto-shredding takes a few weeks off a deletion that already completes, at the price of key management on every read. If a contract ever demands a year of backups, or data must stay in a region whose backups you do not fully control, the trade changes, and crypto-shredding becomes the cheaper way to keep the deletion promise.

## Key takeaways

- Rewrite each privacy principle as a statement a test can fail; doing so finds gaps, such as Hoist's missing email correction, before a regulator or a learner does.
- Keep a data inventory in the repository, covering every store on the server, the device, the host and third parties, with an owner, a region and a retention number for each.
- Put retention rules in code as named constants, enforce them with an idempotent scheduled job, and test that every table has a rule.
- Deletion is complete only when the last copy is gone; work out the worst case across replicas, logs and backups, and write that number into the policy.
- Treat audit logs, exports and analytics as new copies of personal data that need their own inventory row, retention rule and deletion path.

## Try it

Build Hoist's full data inventory in under an hour. Start from the table in this chapter and extend it to these columns: store, location, contents, owner, retention, deletion path, and "reached by account deletion?" (yes, no or partly). Then find the stores the table left out. Search the code for storage keys that start with `hoist-` and `hoist:`. Read `lib/offline/caching.ts` and `lib/offline/sw.ts` to see what the service worker caches and whether log-out clears it. Read `lib/mail/index.ts` and `lib/auth/rate-limit.ts` to see what the server keeps in memory or prints. Mark every gap: a retention that is not a number, a store that account deletion does not reach, or a store the privacy page does not mention. Finally, choose the one gap you would fix first, and write three sentences on why: how much harm it could do, how many learners it affects, and what the fix costs. [Exercise 33: Design a data deletion pipeline](../07-practice/33-design-a-data-deletion-pipeline.md) takes the result further.

## Senior signals

- They answer "when is this person's data really gone?" with a number of days per copy, and they refuse to put a promise on the privacy page that the system cannot keep.
- They treat every new log line, cache, export file and processor as a new copy of personal data, and add it to the inventory in the same pull request.
- They bring open legal questions to the right people as precise questions about what the system does, instead of either guessing at the law or ignoring it.

---

Next: [Case study: a URL shortener](../09-system-design-case-studies/01-url-shortener.md)
