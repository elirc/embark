# Exercise 31: Design a billing ledger

> **Level:** 4 Design
> **Time:** 10 to 15 hours
> **Draws on:** [Feature flags and gating](../05-delivery/04-feature-flags-and-gating.md), [Data modelling and schema design](../02-design/02-data-modelling-and-schema-design.md), [Consistency and coordination](../08-system-design/06-consistency-and-coordination.md), [Service boundaries and contracts](../08-system-design/07-service-boundaries-and-contracts.md), [TDD and property-based thinking](../03-quality/02-tdd-and-property-thinking.md), [Case study: a payments ledger](../09-system-design-case-studies/13-payments-ledger.md)
> **Summary:** Design the money side Hoist deliberately left out: an append-only double-entry ledger fed by idempotent payment webhooks, with refunds, reconciliation and entitlements derived from it.

## Goal

Write a system design doc, from the [system design doc template](../templates/system-design-doc.md), for taking Pro subscriptions on Hoist: purchases, renewals, refunds, chargebacks and the entitlement that follows. Back it with a ledger prototype with property tests, and a reconciliation job run against a fake provider.

The argument: billing bugs are trust bugs. A learner who paid and is still locked out, or was charged twice, stops trusting everything else Hoist says. Four rules prevent most of those bugs:

1. The ledger is **append-only**: rows are added, never changed or deleted.
2. Every movement of money balances: its lines sum to zero.
3. Amounts are integers in **minor units** (the currency's smallest unit, such as cents).
4. Ingestion of provider events is **idempotent** (applying an event twice has the same effect as applying it once), and entitlement is derived from the ledger, never set by hand.

## Background

Hoist takes no money today, on purpose. Section 3 of `SPEC.md` lists payment processing as out of scope: `BILLING_ENABLED` defaults to false, and the instruction is to build the pricing page and the gate, not a checkout. Here is what exists:

- **The provider interface.** `BillingProvider` in `lib/billing/provider.ts` has an `id`, a `configured` flag, `startCheckout(user)` and an optional `manageSubscriptionUrl(user)`. The file's header comment sketches the future path: a provider-hosted checkout, then a webhook route that calls `setPlan(db, email, "pro")` from `lib/auth/accounts.ts` when the payment succeeds, and `"free"` when the subscription ends.
- **The price.** `config/pricing.json` holds one plan: 199 USD a year with a 14-day refund guarantee. `PricingConfigSchema` in `lib/billing/config.ts` validates it: `amount` is a positive number in major units (fractions allowed), `currency` is a three-letter ISO 4217 code, and `refundDays` is an integer from 0 to 365.
- **The gate.** `canAccess` in `lib/access/entitlement.ts` returns true when billing is off, when the item is free, or when `user.plan === "pro"`. The `plan` column of `users` in `lib/db/schema.ts` is `"free"` or `"pro"`, default `"free"`. Today only `npm run db:seed-pro` (`scripts/db-seed-pro.ts`) sets it.

Read `setPlan` first. It is one update: set `plan` on the row whose `email` matches. That cannot answer support's first question, "why is this learner Pro?", because no row records which payment, grant or person made them Pro, or when. It is also unsafe under real webhook delivery:

- **A duplicate is harmless only by luck.** Setting `"pro"` twice is fine. But a late, duplicated "payment succeeded" for last year's renewal, arriving after "subscription ended", turns Pro back on for free.
- **Email is the wrong key.** The provider records whatever email the learner typed at checkout, which may differ from their Hoist email. An account can be deleted (`deleteUser`) and the same email signed up again, and the new account would inherit the old subscription's events. If no row matches, `setPlan` returns `undefined`, and unless the route checks for that, the payment is silently lost.

One more fact: `guardMutation` in `lib/auth/api.ts` refuses any mutation without a same-origin `Origin` header, and a provider's server sends none. The webhook route must skip that check and authenticate by signature instead.

[Case study: a payments ledger](../09-system-design-case-studies/13-payments-ledger.md) argues that while a **merchant of record** (a company that sells in its own name and owns refunds and disputes) handles the money, Hoist needs only an entitlement, not a ledger. This exercise takes the other branch: Hoist charges in its own name, so refunds, chargebacks and the revenue record are Hoist's. Your doc's "Alternatives considered" section must argue against the case study's choice, or concede to it.

## Constraints

- No floating-point money anywhere in the ledger, its API or its tests. Convert `pricing.json`'s major units once, at the boundary, using the currency's own number of decimals.
- The ledger is append-only. A correction is a new **reversing entry** that points at the entry it cancels.
- Every **journal entry** (one business event) has two or more **entry lines** (one per account touched), and the lines sum to zero per currency.
- Ingestion gives the same ledger and entitlements whether an event arrives once, twice, late or out of order.
- Entitlement is a pure function of ledger and subscription rows and an injected `now`. Manual grants exist only as recorded rows with an actor and a reason.
- Reconciliation never writes to the ledger.
- Cover subscriptions, renewals, refunds within `refundDays`, chargebacks, a currency per price and an audit trail. Tax is out of scope; write one paragraph on what would change.
- The prototype runs on injected time and seeded randomness. The property suite runs in under 10 seconds.

## Steps

1. **Requirements and estimates.** Fill in the template's requirements and estimates first, showing the arithmetic. A starting point, with every input an assumption:

   ```text
   Accounts:                     500,000
   Paying share:                 4%                       → 20,000 paying learners
   Provider events per subscription per year:
     subscription created or updated 2, payment 1, invoice 2,
     failed-payment retry 0.5, refund or dispute 0.5     ≈ 6
   Deliveries, 25% duplicates:   20,000 × 6 × 1.25        = 150,000 a year
                                 150,000 / 365            ≈ 410 a day
   Ledger lines per subscription per year:
     payment 2, provider fee 2, refund or chargeback 0.2 ≈ 4.2
   Ledger lines a year:          20,000 × 4.2             = 84,000
     plus a daily payout entry:  365 × 2                  = 730    → ≈ 85,000
   At about 300 bytes per line, indexes included:         ≈ 26 MB a year
   ```

   Renewals cluster on the anniversary of a launch: if 30% bought in launch week, that week brings 6,000 renewals, about 860 a day, under one a minute. None of this is hard for one SQLite file. The hard parts are correctness and evidence, not load. Write down which decision each number drove.

2. **The ledger model.** Define three tables: `accounts` (id, kind, currency), `journal_entries` (id, a unique `entry_key`, a type, the provider's time, the user id and an optional `reverses_entry_id`) and `entry_lines` (entry id, account id, signed integer amount, currency). Use one sign convention and write it at the top of the module: positive is a debit (it increases money held or owed to Hoist, or a cost, and decreases what Hoist owes), negative a credit (the reverse, and it also records revenue), as in the case study. Then work this example through in your doc:

   | Entry | Account | Amount (cents) | Meaning |
   |---|---|---|---|
   | 1. Purchase, `charge:ch_1` | Provider receivable | +19,900 | The provider owes Hoist 199.00 |
   | | Subscription revenue | −19,900 | Hoist earned 199.00 |
   | 2. Provider fee, `fee:ch_1` | Provider fees (expense) | +607 | Processing cost 6.07 (an assumed figure) |
   | | Provider receivable | −607 | The provider will pay 6.07 less |
   | 3. Refund on day 9, `refund:re_1` | Refunds (reduces revenue) | +19,900 | Hoist gave 199.00 back |
   | | Provider receivable | −19,900 | The provider will pay 199.00 less |

   Each entry sums to zero. Afterwards the receivable is 19,900 − 607 − 19,900 = −607: Hoist owes the provider the fee, which in this assumed case is not returned on a refund. Snapshot the price, currency and `refundDays` onto the purchase entry, because `pricing.json` can change after the learner paid. Then add a chargeback: the provider takes back 19,900 and charges a dispute fee. Decide whether Pro ends when the dispute opens or only when it is lost.

   Choose a money representation:

   | Representation | Exact? | Range | Cost |
   |---|---|---|---|
   | Float in major units (`199.99`) | No: `19.99 * 100` is `1998.9999999999998` | Large | Silent cent errors in sums and conversions |
   | Integer `number` in minor units | Yes, up to 2⁵³ − 1 | About 9 × 10¹⁵ cents | Must reject non-integers at every boundary |
   | `bigint` in minor units | Yes | Unbounded | Does not serialise to JSON; database drivers need setup |
   | Decimal string or library | Yes | Large | A dependency; easy to mix with floats by accident |

   [Numbers and floating point](../01-foundations/10-numbers-and-floating-point.md) explains the float row, and why the yen has no minor unit.

3. **Webhook ingestion.** Design the route in this order. First, verify the signature over the raw body before parsing it; [Exercise 23](23-secrets-rotation-runbook.md) rotates that secret, and the case study's webhook section has a verification sketch. Second, insert the raw event into `provider_events` under a unique constraint on the provider's event id. A duplicate hits the constraint and gets a 200 with no other effect. Third, map the event to journal entries whose `entry_key` names the business fact (`charge:<provider charge id>`), not the delivery, so two different events about one charge post once.

   Then decide ordering. Balances are sums, so entry order never changes them. Subscription status is different: "renewed" and "cancelled" do not commute. Compare ordering by provider timestamp, ordering by arrival, and fetching current state from the provider on each event, and choose. Say what happens when a refund arrives before its charge.

   Hoist uses one SQLite file through better-sqlite3 (`lib/db/client.ts`), so storing the event, posting entries and updating the derived plan can be one transaction. For Hoist I would keep the ledger in that file, beside `users`, and give up a separate billing service that scales on its own: 85,000 lines a year does not need one, and a single transaction removes the partial write between money and access. Make your own choice and name what it costs.

4. **Derive entitlement.** Write `planFor(rows, now)`. A learner is Pro when a purchase or renewal entry covers `now` and no refund or chargeback reverses it, or when a recorded grant covers `now`. Add a **grace period**: while a renewal payment is pending or being retried, keep Pro for a stated number of days past the period end. Take the number from the provider's retry schedule.

   Then design what the learner sees after checkout, before the webhook arrives. Never grant Pro from the success URL's query string, because anyone can type it. One option: the success page asks the server to fetch the checkout from the provider and ingest it under the webhook's idempotency key, so whichever arrives first wins. Until then the page says the payment is being confirmed.

   Keep `canAccess` as it is. It takes `{ plan }`, so `users.plan` can become a cache written only from `planFor`, in the same transaction as the ledger write.

5. **Reconciliation.** Write a daily job that lists the provider's charges, refunds and disputes for the previous day and matches them to journal entries by provider id, amount and currency. It sorts each into matched, missing in the ledger, missing at the provider, amount differs or currency differs. It also checks that every Pro learner has covering rows and every covered learner is Pro. It opens a **break** (an unexplained difference) for each mismatch.

   It fixes nothing. An automatic fix hides the ingestion bug behind the break and leaves a correct balance that nobody can explain. A person resolves each break with a new entry that cites it. Size that work with an upper bound: 20,000 × 6 / 365 ≈ 330 provider events a day, and fewer charges, refunds and disputes than that; at 0.1% breaks (an assumption), at most about 2 a week. Minutes of review, not a person: that is the case for no automatic fixes at Hoist's size.

6. **Migration from the `plan` column.** Plan it as expand, migrate, contract ([Zero-downtime migrations and progressive rollouts](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md)). Add the tables. Backfill a grant row, with actor `"migration"` and a reason, for every account already on Pro. Change `scripts/db-seed-pro.ts` to write a grant instead of calling `setPlan`. Run `planFor` beside the column and report every disagreement before it becomes the only writer. Ship the webhook route before learners can see it: with `BILLING_ENABLED` off, `canAccess` opens everything, so ingestion can run against the provider's test mode without changing what anyone sees ([Feature flags and gating](../05-delivery/04-feature-flags-and-gating.md)). [Migrating between systems](../08-system-design/25-migrating-between-systems.md) covers the comparison phase.

7. **Prototype with property tests.** In a scratch project with Vitest and fast-check, write the ledger, an event applier and the reconciliation job.

   *Illustrative sketch, not code from the repository.*

   ```ts
   type Line = { account: string; amount: number; currency: string }; // minor units
   type Entry = { key: string; lines: Line[]; reverses?: string };

   export function post(ledger: Map<string, Entry>, entry: Entry): "posted" | "duplicate" {
     if (ledger.has(entry.key)) return "duplicate";
     const sums = new Map<string, number>();
     for (const l of entry.lines) {
       if (!Number.isSafeInteger(l.amount)) throw new Error(`not integer minor units: ${l.amount}`);
       sums.set(l.currency, (sums.get(l.currency) ?? 0) + l.amount);
     }
     if (entry.lines.length < 2 || [...sums.values()].some((s) => s !== 0)) {
       throw new Error(`unbalanced entry ${entry.key}`);
     }
     ledger.set(entry.key, entry);
     return "posted";
   }
   ```

   Generate event histories (purchases, renewals, refunds inside and outside the window, chargebacks, two currencies) and prove:

   - Every stored entry sums to zero per currency, and so does the whole ledger.
   - Replaying the same events in any order, using a shuffle you write over a seeded generator, gives the same balances and the same `planFor` answer.
   - Inserting duplicates anywhere in the stream changes nothing.

   Add one more: `post` rejects `0.1`, `NaN` and `2 ** 53`. Then break the code on purpose. Remove the duplicate check, or order status by arrival, and watch a property fail. A property that has never failed has proven nothing.

   For reconciliation, inject one mismatch of each kind into a fake provider and assert the report finds all of them while the ledger's row count stays the same.

8. **Failure modes.** Use the template's columns. Cover at least a webhook storm, a provider outage at renewal, clock skew, a partial write, a leaked signing secret and a reconciliation job that silently stops running. One row, to show the level of detail:

   | Failure | Detection | Effect on users | Mitigation | Degraded behaviour |
   |---|---|---|---|---|
   | Provider outage at renewal | No renewal events for subscriptions past their period end; the provider's status page | None if handled: Pro stays on | The grace period covers the outage; `planFor` treats no news as pending, not ended | Learners keep Pro; reconciliation catches up the next day |

   For clock skew: the signature check rejects timestamps more than a few minutes from Hoist's clock, so a server whose clock drifts past that tolerance rejects every webhook until the clock is fixed. For a partial write, say what your transaction guarantees and what it does not: a refund Hoist starts through the provider's API crosses a boundary no local transaction covers, which is what the outbox in [Asynchronous work: queues, workers and the outbox](../08-system-design/05-asynchronous-work.md) is for.

## Acceptance criteria

- [ ] The design doc follows the template, and its estimates show the arithmetic with every invented input marked as an assumption.
- [ ] The doc shows, with a concrete event sequence, why `setPlan` keyed by email cannot say why a learner is Pro or survive a late duplicate.
- [ ] The worked example covers a purchase, a refund and a chargeback in minor units, and every entry sums to zero.
- [ ] A money representation is chosen from a comparison table, and conversion from `pricing.json` happens once, per currency.
- [ ] Ingestion verifies the signature, deduplicates by provider event id, keys entries by business fact, and states how ordering is decided.
- [ ] `planFor` is pure, has a stated grace period, and the pending state after checkout is designed without trusting the success URL.
- [ ] The property tests prove balance, order independence and duplicate safety, and each was seen failing against a broken version.
- [ ] The reconciliation job finds every injected mismatch and writes nothing to the ledger.
- [ ] The migration from `users.plan` keeps `canAccess` unchanged and compares old and new answers before the switch.
- [ ] The failure-mode table covers the six failures in step 8.

## Stretch goals

- **Revenue share with authors.** Suppose Hoist pays content authors 30% of revenue. Add payable accounts, a monthly payout entry and one rounding rule for splits. The case study names this as the day a ledger becomes unavoidable.
- **Plan changes mid-period.** Add a monthly plan and an upgrade from monthly to yearly with a prorated credit. Make the proration a pure function with its own properties.

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Requirements and estimates | No numbers, or numbers without working | Paying learners, events and rows estimated | Arithmetic shown, assumptions marked, and the doc says which number drove which decision |
| Ledger model | Balances stored and edited in place | Double-entry lines that sum to zero | Append-only by construction, terms snapshotted, refund fee and chargeback worked through in minor units |
| Ingestion | Each delivery processed as it comes | Deduplicated by event id | Entries keyed by business fact, ordering decided per kind of state, refund before charge handled |
| Entitlement | Set by hand or by the latest event | Derived from rows | Pure, with a grace period from the retry schedule, a safe pending state and recorded grants |
| Evidence | Example tests only | Properties for balance and duplicates | Every property seen failing on broken code; reconciliation proven read-only with injected mismatches |
| Migration and failure | Not addressed | Steps listed | Shadow comparison before the switch; six failures with detection and degraded behaviour |
| Doc clarity | Hard to follow | Readable | A reviewer could approve or challenge each decision without asking you |

## Reflection questions

1. A support message says "I paid but I'm still locked out". Which rows would you read, in what order, and how long would the answer take?
2. You ordered subscription status by provider timestamp, by arrival or by fetching current state. Describe an event sequence that breaks one of the options you rejected.
3. Your reconciliation job reports the same kind of break every day for a week. What does that tell you about the ingestion code, and why is an automatic fix the wrong response?
4. Reread the case study's recommendation that Hoist keep only an entitlement. Now that you have built the ledger, what would make you agree with it, and what would make you keep your design?

Back to the [practice set](README.md) and the [Hoist engineering handbook](../README.md).
