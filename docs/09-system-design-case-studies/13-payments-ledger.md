# Case study: a payments ledger

> **Reading time:** 27 minutes
> **Prerequisites:** [Data modelling and schema design](../02-design/02-data-modelling-and-schema-design.md), [Asynchronous work: queues, workers and the outbox](../08-system-design/05-asynchronous-work.md), [Consistency and coordination](../08-system-design/06-consistency-and-coordination.md), [Service boundaries and contracts](../08-system-design/07-service-boundaries-and-contracts.md)
> **Summary:** Money that is never created or lost: double-entry postings, integer amounts, idempotency with a payment provider, outcomes you do not know yet, webhooks, hot accounts and daily reconciliation.

A **ledger** is the record of where every unit of money is and how it got there. Most systems in this section may be "eventually about right": a feed that misses a post for a minute harms nobody. A ledger is the one place where that standard is wrong. If the ledger says a seller is owed 4,500 cents and 4,499 arrived, a cent has gone somewhere, and nobody can say where. Across two million payments a month, that cent becomes a sum that sellers, auditors and the finance team all ask about.

This case argues that a sound ledger is two things. The first is a data structure: an append-only, double-entry log, where money is only moved between accounts, never created or destroyed, and nothing written is ever changed. The second is a discipline: you handle every outcome the payment provider can return, including "I do not know". Most real payment bugs are in the discipline, not the arithmetic: a timeout treated as a failure, a retry treated as harmless, a webhook applied twice.

A few terms first. A **payment provider** is the outside company that talks to card networks and banks for you. **Authorisation** reserves an amount on the customer's card without moving it. **Capture** asks the provider to take money that was authorised. **Settlement** is the provider paying captured money, minus its fee, into your bank account, usually a day or more later and in batches. A **payout** is you paying a seller what they are owed. A **webhook** is an HTTP request the provider sends to your server to say that something happened.

For the platform: we chose an append-only double-entry ledger in one relational database, written only through an outbox-driven payment state machine, giving up some latency and the freedom to "just fix a row", because every balance must be explainable from its entries years later.

For Hoist: we keep no ledger at all and store only an entitlement derived from provider events, giving up our own record of money, because a merchant of record already owns that record and Hoist never pays anyone.

Try the design for 20 minutes before reading on, then compare ([How to use this material](../00-how-to-use-this.md) explains why).

## Requirements and non-goals

The business in this case sells two things. Customers buy subscriptions from the platform itself, and they buy goods from independent sellers in a marketplace. On a marketplace order, the platform keeps a fee and owes the rest to the seller, who is paid out weekly.

Functional requirements:

- Create a payment for an amount in one currency, authorise it, and capture it later, in full or in part.
- Refund a captured payment, in full or in part, once or several times, never for more than was captured.
- Split each marketplace payment between the seller and the platform's fee, and pay each seller their balance every week.
- Show any account's balance now, and as it was at any past moment.
- Accept the provider's webhooks and keep each payment's state in step with the provider's.
- Every day, match the ledger against the provider's settlement report and flag every difference.

Non-functional requirements, in priority order:

- **Correct.** Every journal entry sums to zero. No payment is captured twice or missing from the ledger.
- **Auditable.** Every balance can be explained entry by entry. Nothing is deleted or changed in place; every correction is a new entry saying who made it and why.
- **Available enough.** If the ledger cannot record a payment, the system stops taking payments rather than take money it cannot account for.
- **Fast enough.** Creating a payment answers within 2 seconds at the 99th percentile, mostly the provider's time; a balance query within 200 ms. The ledger may lag the provider by seconds, never disagree with it for long.

Non-goals, one sentence each:

- **Tax.** A separate tax service computes tax, and the ledger records it in its own "tax payable" account.
- **Card data and compliance.** Card numbers go straight from the customer's browser to the provider's hosted form, so they never reach these servers and the compliance scope stays small.
- **Card network rules.** A **dispute** (a customer asking their bank to reverse a charge) is handled as one more provider outcome that moves money back, weeks later; the network rules behind it are out of scope.
- **Currency conversion.** Each account holds one currency; converting is a separate entry with its own accounts, not designed here.
- **The company's general ledger.** Finance keeps the company's books in other software, which receives a daily summary from this ledger.

## Estimates

| Input | Value | Source |
|---|---|---|
| Payments a month | 2,000,000 | Assumption |
| Mix | 60% marketplace orders, 40% subscriptions | Assumption |
| Average payment | 40 USD | Assumption |
| Refunds | 2% of payments | Assumption |
| Sellers paid out | 50,000, weekly | Assumption |
| Peak | 3 × average in the busiest hour; 10 × during a sale or the monthly renewal run | Assumption |
| Time to commit one transaction that updates a balance row | About 5 ms, with the row locked throughout | Assumption; measure it |

```text
Seconds in a month:     30 × 86,400                          = 2,592,000
Payments, average:      2,000,000 ÷ 2,592,000                ≈ 0.77 a second
Busiest hour:           0.77 × 3                             ≈ 2.3 a second
Sale or renewal run:    0.77 × 10                            ≈ 8 a second
Design for:             8 × 5 for headroom                   = 40 a second

Refunds:                2,000,000 × 2%                       = 40,000 a month (about 1,300 a day)
Payouts:                50,000 × 52 ÷ 12                     ≈ 217,000 a month

Postings per payment, over its life (the first deep dive shows the entries):
  marketplace:  capture 3 + provider fee 2 + settlement 2    = 7
  subscription: capture 2 + provider fee 2 + settlement 2    = 6
  weighted:     0.6 × 7 + 0.4 × 6                            = 6.6
Postings a month:       2,000,000 × 6.6                      = 13.2 million
                        + refunds 40,000 × 5                 = 0.2 million
                        + payouts 217,000 × 2                ≈ 0.43 million
                                                             ≈ 13.8 million
Postings a year:        13.8 million × 12                    ≈ 166 million rows
Journal entries a year: (2,000,000 × 3 + 40,000 × 2 + 217,000) × 12 ≈ 76 million rows
Storage a year:         166 million × 250 bytes with indexes ≈ 42 GB
Kept 7 years:           42 GB × 7                            ≈ 290 GB   (retention rules vary; assumption)

Money a month:          2,000,000 × 40 USD                   = 80 million USD
A 0.01% drift:          80,000,000 × 0.0001                  = 8,000 USD a month nobody can explain
```

Two accounts deserve their own lines: the platform's fee revenue account, which takes a posting on every marketplace order, and the provider receivable account, which takes one on every capture and again on every settlement line.

```text
Fee account at design peak:     40 × 60%                       = 24 postings a second
Receivable at design peak:      40 captures                    = 40 postings a second
Settlement lines a day:         2,000,000 ÷ 30                 ≈ 67,000
Receivable during a 10-minute settlement job: 67,000 ÷ 600 s   ≈ 110 postings a second
One balance row's ceiling:      1,000 ms ÷ 5 ms                = 200 updates a second
Receivable row in that job:     110 × 5 ms                     = 550 ms of every second, 55% busy
After 10 × growth:              1,100 a second against a ceiling of 200: impossible
```

The volume is modest; one relational database holds years of it. The estimates point at two other things. At this scale a tiny error rate is a large sum of money, so correctness shapes everything. And the hottest row is the provider receivable during the nightly settlement job, not the fee account during a sale.

## API

*Illustrative sketch of the API.*

```text
POST /v1/payments                        Idempotency-Key: <uuid>
     { amount: 5000, currency: "USD", customerId, sellerId?, paymentMethodToken }
     → 201 { id, state: "authorised" | "failed" }
     → 202 { id, state: "authorising" }            outcome not known yet
POST /v1/payments/<id>/capture           Idempotency-Key: <uuid>
     { amount?: 5000 }                    → 200 { state: "captured" } | 202 { state: "capturing" }
POST /v1/payments/<id>/refunds           Idempotency-Key: <uuid>
     { amount: 2000, reason }             → 202 { refundId, state: "refunding" }
POST /webhooks/provider                  signed by the provider; raw body kept
     → 200 once the event is stored (not once it is processed)
GET  /v1/accounts/<id>/balance?asOf=<time>
     → 200 { currency: "USD", amount: 450000, asOfEntryId, asOf }
```

Amounts are integers in **minor units**: the smallest unit of the currency, such as cents for US dollars. Every call that changes something takes an idempotency key, with the five server-side rules in [Service boundaries and contracts](../08-system-design/07-service-boundaries-and-contracts.md#idempotency-keys-for-non-idempotent-operations). The 202 answers matter most: the API admits it does not yet know the outcome, so the caller polls or waits instead of guessing.

## High-level design

```text
client ── POST /v1/payments ──> API ── one transaction ──────────────────────┐
                                 │     payments row (state: created)         │
                                 │     payment_attempts row (key K1)         │  ledger DB
                                 │     outbox row "authorise, key K1"        │  (one relational
                                 │                                           │   database)
                     outbox relay ──> provider adapter ── HTTPS, key K1 ──> PAYMENT PROVIDER
                                 │                                               │
                                 │ <── response: ok / declined / timeout ────────┤
                                 │                                               │ webhooks
               payment state machine <── webhook receiver <── signed events ─────┘
                                 │      (verify, store raw event, acknowledge)
                                 │
                                 └──> ledger writer: journal entry + postings (sum = 0),
                                      unique key per business fact
                                                    │
               reconciliation job (daily) ── provider settlement report ── matches ──> breaks queue (people)
               payout job (weekly) ── seller balances ── payout via provider ──> ledger entries
```

1. The API writes the payment, a **payment attempt** (one call to the provider, with its own idempotency key) and an outbox row in one transaction ([the outbox pattern](../08-system-design/05-asynchronous-work.md#the-dual-write-problem-and-the-outbox-pattern)). It may wait briefly for the relay, so that a fast answer can go back in the same request.
2. The relay sends the call through a **provider adapter**, the one module that knows the provider's API, and records the answer.
3. The **payment state machine** is the only code that changes a payment's state. Answers from the adapter and events from webhooks both go through it.
4. When a transition means money moved, such as a capture or a refund, the state machine asks the **ledger writer** for a journal entry in the same transaction as the state change.
5. A daily job matches the ledger against the provider's settlement report. Anything that does not match becomes a **break**, an item for a person to investigate.

## Data model

| Table | Key columns | Why |
|---|---|---|
| `accounts` | id, owner (platform, seller, customer, provider), kind (asset, liability, revenue, expense), currency | One account per owner, purpose and currency |
| `journal_entries` | id, `entry_key` (unique), kind, payment_id, `reverses_entry_id`, effective_at, recorded_at, created_by, reason | One business fact; `entry_key` stops it being recorded twice |
| `postings` | id, entry_id, account_id, amount (signed 64-bit integer, minor units), currency | The lines of an entry; they sum to zero per currency |
| `payments` | id, customer, seller, amount, currency, state, version | The state machine's current state |
| `payment_attempts` | id, payment_id, operation, `provider_key` (unique), provider_ref, status (pending, succeeded, failed, unknown), lease_until | One call to the provider and what it returned |
| `provider_events` | provider_event_id (unique), type, raw_body, received_at, processed_at | Every webhook, kept as received |
| `outbox` | As in [Asynchronous work](../08-system-design/05-asynchronous-work.md) | Calls owed to the provider |
| `account_balances` | account_id, balance, version, last_entry_id | Optional: a materialised balance |
| `recon_breaks` | id, report_line, kind, status, owner, resolution_entry_id | Work for people |

The database role the application connects as may insert and read `journal_entries` and `postings`, and nothing else. It has no right to update or delete them. That one setting turns "we never change history" from a team habit into a rule the database enforces. [Data modelling and schema design](../02-design/02-data-modelling-and-schema-design.md) shows a unique constraint making Hoist's writes idempotent; this is the same idea, a rule the database enforces instead of code, applied to permissions.

## Deep dive: the double-entry model

**Double entry** means every movement of money is written as at least two **postings**, one for each account it touches, and the postings of one **journal entry** sum to zero. Money leaves one place and arrives in another. It cannot appear from nowhere or vanish, because an entry that tried would not sum to zero, and the writer refuses it.

This chapter uses one sign convention: a positive amount is a debit and a negative amount is a credit. A **debit** increases an asset (money you hold or are owed) and decreases a liability (money you owe). A **credit** does the opposite, and also records revenue. The finance team will use these words, so write the convention at the top of the ledger module.

### A worked example

A customer pays 50.00 USD for a marketplace order. The platform's fee is 10%. The provider charges a fee of 1.75 USD on this payment (an assumed figure).

| Entry | Account | Amount (cents) | Meaning |
|---|---|---|---|
| 1. Capture | Provider receivable (asset) | +5,000 | The provider now owes us 50.00 |
| | Seller 812 payable (liability) | −4,500 | We owe the seller 45.00 |
| | Platform fee revenue | −500 | We earned 5.00 |
| 2. Provider fee | Provider fees (expense) | +175 | It cost us 1.75 |
| | Provider receivable | −175 | So the provider owes us 1.75 less |
| 3. Settlement | Bank (asset) | +4,825 | 48.25 reached the bank |
| | Provider receivable | −4,825 | The provider owes us nothing more for this payment |
| 4. Weekly payout | Seller 812 payable | +4,500 | We no longer owe the seller |
| | Bank | −4,500 | The money left the bank |

Each entry sums to zero. After all four, the provider receivable for this payment is 5,000 − 175 − 4,825 = 0, which is what reconciliation checks. The bank keeps 4,825 − 4,500 = 325 cents: the fee of 500 minus the provider's 175. Every cent has a reason.

A subscription payment has a two-posting capture instead: provider receivable +N, subscription revenue −N. That is where the estimate's "capture 2" came from.

### Amounts as integers in minor units

Never store money as a floating-point number. In JavaScript, `0.1 + 0.2` is `0.30000000000000004`, because binary floating point cannot represent most decimal fractions exactly ([Numbers and floating point](../01-foundations/10-numbers-and-floating-point.md) explains why). Store integers in minor units, with a currency code beside every amount. Some currencies have no minor unit and some have three decimal places, so the number of decimals belongs to the currency. A JavaScript `number` holds integers exactly up to 2^53 − 1, about 9 × 10^15 cents; the database column should be a 64-bit integer.

Splitting creates rounding. The platform's 10% of a 19.99 USD payment is 199.9 cents. Compute the fee with one stated rounding rule, in one function, then give the seller the total minus the fee: 200 and 1,799, which add up to 1,999. Round each part on its own and they will sometimes miss the total by a cent.

### Nothing is updated, nothing is deleted

A posting, once written, is a fact. If it was wrong, you write a **reversing entry**: the same postings with the signs flipped and `reverses_entry_id` pointing at the original, then a correct entry if needed. The original stays. A refund of the order above is a new entry moving 5,000 cents the other way, not an edit of entry 1; who absorbs the provider's fee is a business policy and one more posting.

Each entry has two times. `effective_at` is when the money moved in the world; `recorded_at` is when you wrote it down. A correction found on the 3rd for a payment on the 1st is recorded on the 3rd and effective on the 1st. A report "as recorded on the 2nd" then still gives the answer people saw that day. Store both as instants; [Time, dates and time zones](../01-foundations/09-time-dates-and-time-zones.md) covers how. Adding the second time later means rebuilding it from logs, if the logs still exist.

### Balances are derived

An account's balance is the sum of its postings; anything else is a cache of it. For most accounts, summing when asked is fast enough with an index on (account_id, effective_at). Where you must check a balance before moving money, such as a seller's before a payout, keep a materialised balance row, updated in the same transaction as the postings with **optimistic concurrency**: the update succeeds only if the row's version has not changed since you read it.

*Illustrative sketch, not code from any repository.*

```ts
type Posting = { accountId: string; amount: number; currency: string };

function assertBalanced(postings: Posting[]): void {
  const sums = new Map<string, number>();
  for (const p of postings) {
    if (!Number.isSafeInteger(p.amount)) throw new Error("amounts are integer minor units");
    sums.set(p.currency, (sums.get(p.currency) ?? 0) + p.amount);
  }
  for (const [currency, sum] of sums) {
    if (sum !== 0) throw new Error(`entry does not balance in ${currency}: ${sum}`);
  }
}

// Inside one database transaction:
// 1. INSERT journal_entries (entry_key, ...)  -- unique; a conflict means "already recorded": stop
// 2. INSERT every posting
// 3. For each materialised balance touched:
//      UPDATE account_balances SET balance = balance + :delta, version = version + 1
//      WHERE account_id = :id AND version = :expected
//    0 rows changed → another writer got there first: roll back and retry the transaction
```

Run two checks every night as well. For every account, the materialised balance equals the sum of its postings. For every entry, the postings sum to zero. If either check ever fails, the cache or the writer is wrong, and you want to know the same day.

## Deep dive: talking to a provider

### A state machine with an honest middle

Each payment moves through states, and only the transitions in this table are allowed. [State machines and workflows](../02-design/09-state-machines-and-workflows.md) covers the general technique.

| From | Event | To | Ledger entry |
|---|---|---|---|
| created | Authorise call sent | authorising | None |
| authorising | Provider says authorised | authorised | None (no money moved) |
| authorising | Provider says declined | failed | None |
| authorised | Capture call sent | capturing | None |
| capturing | Provider says captured | captured | Capture entry |
| captured | Refund call sent, then confirmed | refunded or partly refunded | Refund entry (a new entry, not a correction) |
| authorising, capturing | No answer | The same state; attempt marked `unknown` | None until resolved |

The short list of states (created, authorised, captured, refunded, failed) hides the important part: the "-ing" states. They exist because between sending a request and hearing the answer, you do not know what happened. A design without them must pretend, and that is where money goes missing.

### Idempotency keys on every call

Every call to the provider carries an idempotency key that belongs to the payment attempt, not to the HTTP request. A retry of the same attempt reuses the key, so a provider that already did the work returns the original result. A new attempt made on purpose, such as a second partial capture, gets a new key. The key is stored before the call, in the transaction that writes the outbox row, so a crash cannot lose it.

### The "I do not know" outcome

The capture call times out after 10 seconds. Did the provider capture the money? You cannot know. There are three possible worlds: the request never arrived; it arrived and failed; or it succeeded and the answer was lost. A timeout is not a failure. It is an unknown, and the attempt is marked `unknown`.

Resolve it in this order:

1. **Retry with the same key**, while you are inside the provider's idempotency window. If the first call succeeded, the retry returns that success; if it never arrived, the retry does the work once.
2. **Query the provider** for the attempt, by your own reference or by the provider's id. Many providers let you attach your own reference to each request so that you can look it up later.
3. **Wait for the webhook**, which may report the outcome on its own.
4. **Leave it to reconciliation.** If it is still unknown after a set time, such as an hour, it goes to the breaks queue with everything you know.

What you never do is send a new charge with a new key because the first one "probably failed". That is how a customer gets charged twice. The same rule holds once the provider's key window has passed: an old key no longer protects you, so after the window you only query. [Case study: a notification service](08-notification-service.md) applies a softer version of this rule to messages; with money there is no kind of payment where a duplicate is acceptable.

### Why the outbox

If the API called the provider and then wrote the database, a crash in between would leave a captured payment with no record. If it wrote the database and then called, a crash would leave a record of a capture that never happened. The outbox solves both by writing "a capture is owed, with key K" in the same transaction as the change to `capturing`. The relay makes the call, possibly more than once, always with key K. When the answer comes back, one more transaction moves the state to `captured` and writes the journal entry.

If the relay dies after the call and before recording the answer, the attempt row's lease (a time after which another worker may take it over) expires, and the next worker treats the `pending` attempt exactly like a timeout. [Asynchronous work](../08-system-design/05-asynchronous-work.md) covers the relay itself. The part specific to payments is that the relay's "at least once" is safe only because the key makes the provider act once.

## Deep dive: webhooks

Webhooks tell you about things you did not ask about at that moment: a settlement, a dispute, a finished refund, an expired authorisation. Four rules make them safe.

**Verify the signature.** Anyone can send a POST to your webhook URL. The provider signs each request, typically with an **HMAC** (a hash keyed with a secret that only you and the provider know) over a timestamp and the raw body. Verify it over the exact bytes you received, before parsing the JSON, with a comparison that takes the same time whatever the input. Reject timestamps older than a few minutes, so that a recorded request cannot be replayed later.

*Illustrative sketch. The header format and the signing rule vary by provider; follow its documentation.*

```ts
import { createHmac, timingSafeEqual } from "node:crypto";

export function verifyWebhook(rawBody: string, timestamp: string, signature: string,
                              secret: string, now = Date.now()): boolean {
  const ageMs = now - Number(timestamp) * 1000;
  if (!Number.isFinite(ageMs) || Math.abs(ageMs) > 5 * 60_000) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest();
  const given = Buffer.from(signature, "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
}
```

**Store first, process later.** Insert the raw event into `provider_events` under a unique constraint on the provider's event id, answer 200, and process it from a queue. A duplicate hits the constraint and is acknowledged without being processed again. Answering only after processing invites the provider to retry while you work, which multiplies duplicates.

**Expect any order.** Events arrive at least once and in no promised order. "Captured" can arrive before "authorised". Two defences work together. The state machine accepts an event that moves the payment forward and ignores one that would move it back, so "authorised" after "captured" changes nothing. And for events that matter, treat the payload as a hint: fetch the object's current state from the provider and apply that, so the order of the notices stops mattering.

**Apply each fact once.** The same capture can be reported twice: once in the direct response to the relay's call, and again by webhook. Both paths go through the state machine, and the journal entry for a capture has an `entry_key` built from the business fact, such as `capture:<attempt id>`, not from the event. Whichever report arrives second finds the entry already written and does nothing. This is the same idea as the message id the client chooses in [Case study: a chat system](07-chat-system.md): the key names the thing, not the delivery.

## Deep dive: hot accounts and reconciliation

### Hot accounts

A **hot account** is one that many concurrent entries touch. Appending postings to it is not the problem, because inserting new rows does not block other inserts. The problem is anything that queues on one row, which is exactly what a materialised balance with optimistic concurrency does. The estimate put the provider receivable row at 55% of its ceiling during the settlement job, and past its ceiling after 10 × growth.

| Approach | How it works | Good | Bad |
|---|---|---|---|
| Do not materialise | Sum the postings when asked | No contention at all | Slow for a busy account; no cheap check before spending |
| Sub-accounts | Split the account into, say, 16 children; each entry picks one by hashing the payment id | Contention divided by 16 | The balance is a sum of 16 rows; reports must roll them up |
| Batching | Post one summary entry a minute, or one per settlement batch, with detail kept elsewhere | One posting instead of thousands | Balance lags by up to a minute; per-payment detail moves out of the ledger |
| Materialise only accounts that need a check | Seller balances (checked before payouts) are materialised; platform accounts are derived | Contention only where a check needs it | Two kinds of account to explain |

For this business, combine the last three. Seller accounts are materialised, because a payout must check the balance first and each seller has few concurrent entries. The fee account and the provider receivable are derived, so they never queue on one row. The settlement job posts one clearing entry per batch and keeps per-payment matching in the reconciliation tables, which also removes most of the settlement postings in the estimate. Add sub-accounts only when a measured account needs a checked balance and is too busy for one row.

### Daily reconciliation

**Reconciliation** is proving that your record agrees with someone else's. Every day the provider publishes a settlement report: one line per payment, refund, fee and dispute that was settled, with gross, fee and net amounts and the provider's id for each. A daily job matches it against the ledger.

| Result | Example | What happens |
|---|---|---|
| Matched | Same provider id, same amounts | Marked matched; nothing else |
| Timing | Captured at 23:58, settled in tomorrow's report | Carried over; becomes a break only if still unmatched after 3 days |
| Amount differs | The fee in the report is 1 cent more than the ledger assumed | An automatic adjusting entry, with its reason, if under a small threshold; otherwise a break |
| Missing in ledger | The provider settled a payment the ledger never captured | Break: usually an unknown attempt that turned out to be a success |
| Missing in report | The ledger captured a payment the provider never settled | Break: usually a capture recorded on a guess |

Size the work for the people who handle breaks:

```text
Settlement lines a day:        ≈ 67,000
Breaks after auto-matching:    67,000 × 0.05% (assumption)   ≈ 34 a day
Time per break:                10 minutes (assumption)       ≈ 5.7 hours a day
```

That is most of one person's working day, which is the argument for sorting breaks by kind and fixing their causes, not only clearing them. The two "missing" kinds nearly always trace back to unknown outcomes, so a falling count of them is the best evidence that the provider discipline works. Every fix is a new journal entry linked to the break, never an edit, so the audit trail shows the mistake and its correction side by side.

## Failure modes

| Failure | Detection | Effect | Response |
|---|---|---|---|
| Provider times out on capture | Attempt left `unknown` | Not known whether money moved | Retry with the same key in the window; then query; then reconciliation. Never a new key |
| Provider down | Circuit breaker opens ([Resilience patterns](../08-system-design/09-resilience-patterns.md)) | No new payments | Fail fast with a clear message; the outbox holds captures owed; drain slowly when it recovers |
| Ledger database down | Health check | Cannot record money | Stop taking payments; a payment you cannot record is worse than one you did not take |
| Relay crashes mid-call | Expired lease on a `pending` attempt | Answer lost | Treat as unknown; retry with the same key |
| Duplicate or out-of-order webhook | Unique event id; forward-only transitions | None, if the rules hold | Acknowledge duplicates; ignore backward moves; fetch current state |
| Forged webhook | Signature check fails | None | Reject with 400; alert on a rising rate |
| An entry that does not balance | The writer refuses it; nightly check | Bug blocked | Page the owning team: some code tried to create or destroy money |
| Materialised balance drifts from postings | Nightly comparison | Payout checks use a wrong number | Freeze payouts for that account; rebuild the row from postings; find the writer that skipped it |
| A dispute weeks later | Webhook or settlement line | Money taken back from the platform | An entry moving the amount from the seller's payable, or from the platform if the seller's balance is short, by policy |
| A seller payout fails at the bank | Payout webhook or report | Money returns | A reversing entry; the balance is owed again; tell the seller |
| Someone "fixes" a row by hand | Database permissions refuse it | None | The only path is a reviewed adjusting entry |

## Evolution over time

1. **The provider is the record.** The product stores "paid" or "not paid" and lets the provider's dashboard answer every money question. This is right for a company that only sells its own subscription. Hoist is here, with billing switched off.
2. **A payments table with a status and an amount.** Teams add `amount_refunded` and `seller_balance` columns and update them in place. This works until the first time the numbers disagree with the bank and nobody can say which update was wrong.
3. **A double-entry ledger in the main database.** Written by one module through the state machine, with the outbox and reconciliation. Marketplace payouts usually force this step, because the company now holds other people's money.
4. **A ledger service with its own database.** Other teams post through its API with entry keys; it owns accounts, balances and reconciliation. This follows when several products move money.
5. **More currencies, providers and volume.** Conversion entries, a second provider behind the adapter, sub-accounts for measured hot accounts, and closed months whose entries are frozen once reported.

Each step has a cause you can name. [Migrating between systems](../08-system-design/25-migrating-between-systems.md) covers moves like stage 2 to stage 3, which usually means replaying history into entries and reconciling them against the old table until the two agree.

## What an interviewer probes

| Question | A weak answer | A strong answer |
|---|---|---|
| How do you store amounts? | "As decimals" or "as floats" | Integers in minor units with a currency on every amount; one rounding function; the last part computed as the total minus the others |
| A capture times out. What now? | "Retry it." | It is unknown; retry with the same key inside the window, then query, then reconcile; never a new key |
| How do you correct a mistake? | "Update the row." | A reversing entry and a correct one, with a reason and an author; the database role cannot update postings |
| How do you get a balance? | "A balance column." | The sum of postings; materialised only where a check needs it, with optimistic concurrency and a nightly comparison |
| The same event arrives twice, out of order | "Dedupe by event id." | Dedupe by event id and by an entry key for the business fact; a forward-only state machine; fetch current state for important events |
| One account takes every payment | "Shard the database." | Find which row queues; derive instead of materialising, batch, or split into sub-accounts; show the arithmetic |
| How do you know the ledger is right? | "Tests." | Every entry sums to zero by construction, nightly checks, and daily reconciliation with a breaks queue that people work and measure |

## How Hoist would do it

Hoist does not move money today, and its spec says so. Section 3 of `SPEC.md` lists "Payment processing" as out of scope: content carries a free or pro access flag and an entitlement check, `BILLING_ENABLED` defaults to false, and the instruction is "Build the pricing page and the gate, not a checkout." Section 2 records that the reference product uses a third-party **merchant of record** for checkout and refunds: a company that sells to the customer in its own name, so it takes the payment, handles refunds and disputes, and owns the record of the money.

The code follows that line. `lib/billing/provider.ts` defines the `BillingProvider` interface: an `id`, a `configured` flag, `startCheckout(user)`, which returns `{ url }` or `{ error }`, and an optional `manageSubscriptionUrl(user)`. `getBillingProvider()` always returns `NotConfiguredBillingProvider` today, because no provider exists. `app/api/billing/checkout/route.ts` answers 409 `billing_disabled` while billing is off and 503 `billing_not_configured` from the default provider; `app/api/billing/manage/route.ts` asks the provider for a management URL at click time. `isBillingEnabled` in `lib/access/flags.ts` is true only for the exact string `"true"`. Access is decided by `canAccess` in `lib/access/entitlement.ts`, over a `Plan` of `"free" | "pro"`: open when billing is off, when the item is free, or when the account's plan is `"pro"`.

The price lives in `config/pricing.json`, validated by `PricingConfigSchema` in `lib/billing/config.ts`: an `amount` that is a positive JSON number in major units (199), a three-letter `currency` code and an `interval`. `formatPrice` turns it into "$199" with `Intl.NumberFormat`. That is the right shape for a display setting and the wrong shape for a ledger, which would hold 19,900 integer cents. It does not matter while Hoist only shows a price.

There is no webhook route in `app/api`. The comment at the top of `lib/billing/provider.ts`, the repository `README.md` and `PROGRESS.md` each describe one as a future step: a route that calls `setPlan(db, email, "pro")` from `lib/auth/accounts.ts` when a payment succeeds, and `"free"` when the subscription ends. Read with this chapter in mind, that plan has two gaps. `setPlan` finds the account by email, which is not a stable key: the provider records whatever email the learner typed at checkout, and a deleted account's email can be signed up again. And it overwrites the plan with whatever the latest event says, so a delayed "payment succeeded" for an old renewal can arrive after "subscription ended" and turn Pro back on.

Hoist should not keep a ledger at all. The merchant of record owns the money, the refunds and the disputes. A Hoist ledger would be a second copy of someone else's record, needing this chapter's whole reconciliation process just to stay equal to the first. What Hoist needs is an **entitlement**: a fact about access, derived from the provider's events, applied idempotently and independent of their order.

*Illustrative sketch, not code from the repository. Hoist has no subscriptions table, webhook route or provider adapter. `BillingEvent` is a type an adapter would produce after checking the signature; it is not any provider's SDK.*

```ts
import type { Plan } from "@/lib/access/entitlement";

type BillingEvent = {
  eventId: string;            // the provider's event id: dedupe on it
  subscriptionId: string;     // the provider's id, stored against the user id at checkout
  status: "active" | "past_due" | "canceled";
  currentPeriodEnd: number;   // ms
  occurredAt: number;         // the provider's time for the change, used for ordering
};

type SubscriptionRow = {
  userId: string;
  status: BillingEvent["status"];
  currentPeriodEnd: number;
  lastOccurredAt: number;
};

/** The row to store, or null when the event is a duplicate or older than what we know. */
export function applyBillingEvent(
  row: SubscriptionRow,
  event: BillingEvent,
  seen: (eventId: string) => boolean,
): SubscriptionRow | null {
  if (seen(event.eventId)) return null;                    // duplicate delivery
  if (event.occurredAt <= row.lastOccurredAt) return null; // late: a newer state is stored
  return { ...row, status: event.status, currentPeriodEnd: event.currentPeriodEnd,
           lastOccurredAt: event.occurredAt };
}

export function planFor(row: SubscriptionRow | undefined, now: number): Plan {
  return row && row.status !== "canceled" && now < row.currentPeriodEnd ? "pro" : "free";
}
```

Three choices go with it. Key subscriptions by the provider's subscription id, recorded against the user id at checkout, not by email. Keep `users.plan` (`lib/db/schema.ts`) as the value `canAccess` reads, but write it only from `planFor`, so that besides the seed script (`scripts/db-seed-pro.ts`) there is one way to become Pro. And for the events that matter, fetch the subscription's current state from the provider before applying it, as the webhook deep dive recommends.

A ledger becomes Hoist's problem on the day Hoist pays money out: for example, if it ever shares revenue with content authors. From then on Hoist holds money that belongs to other people, owes it on a schedule, and must be able to prove every balance. That is stage 3 of the evolution above. The same is true if Hoist ever drops the merchant of record and sells in its own name. [Exercise 31: Design a billing ledger](../07-practice/31-design-a-billing-ledger.md) takes that other branch at Hoist's size, and its stretch goals add author payouts.

For Hoist: we store an entitlement derived idempotently from the merchant of record's events, giving up our own record of payments and refunds, because the merchant of record already keeps that record and reconciling a second copy would cost more than it could ever catch.

For the platform: we chose an append-only double-entry ledger written through an outbox-driven state machine, with a key on every provider call and daily reconciliation worked by people, giving up some latency, some throughput on hot accounts and the ability to fix a row by hand, because a ledger that is only about right is wrong.

## Key takeaways

- A ledger is append-only and double-entry: every journal entry's postings sum to zero, amounts are integers in minor units with a currency, and corrections are reversing entries, never edits.
- Balances are derived from postings; materialise one only where a check needs it, update it with optimistic concurrency, and compare it with the postings every night.
- A timeout from a payment provider is an unknown, not a failure: retry with the same idempotency key inside the provider's window, then query, then reconcile, and never charge again with a new key.
- The outbox keeps the ledger and the provider call in step, and an entry key built from the business fact lets the direct answer and the webhook record that fact only once.
- Hot accounts queue on one row, not on appends; find that row with arithmetic and derive, batch or split it, then prove the whole ledger every day against the provider's settlement report.

## Try it

Write a ledger in memory, under 150 lines, with `post(entryKey, postings)` and `balance(accountId)`. `post` must refuse an entry that does not sum to zero per currency, refuse amounts that are not integers, and do nothing for an `entryKey` it has already seen. Then write a fake provider whose `capture(key)` succeeds, declines, or succeeds and then throws a timeout, chosen at random with a fixed seed, and which remembers keys. Drive 10,000 captures through a small state machine that marks timeouts `unknown` and resolves them by retrying with the same key. Assert at the end that the provider's captured total equals the ledger's provider receivable balance. Then break it on purpose: retry unknowns with a new key, and report how many cents the two totals now differ by. Finish with one sentence: "we chose X, giving up Y, because Z". Allow about an hour.

## Senior signals

- They treat "I do not know" as a first-class outcome of every call that moves money, and can say for each one how it is resolved and who looks at it if it never is.
- They make history impossible to change by construction, through database permissions, entry keys and balanced entries, rather than by asking people to be careful.
- They measure the ledger against the outside world every day, size the work that creates for people, and drive the number of breaks down by fixing their causes.

---

Next: [Case study: a booking and inventory system](14-booking-and-inventory.md)
